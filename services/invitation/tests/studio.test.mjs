import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createMemoryFirestore } from '../../../apps/homehunt/tests/helpers/firestore-memory.mjs';
import { createStudioStore, createStudioApi, validateStudioSnapshot, STUDIO_PATH } from '../server/studio.mjs';
import { normalizeComposition } from '../../../shared/invitation/studio/composition.mjs';
import { createRenderServer } from '../../homehunt/render/node-server.mjs';
import { createSiteMemberGate } from '../../homehunt/server/site-members.cjs';
function fixture() {
  const db = createMemoryFirestore(); db.doc = p => { const a = p.split('/'), id = a.pop(); return db.collection(a.join('/')).doc(id); };
  return { db, store: createStudioStore({ db }), member: { uid: 'fixture-first', role: 'sungwoo' } };
}
const shot = text => ({ composition: normalizeComposition({ palette: 'rose', motionSpeed: .75 }), content: { version: 1, text: { invitation: text }, photos: [], albumOrder: null } });
const save = (revision = 0, extra = {}) => ({ action: 'save', operationId: randomUUID(), expectedRevision: revision, id: randomUUID(), expectedDraftRevision: 0, name: '합성 초안', rating: 4, note: '개인 메모', snapshot: shot('초대 문구'), ...extra });
test('new V2 scene selections persist privately and reach an explicit public release unchanged', async()=>{
  const f=fixture(),a=save();
  const choices={palette:'paper-rose',font:'print-serif',spacing:'stationery',gifting:'folded',album:'film-compact',date:'compact',sharing:'airy',dayPass:'receipt',wishes:'polaroid',divider:'breath',extras:['day-pass']};
  a.snapshot.composition={...normalizeComposition(choices),...choices};
  await f.store.change(a,f.member);
  assert.equal((await f.store.published()).release,null);
  assert.deepEqual((await f.store.draft(a.id)).snapshot.composition,a.snapshot.composition);
  await f.store.change({action:'publish',id:a.id,operationId:randomUUID(),expectedRevision:1,expectedDraftRevision:1},f.member);
  assert.deepEqual((await f.store.published()).release.snapshot.composition,a.snapshot.composition);
});
test('studio read never seeds; shared drafts stay private until explicit immutable publication', async () => {
  const f = fixture(); assert.equal((await f.store.read()).revision, 0); assert.equal((await f.store.published()).release, null); assert.equal(f.db.calls.writes, 0);
  const a = save(); await f.store.change(a, f.member); assert.equal((await f.store.published()).release, null);
  const first = await f.store.draft(a.id); assert.deepEqual(first.snapshot, a.snapshot);
  await f.store.change({ action: 'publish', id: a.id, operationId: randomUUID(), expectedRevision: 1, expectedDraftRevision: 1 }, { ...f.member, role: 'sohee' });
  await f.store.change(save(2, { id: a.id, expectedDraftRevision: 1, snapshot: shot('수정 중인 비공개 문구') }), f.member);
  const publicData = await f.store.published(); assert.equal(publicData.release.snapshot.content.text.invitation, '초대 문구');
  assert.ok(!JSON.stringify(publicData).includes('개인 메모')); assert.ok(!JSON.stringify(publicData).includes('editor')); assert.ok(!JSON.stringify(publicData).includes('합성 초안'));
  assert.equal((await f.store.draft(a.id)).snapshot.content.text.invitation, '수정 중인 비공개 문구');
});
test('lost responses are idempotent, concurrent edits and stale publish cannot overwrite, rollback retains drafts', async () => {
  const f = fixture(), a = save(); await f.store.change(a, f.member); const writes = f.db.calls.writes;
  await f.store.change(a, f.member); assert.equal(f.db.calls.writes, writes);
  await assert.rejects(f.store.change({ ...a, note: 'different' }, f.member));
  await assert.rejects(f.store.change(save(0), f.member), { code: 'CONFLICT' });
  await assert.rejects(f.store.change({ action: 'publish', id: a.id, operationId: randomUUID(), expectedRevision: 1, expectedDraftRevision: 0 }, f.member), { code: 'CONFLICT' });
  const p = { action: 'publish', id: a.id, operationId: randomUUID(), expectedRevision: 1, expectedDraftRevision: 1 };
  await f.store.change(p, f.member); await f.store.change(p, f.member); assert.equal((await f.store.read()).releases.length, 1);
  await f.store.change({ action: 'restore', id: 'legacy', operationId: randomUUID(), expectedRevision: 2 }, f.member); assert.equal((await f.store.published()).release, null);
  await f.store.change({ action: 'restore', id: p.operationId, operationId: randomUUID(), expectedRevision: 3 }, f.member);
  assert.equal((await f.store.published()).release.snapshot.content.text.invitation, '초대 문구'); assert.equal((await f.store.read()).drafts.length, 1);
});
test('photos round trip privately; only selected current-release raster bytes are public', async () => {
  const f = fixture(), a = save();
  a.snapshot.content.photos = [{ id: 'local_fixture', src: 'data:image/jpeg;base64,/9j/AAAA', width: 10, height: 10 }]; a.snapshot.content.albumOrder = ['local_fixture'];
  await f.store.change(a, f.member);
  const photoKey = [...f.db.documents.keys()].find(k => k.includes('/photos/')).split('/').pop();
  await assert.rejects(f.store.photo(photoKey), { status: 404 }); assert.deepEqual((await f.store.draft(a.id)).snapshot.content.photos, a.snapshot.content.photos);
  await f.store.change({ action: 'publish', id: a.id, operationId: randomUUID(), expectedRevision: 1, expectedDraftRevision: 1 }, f.member);
  assert.equal(await f.store.photo(photoKey), a.snapshot.content.photos[0].src);
  const dto = await f.store.published(); assert.ok(dto.release.snapshot.content.photos[0].src.endsWith(photoKey)); assert.ok(!JSON.stringify(dto).includes('base64'));
  await f.store.change({ action: 'restore', id: 'legacy', operationId: randomUUID(), expectedRevision: 2 }, f.member);
  await assert.rejects(f.store.photo(photoKey), { status: 404 });
});
test('public display rendition uses the same publication gate and preserves the original', async () => {
  const { db, store, member } = fixture(), draft = save();
  draft.snapshot.content.photos = [{ id: 'local_fixture', src: 'data:image/jpeg;base64,/9j/AAAA', width: 10, height: 10 }];
  draft.snapshot.content.albumOrder = ['local_fixture'];
  await store.change(draft, member);
  const bytes = Buffer.from('/9j/AAAA', 'base64');
  const key = [...db.documents.keys()].find(path => path.includes('/photos/')).split('/').pop();
  const preview = Buffer.from('webp-fixture');
  const studio = createStudioApi({ store, async resizePhoto(input) { assert.deepEqual(input, bytes); return preview; } });
  const server = createRenderServer({ api: (_q, r) => r.status(404).json({ ok: false }), studio });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = 'http://127.0.0.1:' + server.address().port + STUDIO_PATH + '/photo/' + key;
  try {
    assert.equal((await fetch(url + '?size=display')).status, 404);
    await store.change({ action: 'publish', id: draft.id, operationId: randomUUID(), expectedRevision: 1, expectedDraftRevision: 1 }, member);
    const original = await fetch(url);
    assert.equal(original.headers.get('content-type'), 'image/jpeg');
    assert.deepEqual(Buffer.from(await original.arrayBuffer()), bytes);
    const small = await fetch(url + '?size=display', { headers: { Origin: 'https://sungso-wedding.vercel.app' } });
    assert.equal(small.headers.get('content-type'), 'image/webp');
    assert.equal(small.headers.get('cache-control'), 'private, no-store');
    assert.equal(small.headers.get('access-control-allow-origin'), 'https://sungso-wedding.vercel.app');
    assert.deepEqual(Buffer.from(await small.arrayBuffer()), preview);
    await store.change({ action: 'restore', id: 'legacy', operationId: randomUUID(), expectedRevision: 2 }, member);
    assert.equal((await fetch(url + '?size=display')).status, 404);
  } finally { await new Promise(resolve => server.close(resolve)); }
});
test('publication validates bounded content, strips no side-effect flags into a live schema', () => {
  assert.throws(() => validateStudioSnapshot({ ...shot('a'), mode: 'live' }));
  assert.throws(() => validateStudioSnapshot({ ...shot('a'), composition: { mode: 'live' } }));
  assert.throws(() => validateStudioSnapshot({ ...shot('a'), content: { text: { invitation: 'x'.repeat(601) } } }));
  assert.throws(() => validateStudioSnapshot({ ...shot('a'), content: { photos: [{ id: 'local_x', src: 'data:image/svg+xml;base64,AAAA', width: 10, height: 10 }] } }));
});
test('50 photos can be saved, reopened, and published in the chosen order', async () => {
  const { store, member } = fixture(), draft = save();
  const photos = Array.from({ length: 50 }, (_, i) => ({
    id: 'local_' + i, width: 480, height: 720,
    src: 'data:image/jpeg;base64,' + Buffer.from([255, 216, 255, i]).toString('base64'),
  }));
  const albumOrder = photos.map(photo => photo.id).reverse();
  draft.snapshot.content = { ...draft.snapshot.content, photos, albumOrder };
  await store.change(draft, member);
  assert.deepEqual((await store.draft(draft.id)).snapshot.content, draft.snapshot.content);
  await store.change({ action: 'publish', id: draft.id, operationId: randomUUID(), expectedRevision: 1, expectedDraftRevision: 1 }, member);
  const published = (await store.published()).release.snapshot.content;
  assert.equal(published.photos.length, 50);
  assert.deepEqual(published.albumOrder, albumOrder);
  assert.throws(() => validateStudioSnapshot({
    ...draft.snapshot, content: { photos: [...photos, { ...photos[0], id: 'local_50' }] },
  }), /50장/);
});
test('the album batch picks up new releases and excludes draft, bundled, and cover-only photos', async () => {
  const { store, member } = fixture(), draft = save();
  const photos = Array.from({ length: 3 }, (_, index) => ({
    id: 'local_' + index, width: 480, height: 720,
    src: 'data:image/jpeg;base64,' + Buffer.from([255, 216, 255, index]).toString('base64'),
  }));
  draft.snapshot.content = { ...draft.snapshot.content, photos, albumOrder: [photos[0].id],
    experience: { version: 1, values: { coverPhoto: photos[2].id } } };
  await store.change(draft, member);
  assert.deepEqual(await store.albumPreviews(new Set()), { keys: [], previews: {} });
  const publish = expectedRevision => store.change({ action: 'publish', id: draft.id,
    operationId: randomUUID(), expectedRevision, expectedDraftRevision: (expectedRevision + 1) / 2 }, member);
  await publish(1);
  const first = await store.albumPreviews(new Set());
  assert.deepEqual(Object.values(first.previews), [photos[0].src]);
  const second = save(2, { id: draft.id, expectedDraftRevision: 1, snapshot: structuredClone(draft.snapshot) });
  second.snapshot.content.albumOrder.push(photos[1].id);
  await store.change(second, member);
  const excluded = new Set(first.keys);
  assert.deepEqual(await store.albumPreviews(excluded), { keys: first.keys, previews: {} });
  await publish(3);
  const current = await store.albumPreviews(excluded);
  assert.equal(current.keys.length, 2);
  assert.deepEqual(Object.values(current.previews), [photos[1].src]);
});
test('studio API has the same two-member gate, exact invitation CORS and no public draft writes', async () => {
  const f = fixture(); await f.db.doc('site_members/first').set({ active: true, role: 'sungwoo' }); await f.db.doc('site_members/second').set({ active: true, role: 'sohee' }); await f.db.doc('site_members/denied').set({ active: false, role: 'sohee' });
  const authenticate = createSiteMemberGate({ db: f.db, auth: { async verifyIdToken(token) { if (!['first','second','denied','outsider'].includes(token)) throw Error(); return { uid: token, email: 'fixture@example.test', email_verified: true, firebase: { sign_in_provider: 'google.com' } }; } } });
  const server = createRenderServer({ api: (_q, r) => r.status(401).json({ ok: false }), studio: createStudioApi({ store: f.store, authenticate }) });
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const get = (p, token, origin = 'https://sungso-wedding.vercel.app') => fetch(base + p, { headers: { Origin: origin, ...(token ? { Authorization: 'Bearer ' + token } : {}) } });
    assert.equal((await get(STUDIO_PATH + '/published')).status, 200);
    assert.equal((await get(STUDIO_PATH + '/manage')).status, 401);
    for (const token of ['denied','outsider']) assert.equal((await get(STUDIO_PATH + '/manage', token)).status, 403);
    for (const token of ['first','second']) assert.equal((await get(STUDIO_PATH + '/manage', token)).status, 200);
    assert.equal((await get(STUDIO_PATH + '/manage', 'first', 'https://other.vercel.app')).status, 403);
    assert.equal((await get('/api/health', 'first')).status, 403);
    const request = save();
    assert.equal((await fetch(base + STUDIO_PATH + '/manage', { method: 'POST', headers: { Authorization: 'Bearer first', 'Content-Type': 'application/json' }, body: JSON.stringify(request) })).status, 200);
    assert.equal((await get(STUDIO_PATH + '/draft/' + request.id, 'second')).status, 200);
    assert.equal((await get(STUDIO_PATH + '/draft/' + request.id)).status, 401);
    assert.equal((await fetch(base + STUDIO_PATH + '/published', { method: 'POST', body: '{}' })).status, 401);
  } finally { await new Promise(r => server.close(r)); }
});


