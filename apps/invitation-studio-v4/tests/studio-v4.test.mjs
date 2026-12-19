import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  V4_DEFAULTS,
  V4_PRESETS,
  V4_SECTION_BLUEPRINT,
  normalizeV4Features,
  countActiveV4Features,
  toggleHiddenSceneCsv,
  isSceneHiddenCsv,
  exportV4Snapshot,
  parseV4Snapshot,
  createV4Store,
} from '../v4-schema.mjs';
import { COMPANION_POSES, renderCompanionSvg, sceneToPoseKey } from '../v4-companions.mjs';
import { stageStudioV4 } from '../build.mjs';
import { createStudioV4Server } from '../local-preview.mjs';
import { mountV4Guest } from '../v4-guest.mjs';
import { normalizeContentDraft } from '../../invitation-studio/js/content-draft.mjs';

test('V4 schema preserves original invitation by default (0 active features) and normalizes presets', () => {
  assert.equal(countActiveV4Features(V4_DEFAULTS), 0);
  const recommended = normalizeV4Features(V4_PRESETS.recommended.patch);
  assert.equal(recommended.companionMode, 'clay');
  assert.equal(recommended.cleanPaper, true);
  assert.equal(recommended.practicalCards, true);
  assert.equal(recommended.calendarDraw, true);
  assert.ok(countActiveV4Features(recommended) >= 8);

  const reset = normalizeV4Features(V4_PRESETS.clean.patch);
  assert.equal(countActiveV4Features(reset), 0);
  assert.match(reset.companionBubbles['wedding-day'], /오후 3시 30분/);
  assert.match(reset.companionBubbles.location, /연산역 7번 출구/);
});

test('Section visibility CSV toggle adds and removes scene IDs cleanly without duplicates', () => {
  let csv = '';
  csv = toggleHiddenSceneCsv(csv, 'story', false);
  csv = toggleHiddenSceneCsv(csv, 'guestbook', false);
  csv = toggleHiddenSceneCsv(csv, 'story', false);
  assert.equal(isSceneHiddenCsv(csv, 'story'), true);
  assert.equal(isSceneHiddenCsv(csv, 'guestbook'), true);
  assert.equal(isSceneHiddenCsv(csv, 'gallery'), false);

  csv = toggleHiddenSceneCsv(csv, 'story', true);
  assert.equal(isSceneHiddenCsv(csv, 'story'), false);
  assert.equal(isSceneHiddenCsv(csv, 'guestbook'), true);
  assert.equal(V4_SECTION_BLUEPRINT.length, 9);
});

test('Snapshot export/import round-trips V4 features and memory store persists state', async () => {
  const store = createV4Store();
  const saved = await store.save({
    composition: { palette: 'powder' },
    v4: { cleanPaper: true, companionMode: 'mini', galleryFold: true, galleryFoldCount: 4 },
    seededFromLive: true,
  });
  assert.equal(saved.v4.cleanPaper, true);
  assert.equal(saved.v4.companionMode, 'mini');
  assert.equal(saved.v4.galleryFoldCount, 4);

  const reloaded = await store.load();
  assert.deepEqual(reloaded.v4, saved.v4);

  const rawJson = exportV4Snapshot({ composition: { palette: 'powder' }, content: { text: {} }, v4: saved.v4 });
  const parsed = parseV4Snapshot(rawJson);
  assert.equal(parsed.v4.companionMode, 'mini');
  assert.equal(parsed.v4.cleanPaper, true);
  assert.throws(() => parseV4Snapshot('{"schema":"other"}'), /지원하지 않는 스냅샷/);
});

test('3D clay couple companion renders all 7 contextual poses with animated micro-motion SVG groups', () => {
  assert.equal(COMPANION_POSES.length, 7);
  for (const pose of COMPANION_POSES) {
    const claySvg = renderCompanionSvg(pose.id, 'clay', `test-${pose.id}`);
    assert.match(claySvg, /^<svg /);
    assert.match(claySvg, /test-/);
    assert.match(claySvg, /v4c-groom-group/);
    assert.match(claySvg, /v4c-bride-group/);
    assert.match(claySvg, /v4c-eyes-groom/);
    assert.match(claySvg, /v4c-eyes-bride/);
    assert.match(claySvg, /<\/svg>$/);

    const miniSvg = renderCompanionSvg(pose.id, 'mini', `mini-${pose.id}`);
    assert.match(miniSvg, /^<svg /);
  }
  assert.match(renderCompanionSvg('wave', 'clay', 'w1'), /v4c-wave-hand-r/);
  assert.match(renderCompanionSvg('coffee', 'clay', 'c1'), /v4c-steam/);
  assert.match(renderCompanionSvg('camera', 'clay', 'cam1'), /v4c-twinkle/);
  assert.match(renderCompanionSvg('celebrate', 'clay', 'p1'), /v4c-heart-beat/);

  assert.equal(sceneToPoseKey('top'), 'wave');
  assert.equal(sceneToPoseKey('wedding-day'), 'calendar');
  assert.equal(sceneToPoseKey('location'), 'map');
  assert.equal(sceneToPoseKey('our-story'), 'coffee');
  assert.equal(sceneToPoseKey('gallery'), 'camera');
  assert.equal(sceneToPoseKey('closing'), 'celebrate');
});

