import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'https://sungso-wedding.vercel.app';
const API = 'https://sungso-homehunt-api.onrender.com/api/invitation/studio';
const COOKIE = '__Host-wedding_studio';
const MIME = { '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png', '.ics': 'text/calendar; charset=utf-8' };
const escapeJSON = value => JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
const escapeHTML = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function publicationCover(html, release, builtInPhotos = [], preparedCover = {}) {
  const content = release?.snapshot?.content;
  const values = content?.experience?.values;
  if (!values?.coverPhoto) return html;
  const uploaded = content.photos?.find(photo => photo.id === values.coverPhoto);
  const photo = uploaded || builtInPhotos.find(item => item.id === values.coverPhoto);
  if (!photo || typeof photo.src !== 'string' || !Number.isInteger(photo.width) || !Number.isInteger(photo.height) || photo.width < 1 || photo.height < 1) return html;
  const allowed = uploaded
    ? /^\/api\/invitation\/studio\/photo\/[a-f0-9]{64}$/.test(photo.src)
    : /^\/(?:published|v6)\/assets\/photos\/[\w.-]+\.(?:webp|jpe?g|png)$/.test(photo.src);
  if (!allowed) return html;
  const original = uploaded ? new URL(photo.src, API).href : photo.src;
  const display = uploaded ? '/api/studio/photo/' + photo.src.split('/').at(-1) + '?size=display&release=' + encodeURIComponent(release.id) : original;
  const prepared = uploaded && preparedCover.path === photo.src &&
    /^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/.test(preparedCover.image || '');
  const src = prepared ? preparedCover.image : display;
  const source = uploaded ? ` data-published-src="${escapeHTML(original)}"` : '';
  const percent = value => Number.isFinite(value) && value >= 0 && value <= 100 ? value : 50;
  // Set the published image before HTML reaches the browser, so its preload scanner
  // never fetches the older cover via the default srcset.
  const image = `<img src="${escapeHTML(src)}" alt="${escapeHTML(photo.alt || '성우와 소희의 대표 사진')}" width="${photo.width}" height="${photo.height}" fetchpriority="high" style="object-position:${percent(values.coverX)}% ${percent(values.coverY)}%"${source}>`;
  return html.replace(/<link rel="preload" href="[^"]+\/photos\/forest-960\.webp" as="image">/, '')
    .replace(/(<div class="hero-photo">)<img\b[^>]*>/, (_match, wrapper) => wrapper + image);
}

