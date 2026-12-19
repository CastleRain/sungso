// Strictly local, read-only Studio V4 preview server (127.0.0.1 only, zero remote writes or deploys).
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';

const MIME = Object.freeze({
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.ics': 'text/calendar; charset=utf-8',
});

export function createStudioV4Server({
  stageRoot,
  liveOrigin = process.env.STUDIO_V4_LIVE_ORIGIN || 'https://sungso-wedding.vercel.app',
  fetchImpl = globalThis.fetch,
} = {}) {
  const root = resolve(stageRoot);
  let cachedLive = null;
  let cachedExpires = 0;
  const apiCache = new Map();
  const photoDataUrlCache = new Map();

  async function resolvePublicPhotoDataUrl(srcPath) {
    if (photoDataUrlCache.has(srcPath)) return photoDataUrlCache.get(srcPath);
    try {
      const upstream = await fetchImpl(`https://sungso-homehunt-api.onrender.com${srcPath}`, {
        headers: { Origin: liveOrigin },
        signal: AbortSignal.timeout(8000),
      });
      if (!upstream.ok) return '';
      const rawCt = (upstream.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!['image/webp', 'image/jpeg', 'image/png'].includes(rawCt)) return '';
      const buf = Buffer.from(await upstream.arrayBuffer());
      if (!buf.byteLength || buf.byteLength > 760_000) return '';
      const dataUrl = `data:${rawCt};base64,${buf.toString('base64')}`;
      photoDataUrlCache.set(srcPath, dataUrl);
      return dataUrl;
    } catch {
      return '';
    }
  }

  async function fetchLiveBundle() {
    if (cachedLive && cachedExpires > Date.now()) return cachedLive;
    if (!fetchImpl) return null;
    try {
      const res = await fetchImpl(`${liveOrigin}/`, {
        headers: { Accept: 'text/html' },
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) return null;
      const html = await res.text();
      const match = /<script id="wedding-publication" type="application\/json">([\s\S]*?)<\/script>/.exec(html);
      const pub = match ? JSON.parse(match[1]) : null;
      let hydratedSnapshot = pub?.snapshot ? structuredClone(pub.snapshot) : null;

      // Hydrate "/api/invitation/studio/photo/<hash>" into base64 data URLs so normalizeContentDraft accepts them cleanly
      if (hydratedSnapshot?.content && Array.isArray(hydratedSnapshot.content.photos) && hydratedSnapshot.content.photos.length) {
        let previewMap = {};
        try {
          const previewUrl = new URL('/api/studio/album-previews', liveOrigin);
          if (pub?.id) previewUrl.searchParams.set('release', pub.id);
          const pRes = await fetchImpl(previewUrl, { signal: AbortSignal.timeout(6000) });
          if (pRes.ok) previewMap = await pRes.json();
        } catch {
          previewMap = {};
        }

        const rawPhotos = hydratedSnapshot.content.photos.filter(p => p && typeof p === 'object');
        const concurrency = 6;
        for (let i = 0; i < rawPhotos.length; i += concurrency) {
          const batch = rawPhotos.slice(i, i + concurrency);
          await Promise.all(
            batch.map(async photo => {
              const s = photo.src || '';
              if (typeof s === 'string' && !s.startsWith('data:image/') && !previewMap[s] && s.startsWith('/api/invitation/studio/photo/')) {
                const resolved = await resolvePublicPhotoDataUrl(s);
                if (resolved) previewMap[s] = resolved;
              }
            }),
          );
        }

        const validPhotos = [];
        const droppedIds = new Set();
        for (const photo of rawPhotos) {
          let src = photo.src || '';
          if (typeof src === 'string' && !src.startsWith('data:image/') && previewMap[src]) {
            src = previewMap[src];
          }
          const width = Number.isInteger(photo.width) && photo.width >= 1 && photo.width <= 2048 ? photo.width : 1200;
          const height = Number.isInteger(photo.height) && photo.height >= 1 && photo.height <= 2048 ? photo.height : 1600;
          if (
            typeof photo.id === 'string' &&
            photo.id.startsWith('local_') &&
            /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(src) &&
            src.length <= 1_048_576
          ) {
            validPhotos.push({ id: photo.id, src, width, height });
          } else if (photo.id) {
            droppedIds.add(photo.id);
          }
        }
        hydratedSnapshot.content.photos = validPhotos;
        if (Array.isArray(hydratedSnapshot.content.albumOrder) && droppedIds.size) {
          hydratedSnapshot.content.albumOrder = hydratedSnapshot.content.albumOrder.filter(id => !droppedIds.has(id));
        }
        if (hydratedSnapshot.content.coverPhoto && droppedIds.has(hydratedSnapshot.content.coverPhoto)) {
          hydratedSnapshot.content.coverPhoto = validPhotos[0]?.id || '';
        }
      }

      const proxyScript =
        '<base href="' +
        liveOrigin +
        '/"><script>(()=>{const f=window.fetch.bind(window),p="https://sungso-homehunt-api.onrender.com/api/invitation/";window.fetch=(u,o)=>{const s=typeof u==="string"?u:u?.url;if(s&&s.startsWith(p)&&(!o?.method||o.method==="GET"))return f(location.origin+"/api/invitation/"+s.slice(p.length),o);return f(u,o);};})();<\/script>';
      const liveHtml = html.includes('<head>') ? html.replace('<head>', `<head>${proxyScript}`) : `${proxyScript}${html}`;

      cachedLive = {
        releaseId: pub?.id || null,
        snapshot: hydratedSnapshot,
        liveHtml,
      };
      cachedExpires = Date.now() + 180_000;
      return cachedLive;
    } catch {
      return null;
    }
  }

  async function proxyReadOnlyApi(pathnameAndSearch, res) {
    const cached = apiCache.get(pathnameAndSearch);
    if (cached && cached.expires > Date.now()) {
      res.writeHead(200, { 'Content-Type': cached.ct, 'Cache-Control': 'no-store' });
      res.end(cached.buf);
      return;
    }
    try {
      const upstream = await fetchImpl(`https://sungso-homehunt-api.onrender.com${pathnameAndSearch}`, {
        headers: { Origin: liveOrigin },
        signal: AbortSignal.timeout(10000),
      });
      if (!upstream.ok) {
        res.writeHead(upstream.status, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: `Upstream ${upstream.status}` }));
        return;
      }
      const ct = upstream.headers.get('content-type') || 'application/octet-stream';
      const buf = Buffer.from(await upstream.arrayBuffer());
      apiCache.set(pathnameAndSearch, { ct, buf, expires: Date.now() + 120_000 });
      res.writeHead(200, { 'Content-Type': ct, 'Cache-Control': 'no-store' });
      res.end(buf);
    } catch {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Read-only upstream unavailable' }));
    }
  }

  return createServer(async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Read-only local Studio V4 server');
      return;
    }

    const url = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = decodeURIComponent(url.pathname);

    if (pathname === '/' || pathname === '/lab/studio-v4') {
      res.writeHead(302, { Location: '/lab/studio-v4/' });
      res.end();
      return;
    }

    if (pathname === '/__local/healthz') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ ok: true, studio: 'v4', localOnly: true }));
      return;
    }

    if (pathname === '/__local/live-snapshot.json') {
      const live = await fetchLiveBundle();
      if (!live?.snapshot) {
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ error: 'Live snapshot unavailable' }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(
        JSON.stringify({
          releaseId: live.releaseId,
          photoCount: live.snapshot?.content?.photos?.length || 0,
          snapshot: live.snapshot,
        }),
      );
      return;
    }

    if (pathname === '/live' || pathname === '/live/') {
      const live = await fetchLiveBundle();
      if (!live?.liveHtml) {
        res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('현재 공개 청첩장을 불러올 수 없습니다.');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(req.method === 'HEAD' ? undefined : live.liveHtml);
      return;
    }

    if (pathname.startsWith('/api/invitation/')) {
      await proxyReadOnlyApi(url.pathname + url.search, res);
      return;
    }

    // Static file resolution inside stageRoot with path-traversal protection
    const relativePath = pathname.endsWith('/') ? `${pathname.slice(1)}index.html` : pathname.slice(1);
    const candidate = resolve(root, relativePath);
    if (candidate !== root && !candidate.startsWith(root + sep)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    try {
      const info = await stat(candidate);
      if (!info.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      const ext = extname(candidate).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      createReadStream(candidate).pipe(res);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]).endsWith('local-preview.mjs')) {
  const stageRoot = resolve(process.argv[2] || '.local/studio-v4-builds/current');
  const port = Number(process.env.STUDIO_V4_PORT || 8064);
  const server = createStudioV4Server({ stageRoot });
  server.listen(port, '127.0.0.1', () => {
    console.log(`Studio V4 local preview ready -> http://127.0.0.1:${port}/lab/studio-v4/`);
  });
}