test('additional font choices and removed scenes round trip through private save and explicit publication',async()=>{
  for(const font of ['gowun','suit','hand']){
    const f=fixture(),a=save();a.snapshot.composition=normalizeComposition({font,extras:['day-pass']});
    a.snapshot.content.experience={version:1,values:{hiddenScenes:'our-story,day-pass'}};
    await f.store.change(a,f.member);
    const draft=await f.store.draft(a.id);assert.equal(draft.snapshot.composition.font,font);
    assert.equal(draft.snapshot.content.experience.values.hiddenScenes,'our-story,day-pass');
    assert.equal((await f.store.published()).release,null);
    await f.store.change({action:'publish',id:a.id,operationId:randomUUID(),expectedRevision:1,expectedDraftRevision:1},f.member);
    const published=(await f.store.published()).release.snapshot;
    assert.equal(published.composition.font,font);assert.equal(published.content.experience.values.hiddenScenes,'our-story,day-pass');
  }
});

test('V4 settings and original photos survive private current / active publication round trip', async () => {
  const f=fixture(), a=save();
  const src='data:image/jpeg;base64,/9j/AAAA';
  a.snapshot.content.photos=[{id:'local_fixture',src,width:10,height:10}];
  a.snapshot.content.experience={version:1,v4:{companionMode:'clay',calendarDraw:true,rsvpSection:true}};
  await f.store.change(a,f.member);
  await assert.rejects(f.store.current(),{status:404});
  const operationId=randomUUID();
  await f.store.change({action:'publish',id:a.id,operationId,expectedRevision:1,expectedDraftRevision:1},f.member);
  const current=await f.store.current(), published=(await f.store.published()).release;
  assert.equal(current.id,operationId);
  assert.equal(current.snapshot.content.photos[0].src,src);
  assert.equal(current.snapshot.content.experience.v4.companionMode,'clay');
  assert.equal(published.snapshot.content.experience.v4.calendarDraw,true);
  assert.equal(published.snapshot.content.experience.v4.rsvpSection,false);
  const api=createStudioApi({store:f.store,authenticate:async req=>{
    if(req.headers.authorization==='Bearer approved')return f.member;
    throw Object.assign(Error('로그인 필요'),{code:'AUTH_REQUIRED',status:401});
  }});
  const server=createRenderServer({api:(_q,r)=>r.status(401).json({ok:false}),studio:api});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  try {
    const url='http://127.0.0.1:'+server.address().port+STUDIO_PATH+'/current';
    assert.equal((await fetch(url)).status,401);
    assert.equal((await (await fetch(url,{headers:{Authorization:'Bearer approved'}})).json()).id,operationId);
  }finally{await new Promise(r=>server.close(r));}
});