export function publicationMetadata(html,release){
  const content=release?.snapshot?.content||{},v=content.experience?.values||{},t=content.text||{};
  const escape=escapeHTML;
  const groom=t.groom||'성우',bride=t.bride||'소희';
  const title=`${groom} ♡ ${bride}, 결혼합니다`;
  const date=v.weddingDate||'2027-03-06',time=v.weddingTime||'15:30';
  const startsAt=new Date(`${date}T${time}:00+09:00`);
  const [year, month, day]=date.split('-').map(Number);
  const ceremony=Number.isFinite(startsAt.getTime())
    ? `${year}.${month}.${day}(${new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',weekday:'short'}).format(startsAt)}) ${time}`
    : `${date} ${time}`;
  const description=`${ceremony} · ${v.venue||'부산 목화웨딩홀'} ${v.room||'15층 벨리스홀'}`;
  html=html.replace(/<title>[\s\S]*?<\/title>/,()=>`<title>${escape(`${groom} · ${bride}의 결혼식`)}</title>`);
  for(const [key,value]of [['og:title',title],['og:description',description],['description',description],...(v.shareImage?[['og:image',v.shareImage]]:[])])html=html.replace(new RegExp(`(<meta (?:property|name)="${key}" content=")[^"]*("[^>]*>)`),(_a,start,end)=>start+escape(value)+end);
  return html;
}
export function createGateway({ directory = ROOT, fetcher = fetch, origin = ORIGIN, api = API } = {}) {
  const authenticated = new Map();
  let albumCache;
  let publicationRequest;
  let lastPublication;
  let backup;
  async function remote(suffix, options = {}, timeout = 55000) {
    return fetcher(api + suffix, { ...options, redirect: 'error', signal: AbortSignal.timeout(timeout) });
  }
  async function readBackup() {
    backup ??= readFile(path.join(directory, 'public-release-backup.json'), 'utf8')
      .then(JSON.parse, error => { if (error.code === 'ENOENT') return null; throw error; });
    return backup;
  }
  async function currentPublication(timeout = 2500) {
    if (!publicationRequest) {
      publicationRequest = (async () => {
        const response = await remote('/published', {}, timeout);
        if (!response.ok) throw Error('PUBLISH_UNAVAILABLE');
        const data = await response.json();
        if (data.ok !== true || !Object.hasOwn(data, 'release')) throw Error('INVALID_PUBLICATION');
        lastPublication = data.release;
        if (albumCache?.id !== data.release?.id) albumCache = undefined;
        return data.release;
      })().finally(() => { publicationRequest = undefined; });
    }
    return publicationRequest;
  }

  async function readPublication(saved) {
    try {
      return { release: await currentPublication(saved ? 2500 : 55000), fallback: false };
    } catch (error) {
      if (lastPublication !== undefined) return { release: lastPublication, fallback: true };
      if (saved) return { release: saved.release, fallback: true };
      throw error;
    }
  }

  function albumSources(release) {
    const content = release?.snapshot?.content;
    if (!content || content.experience?.values?.hiddenScenes?.split(',').includes('gallery')) return new Set();
    const album = new Set(content.albumOrder ?? content.photos.map(photo => photo.id));
    return new Set(content.photos.filter(photo => album.has(photo.id)).map(photo => photo.src));
  }

  function filteredPreviews(allowed, images) {
    return Object.fromEntries([...allowed].flatMap(key =>
      /^data:image\/(?:webp|jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(images?.[key] || '') ? [[key, images[key]]] : []));
  }

  async function loadAlbum(release, saved) {
    const allowed = albumSources(release);
    if (!allowed.size) return {};
    if (saved?.release.id === release.id) return filteredPreviews(allowed, saved.album);
    if (albumCache?.id === release.id && albumCache.expires > Date.now()) return albumCache.pending;

    const pending = (async () => {
      const stored = await readFile(path.join(directory, 'album-previews.json'), 'utf8')
        .then(JSON.parse, error => { if (error.code === 'ENOENT') return {}; throw error; });
      const bundled = filteredPreviews(allowed, stored);
      const excluded = Object.keys(bundled).map(key => key.split('/').at(-1));
      try {
        const response = await remote('/album-previews?exclude=' + excluded.join(','), {}, 3500);
        if (!response.ok) throw Error('ALBUM_UNAVAILABLE');
        const batch = await response.json();
        if (batch.ok !== true || !Array.isArray(batch.keys)) throw Error('INVALID_ALBUM');
        const stillPublished = new Set(batch.keys.filter(key => allowed.has(key)));
        return filteredPreviews(stillPublished, { ...batch.previews, ...bundled });
      } catch (error) {
        if (albumCache?.pending === pending) albumCache = undefined;
        return bundled;
      }
    })();
    albumCache = { id: release.id, expires: Date.now() + 30000, pending };
    return pending;
  }
  async function member(token) {
    if (!token || token.length > 3800 || /[\s;]/.test(token)) return false;
    const old = authenticated.get(token);
    if (old && old.expires > Date.now()) return old.pending;
    if (authenticated.size > 100) authenticated.clear();
    const pending = (async () => {
      for (let attempt = 0; attempt < 5; attempt++) {
        const response = await remote('/session', { headers: { Authorization: `Bearer ${token}` } });
        if (response.ok) return true;
        if (![429, 502, 503, 504].includes(response.status)) return false;
        await delay(500 + attempt * 300 + Math.random() * 700);
      }
      return false;
    })().catch(() => false);
    // Coalesce parallel module requests; never cache an authorization for more than ten seconds.
    authenticated.set(token, { pending, expires: Date.now() + 10000 });
    void pending.then(ok => { if (!ok && authenticated.get(token)?.pending === pending) authenticated.delete(token); });
    return pending;
  }
  async function bytes(req, limit) {
    if (Number(req.headers['content-length'] || 0) > limit) throw Error('TOO_LARGE');
    const parts = []; let size = 0;
    for await (const part of req) { size += Buffer.byteLength(part); if (size > limit) throw Error('TOO_LARGE'); parts.push(Buffer.from(part)); }
    return Buffer.concat(parts);
  }
  return async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store'); res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Robots-Tag', 'noindex'); res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Vary', 'Cookie');
    const send = (status, body, type = 'application/json; charset=utf-8') => { res.statusCode = status; res.setHeader('Content-Type', type); res.end(req.method === 'HEAD' ? undefined : body); };
    try {
      const url = new URL(req.url, origin), pathname = url.pathname;
      const token = String(req.headers.cookie || '').split(';').map(v => v.trim()).find(v => v.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
      if (pathname === '/api/studio/session') {
        if (!['POST','DELETE'].includes(req.method)) return send(405, '{"ok":false}');
        if (req.headers.origin !== origin) return send(403, '{"ok":false}');
        if (req.method === 'DELETE') { authenticated.delete(token); res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`); return send(200, '{"ok":true}'); }
        if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return send(415, '{"ok":false}');
        const data = JSON.parse(String(await bytes(req, 8192)));
        if (typeof data.token !== 'string' || !await member(data.token)) return send(403, '{"ok":false,"error":"승인된 두 사람의 계정으로 로그인해 주세요."}');
        res.setHeader('Set-Cookie', `${COOKIE}=${data.token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=3500`);
        return send(200, '{"ok":true}');
      }
      const photoMatch = /^\/api\/studio\/photo\/([a-f0-9]{64})$/.exec(pathname);
      if (photoMatch || pathname === '/api/studio/album-previews') {
        if (!['GET', 'HEAD'].includes(req.method)) return send(405, '{"ok":false}');
        const requested = url.searchParams.get('release');
        if (!requested) return send(404, '{"ok":false}');
        // Validate the current release on every request. Image bytes and manifests
        // must not be reused by a browser or CDN after an unpublish.
        const release = await currentPublication();
        if (!release || release.id !== requested) return send(404, '{"ok":false}');
        if (!photoMatch) {
          return send(200, JSON.stringify(await loadAlbum(release, await readBackup())));
        }
        const photoPath = '/api/invitation/studio/photo/' + photoMatch[1];
        if (!release.snapshot.content.photos.some(photo => photo.src === photoPath)) return send(404, '{"ok":false}');
        const size = url.searchParams.get('size') === 'preview' ? 'preview' : 'display';
        const response = await remote('/photo/' + photoMatch[1] + '?size=' + size, { headers: { Origin: origin } }, 6500);
        if (!response.ok) return send(response.status, '{"ok":false}');
        const type = response.headers.get('content-type');
        if (!/^image\/(?:webp|png|jpeg)(?:;|$)/i.test(type || '')) return send(502, '{"ok":false}');
        return send(200, Buffer.from(await response.arrayBuffer()), type);
      }
      if (pathname === '/' || pathname === '/index.html') {
        if (!['GET','HEAD'].includes(req.method)) return send(405, '{"ok":false}');
        const saved = await readBackup();
        const { release, fallback } = await readPublication(saved);
        let html = await readFile(path.join(directory, release ? 'published.html' : 'legacy.html'), 'utf8');
        if (release) {
          const content = release.snapshot?.content;
          const coverId = content?.experience?.values?.coverPhoto;
          const builtIn = coverId && !content.photos?.some(photo => photo.id === coverId)
            ? JSON.parse(await readFile(path.join(directory, 'cover-photos.json'), 'utf8')) : [];
          const preparedCover = saved && release.id === saved.release.id ? saved.cover
            : coverId ? await readFile(path.join(directory, 'published-cover.json'), 'utf8')
              .then(JSON.parse, error => { if (error.code === 'ENOENT') return {}; throw error; }) : {};
          html = publicationCover(publicationMetadata(html, release), release, builtIn, preparedCover)
            .replace('<!--PUBLICATION-->', `<script id="wedding-publication" type="application/json">${escapeJSON(release)}</script>`);
          if (fallback && saved?.release.id === release.id) {
            const images = filteredPreviews(albumSources(release), saved.album);
            html = html.replace('</head>', `<script id="wedding-album-backup" type="application/json">${escapeJSON(images)}</script></head>`);
          }
          if (release.snapshot.composition.spacing === 'quiet') {
            html = html.replace('<body ', '<body data-layout="quiet" ');
          }
        }
        // Keep the edge from serving older releases while fetching an update.
        res.setHeader('Cache-Control', fallback ? 'no-store' : 'public, max-age=0, s-maxage=10, must-revalidate');
        res.setHeader('X-Invitation-Source', fallback ? 'backup' : 'origin');
        res.removeHeader('Vary');
        return send(200, html, MIME['.html']);
      }
      if (pathname === '/api/studio/accounts') {
        if (!await member(token)) return send(401, '{"ok":false,"error":"로그인을 다시 확인해 주세요."}');
        if (!['GET','PUT'].includes(req.method)) return send(405, '{"ok":false}');
        if (req.method === 'PUT' && (req.headers.origin !== origin || !/^application\/json(?:;|$)/i.test(req.headers['content-type'] || ''))) return send(403, '{"ok":false}');
        const response = await fetcher(new URL('../v5/accounts/manage', api + '/').href, {method:req.method, headers:{Authorization:`Bearer ${token}`, 'Content-Type':'application/json'}, ...(req.method === 'PUT' ? {body:await bytes(req,8192)} : {}), redirect:'error', signal:AbortSignal.timeout(55000)});
        return send(response.status, await response.text());
      }
      if (pathname.startsWith('/api/studio/')) {
        const suffix = pathname.slice('/api/studio'.length);
        if (!/^\/(?:manage|engagement|reply|replies|draft\/[a-f0-9-]{36})$/i.test(suffix)) return send(404, '{"ok":false}');
        if (!await member(token)) return send(401, '{"ok":false,"error":"로그인을 다시 확인해 주세요."}');
        if (!['GET','POST'].includes(req.method) || (req.method === 'POST' && !['/manage','/reply'].includes(suffix))) return send(405, '{"ok":false}');
        if (req.method === 'POST' && (req.headers.origin !== origin || !/^application\/json(?:;|$)/i.test(req.headers['content-type'] || ''))) return send(403, '{"ok":false}');
        const response = await remote(suffix, { method: req.method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, ...(req.method === 'POST' ? { body: await bytes(req, 4 * 1024 * 1024) } : {}) });
        return send(response.status, await response.text());
      }
      if (pathname === '/lab' || pathname.startsWith('/lab/')) {
        if (!['GET','HEAD'].includes(req.method)) return send(405, '{"ok":false}');
        if (!await member(token)) {
          if (req.headers['sec-fetch-dest'] === 'document' || String(req.headers.accept).includes('text/html')) {
            res.statusCode = 303; res.setHeader('Location', '/studio-login/?next=' + encodeURIComponent(pathname + url.search)); return res.end();
          }
          return send(401, '{"ok":false}');
        }
        let key = decodeURIComponent(pathname);
        if (key.includes('\\') || key.includes('..') || /[\x00-\x1f]/.test(key)) return send(404, '{"ok":false}');
        const manifest = JSON.parse(await readFile(path.join(directory, 'private-manifest.json'), 'utf8'));
        if (key.endsWith('/')) key += 'index.html';
        else if (manifest.includes(key + '/index.html')) { res.statusCode = 308; res.setHeader('Location', pathname + '/' + url.search); return res.end(); }
        if (!manifest.includes(key)) return send(404, '{"ok":false}');
        const data = await readFile(path.join(directory, 'private', key));
        return send(200, data, MIME[path.extname(key)] || 'application/octet-stream');
      }
      return send(404, '{"ok":false}');
    } catch (error) {
      return send(error.message === 'TOO_LARGE' ? 413 : 503, '{"ok":false,"error":"서버 연결을 확인하지 못했어요. 잠시 후 다시 시도해 주세요."}');
    }
  };
}
export default createGateway();
