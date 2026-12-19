import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createServer } from 'node:http';
import test from 'node:test';
import { createGateway } from './gateway.mjs';

const image = 'data:image/webp;base64,AAAA';
const key = character => '/api/invitation/studio/photo/' + character.repeat(64);
const makeRelease = (id, photos, hiddenScenes = '') => ({
  id,
  snapshot: { composition: { spacing: 'quiet' }, content: {
    photos: photos.map((src, index) => ({ src, id: 'photo' + index })),
    albumOrder: null,
    experience: { values: { hiddenScenes } },
  } },
});
const first = makeRelease('release-a', [key('a')]);
const second = makeRelease('release-b', [key('b')]);

test('album and photo responses are tied to the current release and are never cached by clients or the CDN', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'invitation-release-'));
  let active = first;
  let unavailable = false;
  let albumReads = 0;
  let photoReads = 0;
  const server = createServer(createGateway({ directory: dir, fetcher: async url => {
    const request = new URL(url);
    if (unavailable) return new Response(null, { status: 503 });
    if (request.pathname.endsWith('/published')) return Response.json({ ok: true, release: active });
    if (request.pathname.endsWith('/album-previews')) {
      albumReads++;
      // An upstream stale response must never leak images from another release.
      return Response.json({ ok: true, keys: [key('a'), key('b')], previews: { [key('a')]: image, [key('b')]: image } });
    }
    if (request.pathname.includes('/photo/')) {
      photoReads++;
      return new Response(new Uint8Array([0, 0, 0]), { headers: { 'Content-Type': 'image/webp' } });
    }
    throw Error('Unexpected upstream request');
  } }));
  try {
    await writeFile(path.join(dir, 'published.html'), '<html><head><!--PUBLICATION--></head><body>Guest</body></html>');
    await writeFile(path.join(dir, 'public-release-backup.json'), JSON.stringify({ release: first, album: { [key('a')]: image } }));
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const url = 'http://127.0.0.1:' + server.address().port;
    const album = id => fetch(url + '/api/studio/album-previews?release=' + id);
    const photo = (character, id) => fetch(url + '/api/studio/photo/' + character.repeat(64) + (id ? '?release=' + id : ''));

    let result = await album(first.id);
    assert.deepEqual(await result.json(), { [key('a')]: image });
    assert.match(result.headers.get('cache-control'), /no-store/);
    result = await photo('a', first.id);
    assert.equal(result.status, 200);
    assert.match(result.headers.get('cache-control'), /no-store/);
    assert.equal((await photo('a')).status, 404);

    active = second;
    assert.equal((await album(first.id)).status, 404);
    assert.equal((await photo('a', first.id)).status, 404);
    assert.equal((await photo('a', second.id)).status, 404);
    assert.equal(photoReads, 1);
    assert.deepEqual(await (await album(second.id)).json(), { [key('b')]: image });
    assert.deepEqual(await (await album(second.id)).json(), { [key('b')]: image });
    assert.equal(albumReads, 1);

    active = makeRelease('release-c', [key('b')], 'gallery');
    assert.deepEqual(await (await album(active.id)).json(), {});
    assert.equal(albumReads, 1);

    unavailable = true;
    assert.equal((await album(first.id)).status, 503);
    assert.equal((await photo('a', first.id)).status, 503);
    // The warm gateway has already seen a newer release and must never embed the older backup.
    result = await fetch(url);
    const html = await result.text();
    assert.equal(result.status, 200);
    assert.match(html, /release-c/);
    assert.doesNotMatch(html, /wedding-album-backup/);
  } finally {
    await new Promise(resolve => server.close(resolve));
    await rm(dir, { recursive: true, force: true });
  }
});

test('first request during origin outage embeds only the pinned published album in no-store HTML', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'invitation-backup-'));
  const server = createServer(createGateway({ directory: dir, fetcher: async () => new Response(null, { status: 503 }) }));
  try {
    await writeFile(path.join(dir, 'published.html'), '<html><head><!--PUBLICATION--></head><body>Guest</body></html>');
    await writeFile(path.join(dir, 'public-release-backup.json'), JSON.stringify({
      release: first, album: { [key('a')]: image, [key('b')]: image },
    }));
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const response = await fetch('http://127.0.0.1:' + server.address().port);
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const payload = /<script id="wedding-album-backup" type="application\/json">([^<]*)<\/script>/.exec(html)[1];
    assert.deepEqual(JSON.parse(payload), { [key('a')]: image });
  } finally {
    await new Promise(resolve => server.close(resolve));
    await rm(dir, { recursive: true, force: true });
  }
});