test('V4 music saves only for approved accounts and supports public byte ranges', async () => {
  const f=fixture();
  const data=Buffer.alloc(385000);
  data.set([0xff,0xfb,0x92,0]);
  const authenticate=async req=>{
    if(req.headers.authorization==='Bearer member')return f.member;
    throw Object.assign(Error('로그인 필요'),{code:'AUTH_REQUIRED',status:401});
  };
  const server=createRenderServer({api:(_q,r)=>r.status(404).json({ok:false}),studio:createStudioApi({store:f.store,authenticate})});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const music='http://127.0.0.1:'+server.address().port+STUDIO_PATH+'/music';
  const origin='https://sungso-wedding.vercel.app';
  const options={method:'POST',body:data,headers:{Origin:origin,'Content-Type':'audio/mpeg',Authorization:'Bearer member'}};
  try {
    assert.deepEqual((await (await fetch(music)).json()).tracks,[]);
    assert.equal((await fetch(music+'/manage?title=Song',{...options,headers:{Origin:origin,'Content-Type':'audio/mpeg'}})).status,401);
    assert.equal((await fetch(music+'/manage?title=Song',{...options,body:Buffer.alloc(128)})).status,415);
    const payload=await (await fetch(music+'/manage?title=Song',options)).json();
    assert.equal(payload.tracks.length,1);
    assert.equal((await (await fetch(music+'/manage?title=Song',options)).json()).tracks.length,1);
    const path=music+'/'+payload.tracks[0].id;
    const range=await fetch(path,{headers:{Range:'bytes=379995-380010'}});
    assert.equal(range.status,206);
    assert.equal((await range.arrayBuffer()).byteLength,16);
    assert.equal(range.headers.get('Content-Type'),'audio/mpeg');
    assert.equal((await fetch(path,{method:'HEAD'})).headers.get('Content-Length'),String(data.length));
    assert.equal((await fetch(music+'/'+'a'.repeat(64))).status,404);
  } finally { await new Promise(r=>server.close(r)); }
});