test('stageStudioV4 layers onto V3 cleanly, isolates V4 keys, and hydrates live photos safely', async () => {
  const tempRoot = await mkdtemp(join(tmpdir(), 'sungso-v4-'));
  try {
    const { studioDir } = await stageStudioV4({ stageRoot: tempRoot });
    const editorHtml = await readFile(join(studioDir, 'index.html'), 'utf8');
    const previewHtml = await readFile(join(studioDir, 'preview/index.html'), 'utf8');
    const builtWorkspace = await readFile(join(studioDir, 'workspace.mjs'), 'utf8');
    const builtPhotos = await readFile(join(studioDir, 'photos.mjs'), 'utf8');
    const builtStudio = await readFile(join(studioDir, 'studio.mjs'), 'utf8');
    const builtAddonJs = await readFile(join(studioDir, 'v4-studio-addon.mjs'), 'utf8');
    const builtAddonCss = await readFile(join(studioDir, 'v4-studio-addon.css'), 'utf8');
    const v3SourceWorkspace = await readFile(join(studioDir, '../../../apps/invitation-studio-v3/workspace.mjs').replace(/.*apps/, join(process.cwd(), 'apps')), 'utf8');
    await readFile(join(studioDir, 'crop.mjs'), 'utf8');
    await readFile(join(studioDir, 'editions.mjs'), 'utf8');
    await readFile(join(studioDir, 'assets/fonts/NanumPenScript-Regular.ttf'));

    assert.match(editorHtml, /Wedding Studio · V4/);
    assert.match(editorHtml, /\/shared\/theme\/brand\.css/);
    assert.match(editorHtml, /\.\/v4-studio-addon\.css/);
    assert.match(editorHtml, /\.\/v4-studio-addon\.mjs/);
    assert.match(builtWorkspace, /sungso_studio_v4_panel_width/);
    assert.match(builtWorkspace, /v4Focused/);
    assert.match(builtWorkspace, /v4Docked/);
    assert.match(builtWorkspace, /studio-v4:reselect/);
    assert.match(builtPhotos, /\.v4-focus-scroll,\.edit-scroll/);
    assert.match(builtAddonJs, /v4-focus-pane/);
    assert.match(builtAddonCss, /data-v4-theme="crisp"/);
    assert.doesNotMatch(v3SourceWorkspace, /v4Focused/);
    assert.doesNotMatch(builtWorkspace, /sungso_studio_v3_/);
    assert.doesNotMatch(builtStudio, /sungso-invitation-studio-v3-content/);
    assert.match(previewHtml, /\.\.\/preview-bridge\.mjs/);
    assert.match(previewHtml, /\.\.\/v4-guest\.css/);
    assert.match(previewHtml, /\.\.\/v4-guest\.mjs/);

    const tinyWebp = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';
    const fakePub = {
      id: 'rel_test_1',
      snapshot: {
        composition: { palette: 'powder' },
        content: {
            text: { groom: '성우', bride: '소희' },
          photos: [
              { id: 'local_1', src: '/api/invitation/studio/photo/abc123', width: 1200, height: 1600 },
              { id: 'local_2', src: '/api/invitation/studio/photo/missing', width: 1200, height: 1600 },
          ],
          albumOrder: ['local_1', 'local_2'],
        },
      },
    };
    const fakeLiveHtml = `<!doctype html><html><head></head><body><script id="wedding-publication" type="application/json">${JSON.stringify(fakePub)}</script></body></html>`;

    const server = createStudioV4Server({
      stageRoot: tempRoot,
      liveOrigin: 'https://sungso-wedding.vercel.app',
      fetchImpl: async url => {
        const s = String(url);
        if (s.endsWith('sungso-wedding.vercel.app/')) {
          return new Response(fakeLiveHtml, { status: 200, headers: { 'content-type': 'text/html' } });
        }
        if (s.includes('/api/studio/album-previews')) {
          return new Response(JSON.stringify({ '/api/invitation/studio/photo/abc123': tinyWebp }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        }
        return new Response('not found', { status: 404 });
      },
    });

    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    const base = `http://127.0.0.1:${port}`;

    try {
      const healthRes = await fetch(`${base}/__local/healthz`);
      assert.equal(healthRes.status, 200);
      const health = await healthRes.json();
      assert.equal(health.localOnly, true);

      // Mutating methods must be blocked (strictly read-only server)
      const postRes = await fetch(`${base}/__local/healthz`, { method: 'POST' });
      assert.equal(postRes.status, 405);

      const studioRes = await fetch(`${base}/lab/studio-v4/`);
      assert.equal(studioRes.status, 200);

      const guestRes = await fetch(`${base}/lab/studio-v4/preview/`);
      assert.equal(guestRes.status, 200);

      const snapRes = await fetch(`${base}/__local/live-snapshot.json`);
      assert.equal(snapRes.status, 200);
      const snapBody = await snapRes.json();
      assert.equal(snapBody.releaseId, 'rel_test_1');
      assert.equal(snapBody.snapshot.content.photos.length, 1);
      assert.equal(snapBody.snapshot.content.photos[0].src, tinyWebp);
      assert.deepEqual(snapBody.snapshot.content.albumOrder, ['local_1']);

      // Verify normalizeContentDraft accepts the hydrated live snapshot against generated runtime.mjs
      const { default: builtRuntime } = await import(pathToFileURL(join(studioDir, 'runtime.mjs')).href);
      const normalized = normalizeContentDraft(snapBody.snapshot.content, builtRuntime);
      assert.equal(normalized.photos.some(p => p.id === 'local_1'), true);
    } finally {
      await new Promise(resolve => server.close(resolve));
    }
  } finally {
    await rm(tempRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 120 });
  }
});

test('mountV4Guest applies recommended preset without async MutationObserver microtask loops', async () => {
  const observers = new Set();
  class FakeClassList {
    constructor(node) {
      this.node = node;
    }
    _set() {
      return new Set(String(this.node.className || '').split(/\s+/).filter(Boolean));
    }
    contains(cls) {
      return this._set().has(cls);
    }
    add(cls) {
      const s = this._set();
      s.add(cls);
      this.node.className = [...s].join(' ');
    }
    remove(cls) {
      const s = this._set();
      s.delete(cls);
      this.node.className = [...s].join(' ');
    }
    toggle(cls, force) {
      if (force === undefined ? !this.contains(cls) : force) this.add(cls);
      else this.remove(cls);
    }
  }

  function notifyMutation(target, addedNodes = [], removedNodes = []) {
    for (const obs of observers) {
      if (obs.isObserving(target)) {
        obs.enqueue({ target, addedNodes, removedNodes });
      }
    }
  }

  class FakeNode {
    constructor(tagName = 'div') {
      this.nodeType = 1;
      this.tagName = tagName.toUpperCase();
      this.id = '';
      this.className = '';
      this.classList = new FakeClassList(this);
      this.dataset = {};
      this.style = { setProperty() {} };
      this.children = [];
      this.parentNode = null;
      this.textContent = '';
      this._innerHTML = '';
    }
    get innerHTML() {
      return this._innerHTML;
    }
    set innerHTML(val) {
      this._innerHTML = String(val);
    }
    setAttribute(k, v) {
      this._attrs = this._attrs || {};
      this._attrs[k] = String(v);
      if (k === 'class') this.className = String(v);
      if (k === 'id') this.id = String(v);
    }
    getAttribute(k) {
      return this._attrs?.[k] ?? null;
    }
    replaceChildren(...nodes) {
      const removed = this.children.splice(0);
      removed.forEach(n => {
        n.parentNode = null;
      });
      nodes.forEach(n => {
        n.remove();
        n.parentNode = this;
        this.children.push(n);
      });
      notifyMutation(this, nodes, removed);
    }
    appendChild(child) {
      child.remove();
      child.parentNode = this;
      this.children.push(child);
      notifyMutation(this, [child], []);
      return child;
    }
    append(...nodes) {
      nodes.forEach(n => this.appendChild(n));
    }
    insertBefore(node, ref) {
      node.remove();
      node.parentNode = this;
      const idx = this.children.indexOf(ref);
      if (idx < 0) this.children.push(node);
      else this.children.splice(idx, 0, node);
      notifyMutation(this, [node], []);
      return node;
    }
    insertAdjacentElement(pos, el) {
      if (pos === 'afterend' && this.parentNode) {
        const siblings = this.parentNode.children;
        const idx = siblings.indexOf(this);
        el.remove();
        el.parentNode = this.parentNode;
        siblings.splice(idx + 1, 0, el);
        notifyMutation(this.parentNode, [el], []);
      }
      return el;
    }
    remove() {
      if (!this.parentNode) return;
      const parent = this.parentNode;
      const idx = parent.children.indexOf(this);
      if (idx >= 0) parent.children.splice(idx, 1);
      this.parentNode = null;
      notifyMutation(parent, [], [this]);
    }
    contains(other) {
      let cur = other;
      while (cur) {
        if (cur === this) return true;
        cur = cur.parentNode;
      }
      return false;
    }
    addEventListener() {}
    getBoundingClientRect() {
      return { top: 100, left: 10, width: 320, height: 120 };
    }
    matchesSimple(part) {
      if (part === 'main.paper') return this.tagName === 'MAIN' && this.classList.contains('paper');
      if (part.startsWith('#')) return this.id === part.slice(1);
      if (part.startsWith('.')) return this.classList.contains(part.slice(1));
      return this.tagName === part.toUpperCase();
    }
    descendants() {
      const out = [];
      for (const ch of this.children) {
        out.push(ch, ...ch.descendants());
      }
      return out;
    }
    querySelectorAll(selector) {
      const groups = selector.split(',').map(s => s.trim()).filter(Boolean);
      const all = this.descendants();
      return all.filter(node =>
        groups.some(group => {
          const parts = group.split(/\s+/);
          if (!node.matchesSimple(parts[parts.length - 1])) return false;
          let cur = node.parentNode;
          for (let i = parts.length - 2; i >= 0; i -= 1) {
            while (cur && !cur.matchesSimple(parts[i])) cur = cur.parentNode;
            if (!cur) return false;
            cur = cur.parentNode;
          }
          return true;
        })
      );
    }
    querySelector(selector) {
      return this.querySelectorAll(selector)[0] || null;
    }
  }

  let observerFireCount = 0;
  class AsyncMutationObserver {
    constructor(cb) {
      this.cb = cb;
      this.targets = new Map();
      this.records = [];
      this.scheduled = false;
      observers.add(this);
    }
    observe(target, opts = {}) {
      this.targets.set(target, opts);
    }
    disconnect() {
      this.targets.clear();
    }
    takeRecords() {
      const out = this.records.splice(0);
      return out;
    }
    isObserving(target) {
      for (const [root, opts] of this.targets.entries()) {
        if (root === target || (opts.subtree && root.contains(target))) return true;
      }
      return false;
    }
    enqueue(rec) {
      this.records.push(rec);
      if (!this.scheduled) {
        this.scheduled = true;
        queueMicrotask(() => {
          this.scheduled = false;
          if (this.records.length === 0 || this.targets.size === 0) return;
          observerFireCount += 1;
          if (observerFireCount > 25) throw new Error('Infinite MutationObserver loop detected');
          const batch = this.records.splice(0);
          this.cb(batch);
        });
      }
    }
  }

  const body = new FakeNode('body');
  const main = new FakeNode('main');
  main.className = 'paper';
  const accounts = new FakeNode('section');
  accounts.id = 'accounts';
  const disclosures = new FakeNode('div');
  disclosures.id = 'account-disclosures';
  const row = new FakeNode('div');
  row.className = 'account-row';
  const copyBtn = new FakeNode('button');
  copyBtn.className = 'account-copy';
  row.append(copyBtn);
  disclosures.append(row);
  accounts.append(disclosures);

  const weddingDay = new FakeNode('section');
  weddingDay.id = 'wedding-day';
  const dateCopy = new FakeNode('p');
  dateCopy.className = 'date-copy';
  dateCopy.textContent = '2027년 3월 6일 토요일\n오후 3시 30분';
  const ddayText = new FakeNode('p');
  ddayText.id = 'dday-text';
  ddayText.className = 'dday';
  ddayText.textContent = '저희의 결혼식이 77일 남았습니다.';
  weddingDay.append(dateCopy, ddayText);

  const gallery = new FakeNode('section');
  gallery.id = 'gallery';
  const galleryGrid = new FakeNode('div');
  galleryGrid.id = 'gallery-grid';
  for (let i = 0; i < 8; i += 1) {
    const photo = new FakeNode('figure');
    photo.className = 'gallery-photo';
    galleryGrid.append(photo);
  }
  gallery.append(galleryGrid);
  main.append(weddingDay, gallery, accounts);
  body.append(main);

  const doc = {
    body,
    documentElement: { scrollTop: 0, scrollHeight: 2000 },
    createElement: tag => new FakeNode(tag),
    createElementNS: (_ns, tag) => new FakeNode(tag),
    getElementById: id => body.querySelector(`#${id}`),
    querySelector: sel => body.querySelector(sel),
    querySelectorAll: sel => body.querySelectorAll(sel),
    addEventListener() {},
  };
  const win = {
    innerWidth: 375,
    innerHeight: 760,
    scrollY: 0,
    location: { origin: 'http://127.0.0.1:8064' },
    MutationObserver: AsyncMutationObserver,
    addEventListener() {},
    requestAnimationFrame: cb => {
      cb();
      return 1;
    },
    setTimeout: () => 1,
    clearTimeout() {},
  };

  const guest = mountV4Guest({ doc, win });
  guest.applyFeatures(V4_PRESETS.recommended.patch);

  // Flush microtask queue several times to ensure zero runaway observer loops
  for (let i = 0; i < 10; i += 1) {
    await new Promise(resolve => queueMicrotask(resolve));
  }

  assert.equal(observerFireCount, 0);
  // Senior editorial polish checks
  const ribbon = body.querySelector('.v4-scroll-ribbon');
  assert.ok(ribbon, 'scroll ribbon mounted');
  assert.equal(ribbon.getAttribute('viewBox'), '0 0 400 4');

  const dateTimeStrong = dateCopy.querySelector('strong');
  assert.ok(dateTimeStrong, 'date-copy time split into <strong>');
  assert.equal(dateTimeStrong.textContent, '오후 3시 30분');

  assert.equal(body.dataset.v4DdaySynced, 'true');
  const ddayDisplay = weddingDay.querySelector('.v4-dday-display');
  assert.ok(ddayDisplay, 'unified D-day display sibling created');
  assert.match(ddayDisplay.innerHTML, /D-77/);
  assert.equal(accounts.querySelectorAll('.v4-kakaopay-pill').length, 1);
  assert.equal(doc.body.dataset.v4CleanPaper, 'true');

  // Simulate underlying studio re-rendering a fresh account row externally
  const row2 = new FakeNode('div');
  row2.className = 'account-row';
  const copyBtn2 = new FakeNode('button');
  copyBtn2.className = 'account-copy';
  row2.append(copyBtn2);
  disclosures.append(row2);

  for (let i = 0; i < 10; i += 1) {
    await new Promise(resolve => queueMicrotask(resolve));
  }
  assert.equal(observerFireCount, 1);
  assert.equal(accounts.querySelectorAll('.v4-kakaopay-pill').length, 2);

  // Resetting to clean preset removes injected KakaoPay pills cleanly without loops
  guest.applyFeatures(V4_PRESETS.clean.patch);
  for (let i = 0; i < 5; i += 1) {
    await new Promise(resolve => queueMicrotask(resolve));
  }
  assert.equal(accounts.querySelectorAll('.v4-kakaopay-pill').length, 0);
  assert.equal(doc.body.dataset.v4CleanPaper, 'false');
});

test('3D companion peek-and-disappear lifecycle auto-hides so screen stays uncovered and switches wedding fonts', () => {
  const timers = new Map();
  let nextTimerId = 1;

  class MinimalNode {
    constructor(tag = 'div') {
      this.nodeType = 1;
      this.tagName = tag.toUpperCase();
      this.id = '';
      this.className = '';
      this.dataset = {};
      this.style = { setProperty() {} };
      this.children = [];
      this.parentNode = null;
      this._html = '';
      this.classList = {
        add: () => {},
        remove: () => {},
        toggle: () => {},
        contains: () => false,
      };
    }
    get innerHTML() {
      return this._html;
    }
    set innerHTML(v) {
      this._html = String(v);
    }
    setAttribute() {}
    appendChild(ch) {
      ch.parentNode = this;
      this.children.push(ch);
      return ch;
    }
    append(...nodes) {
      nodes.forEach(n => this.appendChild(n));
    }
    remove() {
      if (!this.parentNode) return;
      const idx = this.parentNode.children.indexOf(this);
      if (idx >= 0) this.parentNode.children.splice(idx, 1);
      this.parentNode = null;
    }
    addEventListener() {}
    querySelector() {
      return null;
    }
    querySelectorAll() {
      return [];
    }
    getBoundingClientRect() {
      return { top: 0, left: 0, width: 320, height: 120 };
    }
  }

  const body = new MinimalNode('body');
  const paper = new MinimalNode('main');
  paper.className = 'paper';
  body.appendChild(paper);

  const doc = {
    body,
    documentElement: { scrollTop: 0, scrollHeight: 2000 },
    createElement: tag => new MinimalNode(tag),
    createElementNS: (_ns, tag) => new MinimalNode(tag),
    getElementById: () => null,
    querySelector: sel => (sel === 'main.paper' ? paper : null),
    querySelectorAll: () => [],
    addEventListener() {},
  };
  const win = {
    innerWidth: 390,
    innerHeight: 844,
    scrollY: 0,
    location: { origin: 'http://127.0.0.1:8064' },
    addEventListener() {},
    requestAnimationFrame: cb => {
      cb();
      return 1;
    },
    setTimeout: (cb, ms) => {
      const id = nextTimerId++;
      timers.set(id, { cb, ms });
      return id;
    },
    clearTimeout: id => {
      timers.delete(id);
    },
  };

  const flushTimers = () => {
    const pending = [...timers.entries()];
    timers.clear();
    for (const [, entry] of pending) entry.cb();
  };

  const guest = mountV4Guest({ doc, win });

  // 1. 'peek' mode: appears ('visible'), speaks in GowunBatang, then disappears ('hidden') completely
  guest.applyFeatures({
    companionMode: 'clay',
    companionPresence: 'peek',
    companionDurationMs: 2800,
    companionFont: 'gowun',
  });
  assert.equal(guest.getState().companionVisibility, 'visible');
  assert.equal(doc.body.dataset.v4Font, 'gowun');

  flushTimers(); // speaking timer + auto-dismiss timer
  assert.equal(guest.getState().companionVisibility, 'hidden');

  // 2. 'peek-tab' mode: appears ('visible'), then tucks to edge ('tucked')
  guest.applyFeatures({
    companionMode: 'clay',
    companionPresence: 'peek-tab',
    companionDurationMs: 3800,
    companionFont: 'hand',
  });
  assert.equal(guest.getState().companionVisibility, 'visible');
  assert.equal(doc.body.dataset.v4Font, 'hand');

  flushTimers();
  assert.equal(guest.getState().companionVisibility, 'tucked');

  // 3. 'always' mode: stays 'visible' even after speaking timer ends
  guest.applyFeatures({
    companionMode: 'clay',
    companionPresence: 'always',
    companionFont: 'ridi',
  });
  flushTimers();
  assert.equal(guest.getState().companionVisibility, 'visible');
  assert.equal(doc.body.dataset.v4Font, 'ridi');
});

test('V4 guest upgrades accounts (Left Groom / Right Bride + 2-tier rows), stationery composer, calendar modal, and single-line fitter', () => {
  class TestNode {
    constructor(tag = 'div') {
      this.nodeType = 1;
      this.tagName = tag.toUpperCase();
      this.id = '';
      this.className = '';
      this.dataset = {};
      this.hidden = false;
      this.open = false;
      this.disabled = false;
      this.value = '';
      this.maxLength = 0;
      this.placeholder = '';
      this.href = '';
      this.clientWidth = 0;
      this.scrollWidth = 0;
      this.textContent = '';
      this._html = '';
      this._attrs = new Map();
      this._vars = new Map();
      this._listeners = new Map();
      this.children = [];
      this.parentNode = null;
      this.style = {
        setProperty: (k, v) => this._vars.set(k, String(v)),
        getPropertyValue: k => this._vars.get(k) || '',
        removeProperty: k => this._vars.delete(k),
      };
      this.classList = {
        _set: () => new Set(String(this.className || '').split(/\s+/).filter(Boolean)),
        contains: cls => this.classList._set().has(cls),
        add: cls => {
          const s = this.classList._set();
          s.add(cls);
          this.className = [...s].join(' ');
        },
        remove: cls => {
          const s = this.classList._set();
          s.delete(cls);
          this.className = [...s].join(' ');
        },
        toggle: (cls, force) => {
          const next = force === undefined ? !this.classList.contains(cls) : Boolean(force);
          if (next) this.classList.add(cls);
          else this.classList.remove(cls);
        },
      };
    }
    get firstChild() {
      return this.children[0] || null;
    }
    get innerHTML() {
      return this._html;
    }
    set innerHTML(v) {
      this._html = String(v);
      if (v === '') this.children = [];
    }
    setAttribute(k, v) {
      this._attrs.set(k, String(v));
      if (k === 'class') this.className = String(v);
      if (k === 'id') this.id = String(v);
    }
    getAttribute(k) {
      return this._attrs.get(k) ?? null;
    }
    removeAttribute(k) {
      this._attrs.delete(k);
    }
    appendChild(ch) {
      ch.remove();
      ch.parentNode = this;
      this.children.push(ch);
      return ch;
    }
    append(...nodes) {
      nodes.forEach(n => this.appendChild(n));
    }
    insertBefore(node, ref) {
      node.remove();
      node.parentNode = this;
      const idx = this.children.indexOf(ref);
      if (idx < 0) this.children.push(node);
      else this.children.splice(idx, 0, node);
      return node;
    }
    insertAdjacentElement(pos, el) {
      if (pos === 'afterend' && this.parentNode) {
        const idx = this.parentNode.children.indexOf(this);
        el.remove();
        el.parentNode = this.parentNode;
        this.parentNode.children.splice(idx + 1, 0, el);
      }
      return el;
    }
    remove() {
      if (!this.parentNode) return;
      const idx = this.parentNode.children.indexOf(this);
      if (idx >= 0) this.parentNode.children.splice(idx, 1);
      this.parentNode = null;
    }
    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, []);
      this._listeners.get(type).push(fn);
    }
    dispatch(type, ev = {}) {
      for (const fn of this._listeners.get(type) || []) {
        fn({ target: this, stopPropagation() {}, ...ev });
      }
    }
    click() {
      this.dispatch('click');
    }
    matchesSimple(part) {
      if (part === 'main.paper') return this.tagName === 'MAIN' && this.classList.contains('paper');
      if (part.startsWith('#')) return this.id === part.slice(1);
      if (part.startsWith('.')) return this.classList.contains(part.slice(1));
      return this.tagName === part.toUpperCase();
    }
    descendants() {
      const out = [];
      for (const ch of this.children) out.push(ch, ...ch.descendants());
      return out;
    }
    querySelectorAll(selector) {
      const groups = selector.split(',').map(s => s.trim()).filter(Boolean);
      return this.descendants().filter(node =>
        groups.some(group => {
          const parts = group.split(/\s+/);
          if (!node.matchesSimple(parts[parts.length - 1])) return false;
          let cur = node.parentNode;
          for (let i = parts.length - 2; i >= 0; i -= 1) {
            while (cur && !cur.matchesSimple(parts[i])) cur = cur.parentNode;
            if (!cur) return false;
            cur = cur.parentNode;
          }
          return true;
        })
      );
    }
    querySelector(selector) {
      return this.querySelectorAll(selector)[0] || null;
    }
    getBoundingClientRect() {
      return { top: 690, left: 20, width: 300, height: 48 };
    }
  }

  const htmlEl = new TestNode('html');
  const body = new TestNode('body');
  const paper = new TestNode('main');
  paper.className = 'paper';

  // Hero venue overflowing single line (clientWidth 220 < scrollWidth 310)
  const heroVenue = new TestNode('p');
  heroVenue.className = 'hero-venue';
  heroVenue.clientWidth = 220;
  heroVenue.scrollWidth = 310;
  paper.appendChild(heroVenue);

  // Accounts section with Groom & Bride <details>
  const accounts = new TestNode('section');
  accounts.id = 'accounts';
  const disclosures = new TestNode('div');
  disclosures.id = 'account-disclosures';

  const makeDetail = (side, role, bankLine, digits) => {
    const detail = new TestNode('details');
    detail.dataset.accountDisclosure = side;
    const summary = new TestNode('summary');
    const list = new TestNode('div');
    list.className = 'account-disclosure-list';
    const row = new TestNode('div');
    row.className = 'account-row';
    const owner = new TestNode('p');
    owner.className = 'account-owner';
    owner.textContent = role;
    const transfer = new TestNode('div');
    transfer.className = 'account-transfer';
    const numBox = new TestNode('div');
    numBox.className = 'account-number';
    const digitsEl = new TestNode('p');
    digitsEl.className = 'account-digits';
    digitsEl.textContent = digits;
    const bankEl = new TestNode('p');
    bankEl.className = 'account-bank';
    bankEl.textContent = bankLine;
    numBox.append(digitsEl, bankEl);
    const copyBtn = new TestNode('button');
    copyBtn.className = 'account-copy';
    transfer.append(numBox, copyBtn);
    row.append(owner, transfer);
    list.appendChild(row);
    detail.append(summary, list);
    return { detail, row, copyBtn, bankEl, owner };
  };

  const groom = makeDetail('groom', '신랑', '우리은행 · 장성우', '1002-123-456789');
  const bride = makeDetail('bride', '신부', '국민은행 · 박소희', '456701-04-123456');
  disclosures.append(groom.detail, bride.detail);
  accounts.appendChild(disclosures);
  paper.appendChild(accounts);

  // Guestbook composer form
  const composer = new TestNode('dialog');
  composer.id = 'guestbook-composer';
  const form = new TestNode('form');
  form.id = 'guestbook-form';
  const nameLabel = new TestNode('label');
  const nameInput = new TestNode('input');
  nameInput.id = 'guest-name';
  nameLabel.appendChild(nameInput);
  const msgLabel = new TestNode('label');
  const msgInput = new TestNode('textarea');
  msgInput.id = 'guest-message';
  msgInput.maxLength = 300;
  msgLabel.appendChild(msgInput);
  const countSpan = new TestNode('span');
  countSpan.id = 'message-count';
  countSpan.textContent = '0';
  form.append(nameLabel, msgLabel, countSpan);
  composer.appendChild(form);

  // Calendar dialog
  const calDialog = new TestNode('dialog');
  calDialog.id = 'calendar-dialog';
  const calTime = new TestNode('p');
  calTime.id = 'calendar-ceremony-time';
  const calPlace = new TestNode('p');
  calPlace.id = 'calendar-ceremony-place';
  const devCal = new TestNode('a');
  devCal.id = 'device-calendar';
  const gCal = new TestNode('a');
  gCal.id = 'google-calendar';
  const kCal = new TestNode('a');
  kCal.href = 'https://calendar.kakao.com';
  const copyCal = new TestNode('button');
  copyCal.id = 'copy-calendar-details';
  calDialog.append(calTime, calPlace, devCal, gCal, kCal, copyCal);

  const expDock = new TestNode('nav');
  expDock.className = 'experience-dock';

  body.append(paper, composer, calDialog, expDock);

  const doc = {
    body,
    documentElement: htmlEl,
    createElement: tag => new TestNode(tag),
    createElementNS: (_ns, tag) => new TestNode(tag),
    getElementById: id => body.querySelector(`#${id}`),
    querySelector: sel => body.querySelector(sel),
    querySelectorAll: sel => body.querySelectorAll(sel),
    addEventListener() {},
  };
  const win = {
    innerWidth: 375,
    innerHeight: 760,
    scrollY: 0,
    location: { origin: 'http://127.0.0.1:8064' },
    addEventListener() {},
    getComputedStyle: () => ({ fontSize: '15px' }),
    requestAnimationFrame: cb => {
      cb();
      return 1;
    },
    setTimeout: () => 1,
    clearTimeout() {},
  };

  const guest = mountV4Guest({ doc, win });

  // 1. Default hides calendar save button (`v4CalendarBtn === 'false'`) and upgrades `#calendar-dialog`
  assert.equal(doc.body.dataset.v4CalendarBtn, 'false');
  assert.equal(calDialog.dataset.v4Upgraded, 'true');
  assert.equal(calDialog.querySelectorAll('.v4-cal-row').length, 4);
  assert.ok(calDialog.querySelector('.v4-cal-summary-card'));

  // 2. Groom (Left) & Bride (Right) buttons exist in order and toggle mutually exclusively
  const sideBtns = disclosures.querySelectorAll('.v4-account-side-btn');
  assert.equal(sideBtns.length, 2);
  assert.equal(sideBtns[0].dataset.side, 'groom');
  assert.equal(sideBtns[1].dataset.side, 'bride');

  sideBtns[0].click();
  assert.equal(groom.detail.open, true);
  assert.equal(bride.detail.open, false);
  assert.equal(sideBtns[0].dataset.open, 'true');

  sideBtns[1].click();
  assert.equal(groom.detail.open, false);
  assert.equal(bride.detail.open, true);
  assert.equal(sideBtns[0].dataset.open, 'false');
  assert.equal(sideBtns[1].dataset.open, 'true');

  // 3. 2-tier folded row preserves original `.account-copy`, splits bank/holder, and inserts `.v4-kakaopay-pill` inside `.v4-account-actions`
  assert.equal(groom.row.dataset.v4Upgraded, 'folded');
  assert.equal(groom.bankEl.textContent, '우리은행');
  assert.equal(groom.owner.querySelector('.v4-account-holder')?.textContent, '장성우');
  assert.equal(groom.copyBtn.parentNode.classList.contains('v4-account-actions'), true);

  guest.applyFeatures({ foldedPayFix: true, calendarSaveButton: true, companionMode: 'clay' });
  assert.equal(doc.body.dataset.v4CalendarBtn, 'true');
  const actionsChildren = groom.copyBtn.parentNode.children;
  assert.equal(actionsChildren[0].classList.contains('v4-kakaopay-pill'), true);
  assert.equal(actionsChildren[1], groom.copyBtn);

  // 4. Guestbook wish chips insert phrases and clamp cleanly to 300 Unicode codepoints
  const chips = form.querySelectorAll('.v4-wish-chip');
  assert.equal(chips.length, 4);
  chips[0].click();
  assert.match(msgInput.value, /결혼을 진심으로 축하해요/);
  assert.equal(Number(countSpan.textContent) > 10, true);

  msgInput.value = '축'.repeat(295);
  chips[0].click();
  assert.equal([...msgInput.value].length, 300);
  assert.equal(countSpan.textContent, '300');

  // 5. Single-line anti-wrap fitter shrinks overflowing heroVenue and yields to large-text mode
  assert.equal(heroVenue.dataset.v4Fitted, 'true');
  const fittedFs = Number.parseFloat(heroVenue.style.getPropertyValue('--v4-fit-fs'));
  assert.ok(fittedFs >= 11.5 && fittedFs < 15);

  htmlEl.classList.add('large-text');
  guest.applyFeatures({ foldedPayFix: true });
  assert.equal(heroVenue.dataset.v4Fitted, undefined);
});

