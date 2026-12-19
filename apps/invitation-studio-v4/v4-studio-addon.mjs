import { getSnapshot, loadSnapshot, contentReady } from './studio.mjs';
import {
  V4_ENHANCEMENT_SPECS,
  V4_PRESETS,
  V4_COMPANION_SCENES,
  V4_COMPANION_PRESENCE_OPTIONS,
  V4_COMPANION_FONT_OPTIONS,
  V4_GALLERY_FOLD_COUNTS,
  V4_SCENE_KEY_META,
  countActiveV4Features,
  createV4Store,
  normalizeV4Features,
} from './v4-schema.mjs';
import { renderCompanionSvg, sceneToPoseKey } from './v4-companions.mjs';

const LIVE_SEED_FLAG = 'sungso_studio_v4_v3base_seeded';

const SCENE_ID_TO_KEY = Object.freeze({
  top: 'cover',
  opening: 'opening',
  invitation: 'intro',
  'wedding-day': 'date',
  location: 'arrival',
  'our-story': 'story',
  gallery: 'album',
  accounts: 'gifting',
  guestbook: 'wishes',
  closing: 'ending',
  navigation: 'navigation',
});

const KEY_TO_SCENE_ID = Object.freeze({
  cover: 'top',
  opening: 'opening',
  intro: 'invitation',
  date: 'wedding-day',
  arrival: 'location',
  story: 'our-story',
  album: 'gallery',
  gifting: 'accounts',
  wishes: 'guestbook',
  ending: 'closing',
  navigation: 'navigation',
});

const GLOBAL_KEYS_SET = new Set(['palette', 'font', 'textSize', 'spacing', 'motion', 'photoTone']);

const SCENE_DESCRIPTIONS = Object.freeze({
  cover: '첫인상을 결정하는 대표 사진, 표지 구도와 예식 제목을 다듬어요.',
  opening: '청첩장을 열었을 때 처음 건네는 짧은 오프닝 문구와 연출이에요.',
  intro: '초대 인사말 본문과 양가 부모님·신랑·신부 소개 표기를 편집해요.',
  date: '예식 날짜, 시간, 달력 강조 표시와 카운트다운 구성을 설정해요.',
  album: '웨딩 사진 순서, 자르기, 대표 사진 지정과 펼침 방식을 관리해요.',
  arrival: '예식장 주소, 지도, 지하철·버스·자가용·주차 안내를 보기 쉽게 정리해요.',
  story: '두 사람의 이야기나 인터뷰·타임라인 장면을 구성해요.',
  gifting: '신랑·신부 측 계좌번호 안내와 참석 의사(RSVP) 카드를 설정해요.',
  wishes: '하객이 따뜻한 축하 인사를 남기는 방명록 구성을 다듬어요.',
  ending: '마무리 인사와 카카오톡 공유 미리보기 카드를 확인해요.',
  navigation: '하객이 원하는 구역으로 바로 이동하는 빠른 메뉴를 설정해요.',
});

const PRESET_CARDS = Object.freeze([
  {
    id: 'recommended',
    badge: '추천',
    title: '✨ 추천 밸런스',
    desc: '깔끔 단색 종이 + 교통 카드 + 3D 커플 인사',
  },
  {
    id: 'uxOnly',
    badge: '실용',
    title: '💎 실용 UX 중심',
    desc: '교통·달력·계좌·RSVP 보완만 깔끔하게 적용',
  },
  {
    id: 'motionOnly',
    badge: '감성',
    title: '🎬 모션 · 3D 캐릭터',
    desc: '스크롤 연출과 3D 커플 가이드만 켜서 비교',
  },
  {
    id: 'clean',
    badge: '원본',
    title: '↺ 원본 그대로 초기화',
    desc: '추가 효과를 모두 끄고 현재 청첩장 상태로 복귀',
  },
]);

const PRESENCE_SHORT_TITLES = Object.freeze({
  peek: '말하고 사라짐',
  'peek-tab': '사라진 뒤 작은 탭',
  always: '계속 함께',
});

const v4Store = createV4Store();

let features = normalizeV4Features({});
let currentSelectedKey = 'cover';
let activeTab = 'scene'; // 'scene' | 'style' | 'v4' | 'media'
let lastSceneId = 'top';
let lastGlobalKey = 'font';
let personaMode = 'standard';
let railDrawerOpen = false;
let switchingTabInternally = false;
let saveTimer = 0;

function escapeHtml(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function getPreviewWindow() {
  const frame = document.getElementById('invitation-preview');
  return frame?.contentWindow || null;
}

function postToPreview(payload) {
  const win = getPreviewWindow();
  if (!win) return;
  try {
    win.postMessage(payload, window.location.origin);
  } catch {
    // Preview frame may still be booting.
  }
}

function showStudioNotice(message) {
  const saveStatus = document.getElementById('save-status');
  if (saveStatus) saveStatus.textContent = message;
  const notice = document.getElementById('notice');
  if (notice) {
    notice.textContent = message;
    notice.hidden = false;
    clearTimeout(showStudioNotice._timer);
    showStudioNotice._timer = setTimeout(() => {
      notice.hidden = true;
    }, 2800);
  }
}

function totalSwitchCount() {
  return V4_ENHANCEMENT_SPECS.length + 1;
}

function syncPreviewFeatures() {
  postToPreview({
    type: 'studio-v4:features',
    features,
  });
  postToPreview({
    type: 'studio-v4:persona',
    mode: personaMode,
  });
}

function schedulePersist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const snap = (() => {
      try {
        return getSnapshot();
      } catch {
        return null;
      }
    })();
    v4Store
      .save({
        composition: snap?.composition || {},
        draft: snap?.content || null,
        v4: features,
      })
      .catch(() => {});
  }, 160);
}

function getVisibleSceneRows() {
  return [...document.querySelectorAll('#scene-list > li.scene-row')].map((row, index) => {
    const id = row.dataset.scene || '';
    const key = SCENE_ID_TO_KEY[id] || id;
    const strong = row.querySelector('.open-row strong');
    let label = '';
    if (strong) {
      label = [...strong.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent)
        .join('')
        .trim();
    }
    if (!label) label = strong?.textContent?.trim() || id;
    const sub = row.querySelector('.open-row small')?.textContent?.trim() || '';
    return { id, key, label, sub, index, row };
  });
}

function jumpToV3Target(targetId) {
  if (!targetId) return;
  const jump = document.querySelector('select.jump');
  if (jump && [...jump.options].some((opt) => opt.value === targetId)) {
    jump.value = targetId;
    if (typeof jump.onchange === 'function') {
      jump.onchange();
    } else {
      jump.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return;
  }
  if (GLOBAL_KEYS_SET.has(targetId)) {
    document.querySelector(`.style-chip[data-style-key="${targetId}"]`)?.click();
    return;
  }
  document.querySelector(`#scene-list .scene-row[data-scene="${targetId}"] .open-row`)?.click();
}

function setRailDrawer(open) {
  railDrawerOpen = Boolean(open);
  document.body.classList.toggle('v4-rail-open', railDrawerOpen);
  const backdrop = document.getElementById('v4-rail-backdrop');
  if (backdrop) backdrop.hidden = !railDrawerOpen;
}

function dockInspectorToActiveTab() {
  const inspector = document.getElementById('studio-settings');
  if (!inspector) return;
  inspector.dataset.v4Docked = '1';

  if (activeTab === 'scene') {
    const slot = document.getElementById('v4-scene-inspector-slot');
    if (slot && inspector.parentElement !== slot) slot.append(inspector);
    inspector.hidden = false;
  } else if (activeTab === 'style') {
    const slot = document.getElementById('v4-style-inspector-slot');
    if (slot && inspector.parentElement !== slot) slot.append(inspector);
    inspector.hidden = false;
  } else if (activeTab === 'media') {
    const slot = document.getElementById('v4-media-inspector-slot');
    if (slot && inspector.parentElement !== slot) slot.append(inspector);
    inspector.hidden = false;
  } else {
    inspector.hidden = true;
  }
}

function setActiveTab(nextTab, { syncV3Selection = true, resetScroll = true } = {}) {
  if (!['scene', 'style', 'v4', 'media'].includes(nextTab)) return;
  activeTab = nextTab;
  document.body.dataset.v4ActiveTab = activeTab;

  for (const btn of document.querySelectorAll('.v4-focus-tabs [data-v4-tab]')) {
    const selected = btn.dataset.v4Tab === activeTab;
    btn.setAttribute('aria-selected', selected ? 'true' : 'false');
  }

  const panelMap = {
    scene: 'v4-panel-scene',
    style: 'v4-panel-style',
    v4: 'v4-panel-v4',
    media: 'v4-panel-media',
  };
  for (const [tabKey, panelId] of Object.entries(panelMap)) {
    const panel = document.getElementById(panelId);
    if (panel) panel.hidden = tabKey !== activeTab;
  }

  if (syncV3Selection) {
    switchingTabInternally = true;
    try {
      if (activeTab === 'scene') {
        const scenes = getVisibleSceneRows();
        const validScene = scenes.find((s) => s.id === lastSceneId) || scenes[0];
        const currentMapped = KEY_TO_SCENE_ID[currentSelectedKey] || '';
        if (validScene && (GLOBAL_KEYS_SET.has(currentSelectedKey) || currentMapped !== validScene.id)) {
          jumpToV3Target(validScene.id);
        }
      } else if (activeTab === 'style' && !GLOBAL_KEYS_SET.has(currentSelectedKey)) {
        jumpToV3Target(lastGlobalKey || 'font');
      } else if (activeTab === 'media' && currentSelectedKey !== 'album') {
        const scenes = getVisibleSceneRows();
        if (scenes.some((s) => s.id === 'gallery')) {
          jumpToV3Target('gallery');
        }
      }
    } finally {
      switchingTabInternally = false;
    }
  }

  dockInspectorToActiveTab();
  renderSceneFocusHeader();
  renderInlineSceneBox(currentSelectedKey);
  renderStyleQuickCard();
  renderMediaV4Card();
  renderHubState();
  updateTopContextBar();

  if (resetScroll) {
    const scroller = document.getElementById('v4-focus-scroll');
    if (scroller) scroller.scrollTop = 0;
  }
}

function updateFeatures(patch, { spotSelector = '', spotLabel = '', scrollSpot = false, peekSceneId = '' } = {}) {
  const nextBubbles = patch?.companionBubbles
    ? { ...features.companionBubbles, ...patch.companionBubbles }
    : features.companionBubbles;
  features = normalizeV4Features({
    ...features,
    ...patch,
    companionBubbles: nextBubbles,
  });
  syncPreviewFeatures();
  schedulePersist();
  renderHubState();
  renderInlineSceneBox(currentSelectedKey);
  renderStyleQuickCard();
  renderMediaV4Card();
  decorateSceneRows();
  renderSceneFocusHeader();
  updateTopContextBar();

  if (spotSelector) {
    postToPreview({
      type: 'studio-v4:spot',
      selector: spotSelector,
      label: spotLabel,
      scroll: scrollSpot,
    });
  }
  if (peekSceneId && features.companionMode !== 'none') {
    postToPreview({
      type: 'studio-v4:peek-now',
      sceneId: peekSceneId,
    });
  }
}

function spotSceneByKey(key, { scroll = false } = {}) {
  const meta = V4_SCENE_KEY_META[key];
  if (!meta) return;
  postToPreview({
    type: 'studio-v4:spot',
    selector: meta.spotSelector,
    label: `📍 ${meta.spotLabel}`,
    scroll,
  });
}

async function importLiveInvitation({ silentIfEmpty = false } = {}) {
  try {
    const response = await fetch('/__local/live-snapshot.json', { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = await response.json();
    if (!payload?.snapshot) throw new Error('Empty snapshot');
    await loadSnapshot(payload.snapshot);
    const photoCount = payload.photoCount || payload.snapshot?.content?.photos?.length || 0;
    if (photoCount > 0) {
      try {
        localStorage.setItem(LIVE_SEED_FLAG, '1');
      } catch {
        // Ignore storage quota issues.
      }
    }
    showStudioNotice(`현재 청첩장 사진 ${photoCount}장과 문구를 로컬 V4로 불러왔어요 (운영 미배포)`);
    updateTabBadges();
    setTimeout(() => syncPreviewFeatures(), 140);
  } catch {
    if (!silentIfEmpty) {
      showStudioNotice('현재 청첩장 스냅샷을 불러오지 못했어요. 로컬 서버 상태를 확인해 주세요.');
    }
  }
}

function getActiveCompanionScene(key = currentSelectedKey) {
  const meta = V4_SCENE_KEY_META[key];
  const sceneId = meta?.companionSceneId || 'top';
  return V4_COMPANION_SCENES.find((item) => item.id === sceneId) || V4_COMPANION_SCENES[0];
}

function renderFeatureSwitchRow(spec) {
  const isOn = Boolean(features[spec.key]);
  return `
    <div class="v4-switch-item" data-v4-switch-row="${escapeHtml(spec.key)}" data-on="${isOn ? 'true' : 'false'}">
      <div class="v4-switch-copy" data-v4-toggle="${escapeHtml(spec.key)}">
        <strong>${escapeHtml(spec.title)}</strong>
        <small>${escapeHtml(spec.summary)}</small>
      </div>
      <button type="button" class="v4-spot-mini" data-v4-spot="${escapeHtml(spec.spotSelector)}" data-v4-spot-label="${escapeHtml(spec.spotLabel || spec.title)}">📍 위치</button>
      <button type="button" class="v4-toggle-pill" data-v4-toggle="${escapeHtml(spec.key)}" aria-pressed="${isOn ? 'true' : 'false'}" aria-label="${escapeHtml(spec.title)} 켜기/끄기"></button>
    </div>
  `;
}

function updateTabBadges() {
  const scenes = getVisibleSceneRows();
  const countText = `${scenes.length}개`;
  const railCount = document.getElementById('v4-rail-scene-count');
  if (railCount) railCount.textContent = countText;
  const drawerCount = document.getElementById('v4-drawer-count');
  if (drawerCount) drawerCount.textContent = String(scenes.length);

  const activeV4Count = countActiveV4Features(features);
  const v4Badge = document.getElementById('v4-tab-active-count');
  if (v4Badge) {
    v4Badge.textContent = activeV4Count > 0 ? String(activeV4Count) : 'OFF';
    v4Badge.dataset.active = activeV4Count > 0 ? '1' : '0';
  }

  let photoTotal = 0;
  try {
    const snap = getSnapshot();
    photoTotal = snap?.content?.photos?.length || 0;
  } catch {
    photoTotal = 0;
  }
  if (!photoTotal) {
    const galleryRow = scenes.find((s) => s.id === 'gallery');
    const parsed = parseInt(galleryRow?.sub || '0', 10);
    if (!Number.isNaN(parsed)) photoTotal = parsed;
  }
  const mediaBadge = document.getElementById('v4-tab-photo-count');
  if (mediaBadge) {
    mediaBadge.textContent = photoTotal > 0 ? `${photoTotal}장` : '';
  }

  for (const btn of document.querySelectorAll('[data-v4-persona]')) {
    btn.setAttribute('aria-pressed', btn.dataset.v4Persona === personaMode ? 'true' : 'false');
  }
}

function updateTopContextBar() {
  updateTabBadges();
  const crumb = document.getElementById('v4-focus-crumb');
  if (!crumb) return;

  if (activeTab === 'scene') {
    const scenes = getVisibleSceneRows();
    const match =
      scenes.find((s) => s.key === currentSelectedKey) ||
      scenes.find((s) => s.id === lastSceneId) ||
      scenes[0];
    crumb.textContent = match ? `${match.label} 편집 중` : '장면 편집';
  } else if (activeTab === 'style') {
    crumb.textContent = '전체 색감 · 서체 · 여백';
  } else if (activeTab === 'v4') {
    crumb.textContent = `3D 캐릭터 · V4 효과 (${countActiveV4Features(features)}/${totalSwitchCount()} 켜짐)`;
  } else {
    crumb.textContent = '사진첩 · 표지 · 배경음악';
  }
}

function mountWorkbenchV4() {
  const workbench = document.querySelector('main.workbench');
  const sceneRail = workbench?.querySelector('aside.scene-rail');
  const previewPanel = workbench?.querySelector('section.preview-panel');
  const resizer = workbench?.querySelector('.resize-v3');
  const inspector = document.getElementById('studio-settings') || document.querySelector('aside.inspector');
  if (!workbench || !sceneRail || !previewPanel || !inspector || document.getElementById('v4-focus-pane')) {
    return;
  }

  document.body.dataset.v4Focused = '1';
  document.body.dataset.v4Theme = 'crisp';
  document.body.dataset.v4ActiveTab = activeTab;
  inspector.dataset.v4Docked = '1';

  // Header safety badge & Ctrl+K quick button
  const headerActions = document.querySelector('.app-header .preview-actions');
  if (headerActions && !headerActions.querySelector('.v4-local-badge')) {
    const badge = document.createElement('span');
    badge.className = 'v4-local-badge';
    badge.textContent = '🔒 로컬 V4 · 실제 청첩장 미배포';
    headerActions.prepend(badge);
  }

  // 1. Place Scene Rail as Column 1 (Left Outline on wide screens, slide-over drawer on compact screens)
  workbench.prepend(sceneRail);

  const backdrop = document.createElement('div');
  backdrop.id = 'v4-rail-backdrop';
  backdrop.className = 'v4-rail-backdrop';
  backdrop.hidden = true;
  backdrop.addEventListener('click', () => setRailDrawer(false));
  workbench.append(backdrop);

  const v3Style = sceneRail.querySelector('section.v3-style');
  const mediaShortcuts = sceneRail.querySelector('.media-shortcuts');
  const editorSave = sceneRail.querySelector('.editor-save');
  const addSceneBtn = document.getElementById('add-scene');

  // Build crisp Left Rail Header & Footer
  const railHeader = document.createElement('header');
  railHeader.className = 'v4-rail-header';
  railHeader.innerHTML = `
    <div class="v4-rail-title">
      <span class="v4-eyebrow">CHAPTERS</span>
      <div class="v4-rail-title-row">
        <strong>청첩장 목차</strong>
        <span class="v4-count-pill" id="v4-rail-scene-count"></span>
      </div>
    </div>
    <div class="v4-rail-actions"></div>
  `;
  const railActions = railHeader.querySelector('.v4-rail-actions');
  const hiddenBtn = sceneRail.querySelector('.hidden-link');
  if (hiddenBtn) {
    railActions.append(hiddenBtn);
  }
  if (addSceneBtn) {
    addSceneBtn.textContent = '＋ 추가';
    addSceneBtn.className = 'v4-rail-add';
    railActions.append(addSceneBtn);
  }
  const closeRailBtn = document.createElement('button');
  closeRailBtn.type = 'button';
  closeRailBtn.className = 'v4-rail-close';
  closeRailBtn.dataset.v4CloseRail = '1';
  closeRailBtn.setAttribute('aria-label', '목차 닫기');
  closeRailBtn.textContent = '✕';
  railActions.append(closeRailBtn);

  const railHint = document.createElement('p');
  railHint.className = 'v4-rail-hint';
  railHint.textContent = '⠿ 끌어서 순서 변경 · 스위치로 표시/숨김';

  sceneRail.prepend(railHeader, railHint);

  const railFooter = document.createElement('footer');
  railFooter.className = 'v4-rail-footer';
  railFooter.innerHTML = `
    <div class="v4-persona-bar">
      <span class="v4-persona-label">👓 하객 시선</span>
      <div class="v4-persona-pills">
        <button type="button" data-v4-persona="standard" aria-pressed="true">일반</button>
        <button type="button" data-v4-persona="parents" aria-pressed="false">어르신 큰글씨</button>
      </div>
    </div>
  `;
  railFooter.addEventListener('click', handleV4Click);
  sceneRail.append(railFooter);

  sceneRail.addEventListener('click', (event) => {
    if (event.target.closest('[data-v4-close-rail]')) {
      setRailDrawer(false);
      return;
    }
    const openRow = event.target.closest('.scene-row .open-row');
    if (openRow) {
      const row = openRow.closest('.scene-row');
      if (row?.dataset?.scene) lastSceneId = row.dataset.scene;
      setRailDrawer(false);
      if (activeTab !== 'scene') {
        setActiveTab('scene', { syncV3Selection: false });
      }
    }
  });

  // 2. Build Column 3 (Right Focused 4-Tab Inspector Pane)
  const focusPane = document.createElement('aside');
  focusPane.id = 'v4-focus-pane';
  focusPane.className = 'v4-focus-pane';
  focusPane.setAttribute('aria-label', '집중 편집 패널');
  focusPane.innerHTML = `
    <header class="v4-focus-header">
      <div class="v4-focus-topbar">
        <button type="button" class="v4-drawer-btn" data-v4-open-rail="1" title="장면 순서 변경 및 표시/숨김">
          <span>☰ 목차·순서</span>
          <em id="v4-drawer-count"></em>
        </button>
        <span class="v4-focus-crumb" id="v4-focus-crumb">표지 디자인 편집 중</span>
        <button type="button" class="v4-find-btn" data-v4-open-find="1" title="설정 검색 (Ctrl+K)">
          🔍 설정 찾기 <kbd>Ctrl K</kbd>
        </button>
      </div>

      <nav class="v4-focus-tabs" role="tablist" aria-label="편집 영역 전환">
        <button type="button" role="tab" data-v4-tab="scene" aria-selected="true">
          <span>장면 편집</span>
        </button>
        <button type="button" role="tab" data-v4-tab="style" aria-selected="false">
          <span>전체 스타일</span>
        </button>
        <button type="button" role="tab" data-v4-tab="v4" aria-selected="false">
          <span>3D · V4 효과</span>
          <em class="v4-tab-pill" id="v4-tab-active-count">OFF</em>
        </button>
        <button type="button" role="tab" data-v4-tab="media" aria-selected="false">
          <span>사진 · 음악</span>
          <em class="v4-tab-pill v4-tab-pill--subtle" id="v4-tab-photo-count"></em>
        </button>
      </nav>
    </header>

    <div class="v4-focus-scroll" id="v4-focus-scroll">
      <section id="v4-panel-scene" class="v4-tab-panel" aria-label="선택한 장면 편집">
        <div id="v4-quick-chapters" class="v4-quick-chapters" aria-label="빠른 장면 이동"></div>
        <div id="v4-scene-header" class="v4-scene-header"></div>
        <div id="v4-scene-inline-host"></div>
        <div id="v4-scene-inspector-slot" class="v4-inspector-slot"></div>
      </section>

      <section id="v4-panel-style" class="v4-tab-panel" aria-label="전체 스타일 편집" hidden>
        <div class="v4-panel-intro">
          <div>
            <span class="v4-eyebrow">GLOBAL STYLE</span>
            <h2>전체 색감 · 서체 · 분위기</h2>
            <p>청첩장 전체에 공통으로 적용되는 색감 팔레트, 글씨체, 여백, 스크롤 모션을 설정합니다.</p>
          </div>
          <button type="button" class="v4-secondary-btn" data-v4-open-presets="1">추천 조합</button>
        </div>
        <div id="v4-style-paper-card"></div>
        <div id="v4-style-host" class="v4-style-host"></div>
        <div id="v4-style-inspector-slot" class="v4-inspector-slot"></div>
      </section>

      <section id="v4-panel-v4" class="v4-tab-panel" aria-label="3D 캐릭터 및 V4 효과" hidden>
        <div id="v4-hub" class="v4-hub-studio"></div>
      </section>

      <section id="v4-panel-media" class="v4-tab-panel" aria-label="사진첩 및 배경음악 관리" hidden>
        <div class="v4-panel-intro">
          <div>
            <span class="v4-eyebrow">PHOTOS &amp; MUSIC</span>
            <h2>사진첩 · 표지 · 배경음악</h2>
            <p>여러 장의 사진을 끌어다 놓고 순서를 바꾸거나 자르기·대표 표지 지정을 한곳에서 진행합니다.</p>
          </div>
          <button type="button" class="v4-secondary-btn" data-v4-load-live="1">📥 실제 28장 동기화</button>
        </div>
        <div id="v4-media-shortcuts-host" class="v4-media-shortcuts-host"></div>
        <div id="v4-media-v4-card"></div>
        <div id="v4-media-inspector-slot" class="v4-inspector-slot"></div>
      </section>
    </div>
  `;

  if (resizer) {
    resizer.after(focusPane);
  } else {
    workbench.append(focusPane);
  }

  // Relocate V3's global style box, media shortcuts, inspector, and sticky save footer into Focused Pane
  if (v3Style) {
    document.getElementById('v4-style-host')?.append(v3Style);
  }
  if (mediaShortcuts) {
    document.getElementById('v4-media-shortcuts-host')?.append(mediaShortcuts);
  }
  document.getElementById('v4-scene-inspector-slot')?.append(inspector);

  if (editorSave) {
    const saveCopyBtn = editorSave.querySelector('.save-copy');
    if (saveCopyBtn) {
      saveCopyBtn.textContent = '💾 이 기기에 안전 저장';
      saveCopyBtn.title = '실제 모바일 청첩장에는 배포되지 않고 이 컴퓨터에만 안전하게 저장됩니다.';
      saveCopyBtn.addEventListener('click', async () => {
        const snap = (() => {
          try {
            return getSnapshot();
          } catch {
            return null;
          }
        })();
        await v4Store.save({
          composition: snap?.composition || {},
          draft: snap?.content || null,
          v4: features,
        });
        showStudioNotice('편집 내용과 V4 효과가 이 컴퓨터에 안전하게 저장되었어요 (실제 청첩장 미배포)');
      });
    }
    focusPane.append(editorSave);
  }

  // Event delegation on Right Focused Pane
  focusPane.addEventListener('click', handleFocusPaneClick);
  focusPane.addEventListener('input', handleV4Input);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && railDrawerOpen) {
      setRailDrawer(false);
    }
  });
}

function renderSceneFocusHeader() {
  const quickHost = document.getElementById('v4-quick-chapters');
  const headerHost = document.getElementById('v4-scene-header');
  if (!headerHost) return;

  const scenes = getVisibleSceneRows();
  const activeItem =
    scenes.find((item) => item.key === currentSelectedKey) ||
    scenes.find((item) => item.id === lastSceneId) ||
    scenes[0];

  if (quickHost) {
    quickHost.innerHTML = scenes
      .map((item, idx) => {
        const isCurrent = item.id === activeItem?.id;
        return `
          <button
            type="button"
            class="v4-chapter-pill"
            data-v4-jump-scene="${escapeHtml(item.id)}"
            aria-pressed="${isCurrent ? 'true' : 'false'}"
          >
            <span class="v4-chapter-num">${idx + 1}</span>
            <span>${escapeHtml(item.label)}</span>
          </button>
        `;
      })
      .join('');
  }

  if (!activeItem) {
    headerHost.innerHTML = '';
    return;
  }

  const chapterNo = String(activeItem.index + 1).padStart(2, '0');
  const totalNo = String(scenes.length).padStart(2, '0');
  const meta = V4_SCENE_KEY_META[activeItem.key];
  const desc = SCENE_DESCRIPTIONS[activeItem.key] || '선택한 장면의 문구, 사진, 레이아웃 구성을 편집합니다.';
  const prevDisabled = activeItem.index <= 0;
  const nextDisabled = activeItem.index >= scenes.length - 1;

  headerHost.innerHTML = `
    <div class="v4-scene-head-top">
      <span class="v4-chapter-badge">CHAPTER ${chapterNo} / ${totalNo}</span>
      ${activeItem.sub ? `<span class="v4-scene-current-style">${escapeHtml(activeItem.sub)}</span>` : ''}
      <div class="v4-scene-step-btns">
        ${
          meta
            ? `<button type="button" class="v4-spot-mini" data-v4-spot="${escapeHtml(meta.spotSelector)}" data-v4-spot-label="${escapeHtml(meta.spotLabel)}">📍 위치 표시</button>`
            : ''
        }
        <button type="button" class="v4-step-btn" data-v4-step="prev" ${prevDisabled ? 'disabled' : ''} title="이전 장면">← 이전</button>
        <button type="button" class="v4-step-btn" data-v4-step="next" ${nextDisabled ? 'disabled' : ''} title="다음 장면">다음 →</button>
      </div>
    </div>
    <h2 class="v4-scene-title">${escapeHtml(activeItem.label)}</h2>
    <p class="v4-scene-desc">${escapeHtml(desc)}</p>
  `;
}

function renderStyleQuickCard() {
  const host = document.getElementById('v4-style-paper-card');
  if (!host) return;
  const cleanPaperSpec = V4_ENHANCEMENT_SPECS.find((item) => item.key === 'cleanPaper');
  if (!cleanPaperSpec) return;
  host.innerHTML = `
    <div class="v4-clean-paper-card">
      ${renderFeatureSwitchRow(cleanPaperSpec)}
    </div>
  `;
}

function renderMediaV4Card() {
  const host = document.getElementById('v4-media-v4-card');
  if (!host) return;
  const mediaSpecs = V4_ENHANCEMENT_SPECS.filter((item) =>
    ['galleryFold', 'guestSnap'].includes(item.key),
  );
  host.innerHTML = `
    <div class="v4-studio-card v4-media-v4-box">
      <div class="v4-card-head-inline">
        <strong>✨ 사진첩 V4 편의 옵션</strong>
        <small>많아진 사진도 깔끔하게 접어 보여줄 수 있어요</small>
      </div>
      ${mediaSpecs.map(renderFeatureSwitchRow).join('')}
      ${renderSceneSubOptions('album')}
    </div>
  `;
}

function renderHubState() {
  const hub = document.getElementById('v4-hub');
  if (!hub) return;

  const activeScene = getActiveCompanionScene();
  const previewMode = features.companionMode === 'none' ? 'clay' : features.companionMode;
  const scrollFeatures = V4_ENHANCEMENT_SPECS.filter((item) => item.group === 'scroll');
  const uxFeatures = V4_ENHANCEMENT_SPECS.filter((item) => item.group === 'ux');
  const wasAllLinesOpen = Boolean(hub.querySelector('#v4-all-lines-drawer')?.open);
  const activeBubbleText =
    features.companionBubbles?.[activeScene.id] ?? activeScene.defaultBubble;

  hub.innerHTML = `
    <section class="v4-studio-card">
      <div class="v4-card-head">
        <div>
          <span class="v4-eyebrow">QUICK PRESETS</span>
          <h3>원클릭 구성 프리셋</h3>
        </div>
        <button type="button" class="v4-secondary-btn" data-v4-load-live="1">📥 현재 청첩장 불러오기</button>
      </div>
      <div class="v4-preset-grid">
        ${PRESET_CARDS.map(
          (card) => `
          <button type="button" class="v4-preset-card" data-v4-preset="${card.id}">
            <span class="v4-preset-tag">${escapeHtml(card.badge)}</span>
            <strong>${escapeHtml(card.title)}</strong>
            <small>${escapeHtml(card.desc)}</small>
          </button>`,
        ).join('')}
      </div>
    </section>

    <section class="v4-studio-card">
      <div class="v4-card-head">
        <div>
          <span class="v4-eyebrow">3D COUPLE COMPANION</span>
          <h3>3D 커플 가이드 · 웨딩 글씨체</h3>
        </div>
        ${
          features.companionMode !== 'none'
            ? `<button type="button" class="v4-peek-pill" data-v4-peek-now="${escapeHtml(activeScene.id)}">👋 지금 등장 보기</button>`
            : ''
        }
      </div>

      <div class="v4-char-live-preview" data-font="${escapeHtml(features.companionFont)}">
        <div class="v4-char-stage" aria-hidden="true">
          ${renderCompanionSvg(sceneToPoseKey(activeScene.id), previewMode, 'v4-hub-svg')}
        </div>
        <div class="v4-char-live-bubble">
          <span class="v4-char-scene-tag">${escapeHtml(activeScene.label)} 도착 인사 미리보기</span>
          <p>“${escapeHtml(activeBubbleText)}”</p>
        </div>
      </div>

      <div class="v4-seg-group">
        <span class="v4-seg-label">캐릭터 스타일</span>
        <div class="v4-seg-row">
          ${[
            { id: 'none', title: '끄기', desc: '표시 안 함' },
            { id: 'clay', title: '3D 클레이 커플', desc: '살짝 움직이는 입체형' },
            { id: 'mini', title: '미니 일러스트', desc: '심플한 원형 배지' },
          ]
            .map(
              (opt) => `
            <button type="button" class="v4-seg-btn" data-v4-mode="${opt.id}" aria-pressed="${features.companionMode === opt.id ? 'true' : 'false'}">
              <strong>${opt.title}</strong>
              <small>${opt.desc}</small>
            </button>`,
            )
            .join('')}
        </div>
      </div>

      ${
        features.companionMode !== 'none'
          ? `
        <div class="v4-seg-group">
          <span class="v4-seg-label">화면 가림 방지 (등장 후 자동 숨김)</span>
          <div class="v4-seg-row">
            ${V4_COMPANION_PRESENCE_OPTIONS.map(
              (opt) => `
              <button type="button" class="v4-seg-btn" data-v4-presence="${opt.id}" aria-pressed="${features.companionPresence === opt.id ? 'true' : 'false'}" title="${escapeHtml(opt.desc)}">
                <strong>${escapeHtml(PRESENCE_SHORT_TITLES[opt.id] || opt.label)}</strong>
                <small>${opt.id === 'peek' ? '인사 후 완전 숨김' : opt.id === 'peek-tab' ? '작은 탭만 남김' : '계속 화면에 유지'}</small>
              </button>`,
            ).join('')}
          </div>
        </div>

        <div class="v4-seg-split">
          ${
            features.companionPresence !== 'always'
              ? `
            <div class="v4-seg-group">
              <span class="v4-seg-label">머무는 시간</span>
              <div class="v4-seg-row">
                ${[
                  { ms: 2800, title: '2.8초', desc: '빠르게' },
                  { ms: 3800, title: '3.8초', desc: '추천' },
                  { ms: 5200, title: '5.2초', desc: '여유롭게' },
                ]
                  .map(
                    (opt) => `
                  <button type="button" class="v4-seg-btn" data-v4-duration="${opt.ms}" aria-pressed="${features.companionDurationMs === opt.ms ? 'true' : 'false'}">
                    <strong>${opt.title}</strong>
                    <small>${opt.desc}</small>
                  </button>`,
                  )
                  .join('')}
              </div>
            </div>`
              : ''
          }
          <div class="v4-seg-group">
            <span class="v4-seg-label">등장 모서리</span>
            <div class="v4-seg-row v4-seg-row--two">
              <button type="button" class="v4-seg-btn" data-v4-side="right" aria-pressed="${features.companionSide === 'right' ? 'true' : 'false'}">
                <strong>우측 하단</strong>
                <small>기본 위치</small>
              </button>
              <button type="button" class="v4-seg-btn" data-v4-side="left" aria-pressed="${features.companionSide === 'left' ? 'true' : 'false'}">
                <strong>좌측 하단</strong>
                <small>반대쪽 배치</small>
              </button>
            </div>
          </div>
        </div>

        <div class="v4-seg-group">
          <span class="v4-seg-label">말풍선 · V4 카드 웨딩 글씨체</span>
          <div class="v4-seg-row v4-seg-row--fonts">
            ${V4_COMPANION_FONT_OPTIONS.map(
              (opt) => `
              <button type="button" class="v4-seg-btn v4-font-sample" data-font-id="${opt.id}" data-v4-font="${opt.id}" aria-pressed="${features.companionFont === opt.id ? 'true' : 'false'}">
                <strong>${escapeHtml(opt.label)}</strong>
                <small>${escapeHtml(opt.note)}</small>
              </button>`,
            ).join('')}
          </div>
        </div>

        <details class="v4-lines-drawer" id="v4-all-lines-drawer" ${wasAllLinesOpen ? 'open' : ''}>
          <summary>💬 구역별 인사 한마디 모두 편집 (${V4_COMPANION_SCENES.length}개 구역)</summary>
          <div class="v4-lines-list">
            ${V4_COMPANION_SCENES.map((scene) => {
              const val = features.companionBubbles?.[scene.id] ?? scene.defaultBubble;
              return `
                <label class="v4-line-field">
                  <span>${escapeHtml(scene.label)}</span>
                  <input
                    type="text"
                    maxlength="90"
                    data-v4-bubble-scene="${escapeHtml(scene.id)}"
                    value="${escapeHtml(val)}"
                    placeholder="${escapeHtml(scene.defaultBubble)}"
                  />
                </label>
              `;
            }).join('')}
          </div>
        </details>
      `
          : ''
      }
    </section>

    <section class="v4-studio-card">
      <div class="v4-card-head">
        <div>
          <span class="v4-eyebrow">SCROLL &amp; GUEST UX</span>
          <h3>스크롤 이펙트 · 하객 편의 스위치</h3>
        </div>
        <span class="v4-count-pill">${countActiveV4Features(features)} / ${totalSwitchCount()} 켜짐</span>
      </div>

      <div class="v4-switch-section-title">✨ 스크롤 이펙트 (4가지)</div>
      <div class="v4-switch-stack">
        ${scrollFeatures.map(renderFeatureSwitchRow).join('')}
      </div>

      <div class="v4-switch-section-title">💎 하객 편의 · 디테일 보완 (${uxFeatures.length}가지)</div>
      <div class="v4-switch-stack">
        ${uxFeatures.map(renderFeatureSwitchRow).join('')}
      </div>
    </section>
  `;
}

const GUESTBOOK_STORAGE_RE = /^sungso_invitation_studio_6_1_.*_guestbook$/;

function readLocalGuestbookEntries() {
  const entries = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const storageKey = localStorage.key(i);
      if (!storageKey || !GUESTBOOK_STORAGE_RE.test(storageKey)) continue;
      const raw = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (!Array.isArray(raw)) continue;
      for (const item of raw) {
        if (!item || !item.id) continue;
        entries.push({ ...item, _storageKey: storageKey });
      }
    }
  } catch {
    // Ignore storage read errors.
  }
  entries.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  return entries;
}

function refreshPreviewGuestbook() {
  const iframe = document.querySelector('#preview-frame, iframe.preview-frame, iframe');
  try {
    const doc = iframe?.contentDocument;
    if (!doc) return;
    const refreshBtn = doc.querySelector('#guestbook-refresh');
    if (refreshBtn) {
      refreshBtn.click();
    } else {
      iframe.contentWindow?.location.reload();
    }
  } catch {
    // Ignore cross-origin or detached iframe errors.
  }
}

function deleteLocalGuestbookEntry(storageKey, id) {
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (!Array.isArray(raw)) return false;
    const next = raw.filter((item) => item && item.id !== id);
    localStorage.setItem(storageKey, JSON.stringify(next));
    refreshPreviewGuestbook();
    return true;
  } catch {
    return false;
  }
}

function clearAllLocalGuestbookEntries() {
  let removed = 0;
  try {
    const keys = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && GUESTBOOK_STORAGE_RE.test(k)) keys.push(k);
    }
    for (const k of keys) {
      const raw = JSON.parse(localStorage.getItem(k) || '[]');
      if (Array.isArray(raw)) removed += raw.length;
      localStorage.setItem(k, '[]');
    }
    refreshPreviewGuestbook();
  } catch {
    // Ignore storage errors.
  }
  return removed;
}

function formatGuestbookDate(iso) {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

function renderGuestbookAdminCard() {
  const entries = readLocalGuestbookEntries();
  return `
    <div class="v4-gb-admin">
      <div class="v4-gb-admin-head">
        <div>
          <strong>📋 방명록 관리 (관리자)</strong>
          <small>이 기기 미리보기에 저장된 방명록 ${entries.length}개 · 개별 또는 전체 삭제할 수 있어요</small>
        </div>
        <div class="v4-gb-admin-actions">
          <button type="button" class="v4-mini-pill" data-v4-gb-refresh="1">새로고침</button>
          ${
            entries.length > 0
              ? `<button type="button" class="v4-mini-pill v4-mini-pill--danger" data-v4-gb-clear-all="1">전체 삭제</button>`
              : ''
          }
        </div>
      </div>
      ${
        entries.length === 0
          ? `<p class="v4-gb-admin-empty">저장된 방명록 메시지가 없어요. 미리보기에서 메시지를 남기면 이곳에서 관리할 수 있습니다.</p>`
          : `<ul class="v4-gb-admin-list">
              ${entries
                .map(
                  (entry) => `
                <li class="v4-gb-admin-item">
                  <div class="v4-gb-admin-meta">
                    <strong>${escapeHtml(entry.name || '익명')}</strong>
                    <span>${escapeHtml(formatGuestbookDate(entry.createdAt))}</span>
                  </div>
                  <p class="v4-gb-admin-msg">${escapeHtml(entry.message || '')}</p>
                  <button
                    type="button"
                    class="v4-gb-admin-del"
                    data-v4-gb-delete-key="${escapeHtml(entry._storageKey)}"
                    data-v4-gb-delete-id="${escapeHtml(entry.id)}"
                  >삭제</button>
                </li>`,
                )
                .join('')}
            </ul>`
      }
    </div>
  `;
}

function renderSceneSubOptions(selectedKey) {
  const parts = [];
  if (selectedKey === 'wishes') {
    parts.push(renderGuestbookAdminCard());
  }
  if (selectedKey === 'album' && features.galleryFold) {
    parts.push(`
      <div class="v4-inline-subrow">
        <span>📸 처음 펼쳐 보여줄 사진 수</span>
        <div class="v4-mini-pill-group">
          ${V4_GALLERY_FOLD_COUNTS.map(
            (cnt) => `
            <button type="button" class="v4-mini-pill" data-v4-fold-count="${cnt}" aria-pressed="${features.galleryFoldCount === cnt ? 'true' : 'false'}">${cnt}장</button>`,
          ).join('')}
        </div>
      </div>
    `);
  }
  if (selectedKey === 'album' && features.guestSnap) {
    parts.push(`
      <div class="v4-inline-subrow">
        <span>🔗 하객 스냅 외부 앨범 주소 (선택 · HTTPS)</span>
      </div>
      <input
        type="url"
        class="v4-sub-input"
        data-v4-snap-url="1"
        value="${escapeHtml(features.guestSnapUrl)}"
        placeholder="https://... (비워두면 미리보기 버튼으로 표시)"
      />
    `);
  }
  if (selectedKey === 'gifting' && features.rsvpSection) {
    parts.push(`
      <div class="v4-inline-subrow">
        <span>📝 참석 확인 추가 질문</span>
        <div class="v4-mini-pill-group">
          <button type="button" class="v4-mini-pill" data-v4-bool="rsvpMealOption" aria-pressed="${features.rsvpMealOption ? 'true' : 'false'}">식사 여부</button>
          <button type="button" class="v4-mini-pill" data-v4-bool="rsvpBusOption" aria-pressed="${features.rsvpBusOption ? 'true' : 'false'}">대절버스 탑승</button>
        </div>
      </div>
    `);
  }
  if (!parts.length) return '';
  return `<div class="v4-inline-subopts">${parts.join('')}</div>`;
}

function renderInlineSceneBox(selectedKey = currentSelectedKey) {
  // Remove any legacy inline box inside #editor-content so it never leaks across tabs
  document.querySelector('#editor-content > .v4-inline-scene-box')?.remove();

  const host = document.getElementById('v4-scene-inline-host');
  if (!host) return;

  const meta = V4_SCENE_KEY_META[selectedKey];
  if (!meta || GLOBAL_KEYS_SET.has(selectedKey)) {
    host.innerHTML = '';
    return;
  }

  const sceneFeatures = (meta.featureKeys || [])
    .map((key) => V4_ENHANCEMENT_SPECS.find((item) => item.key === key))
    .filter(Boolean);

  const companionScene = meta.companionSceneId
    ? V4_COMPANION_SCENES.find((item) => item.id === meta.companionSceneId)
    : null;

  const showCompanionInput = Boolean(companionScene && features.companionMode !== 'none');
  const hasSubOptions = selectedKey === 'wishes';
  if (!sceneFeatures.length && !showCompanionInput && !hasSubOptions) {
    host.innerHTML = '';
    return;
  }

  const bubbleValue = companionScene
    ? features.companionBubbles?.[companionScene.id] ?? companionScene.defaultBubble
    : '';

  host.innerHTML = `
    <section class="v4-inline-scene-box" aria-label="이 장면의 V4 추가 기능">
      <div class="v4-inline-spotbar">
        <span>✨ 이 장면에 추가할 수 있는 V4 기능</span>
        ${
          showCompanionInput
            ? `<button type="button" class="v4-spot-mini" data-v4-peek-now="${escapeHtml(companionScene.id)}">👋 캐릭터 인사 보기</button>`
            : ''
        }
      </div>
      ${sceneFeatures.map(renderFeatureSwitchRow).join('')}
      ${renderSceneSubOptions(selectedKey)}
      ${
        showCompanionInput
          ? `
        <div class="v4-inline-dialogue">
          <div class="v4-inline-dialogue-avatar" aria-hidden="true">
            ${renderCompanionSvg(sceneToPoseKey(companionScene.id), features.companionMode, `v4-inline-${companionScene.id}`)}
          </div>
          <label>
            <span>💬 ‘${escapeHtml(companionScene.label)}’ 도착 시 캐릭터 인사말</span>
            <input
              type="text"
              maxlength="90"
              data-v4-bubble-scene="${escapeHtml(companionScene.id)}"
              value="${escapeHtml(bubbleValue)}"
              placeholder="${escapeHtml(companionScene.defaultBubble)}"
            />
          </label>
        </div>`
          : ''
      }
    </section>
  `;
}

function decorateSceneRows() {
  const rows = document.querySelectorAll('#scene-list .scene-row');
  for (const row of rows) {
    const sceneId = row.dataset.scene;
    const key = SCENE_ID_TO_KEY[sceneId] || sceneId;
    const meta = V4_SCENE_KEY_META[key];
    const titleStrong = row.querySelector('.open-row strong');
    if (!titleStrong || !meta) continue;

    let badge = titleStrong.querySelector('.v4-scene-badge');
    const enabledCount = (meta.featureKeys || []).filter((fKey) => Boolean(features[fKey])).length;
    if (enabledCount > 0) {
      if (!badge) {
        badge = document.createElement('em');
        badge.className = 'v4-scene-badge';
        badge.style.fontStyle = 'normal';
        titleStrong.append(badge);
      }
      badge.textContent = `+${enabledCount}`;
    } else if (badge) {
      badge.remove();
    }
  }
}

function handleFocusPaneClick(event) {
  const tabBtn = event.target.closest('.v4-focus-tabs [data-v4-tab]');
  if (tabBtn) {
    setActiveTab(tabBtn.dataset.v4Tab);
    return;
  }

  if (event.target.closest('[data-v4-open-rail]')) {
    setRailDrawer(!railDrawerOpen);
    return;
  }

  if (event.target.closest('[data-v4-open-find]')) {
    document.querySelector('.editor-bar .open-find')?.click();
    return;
  }

  if (event.target.closest('[data-v4-open-presets]')) {
    document.getElementById('open-presets')?.click();
    return;
  }

  const jumpSceneBtn = event.target.closest('[data-v4-jump-scene]');
  if (jumpSceneBtn) {
    const sceneId = jumpSceneBtn.dataset.v4JumpScene;
    lastSceneId = sceneId;
    jumpToV3Target(sceneId);
    return;
  }

  const stepBtn = event.target.closest('[data-v4-step]');
  if (stepBtn) {
    const dir = stepBtn.dataset.v4Step;
    const scenes = getVisibleSceneRows();
    const curIdx = scenes.findIndex((s) => s.key === currentSelectedKey || s.id === lastSceneId);
    const nextItem = scenes[curIdx + (dir === 'prev' ? -1 : 1)];
    if (nextItem) {
      lastSceneId = nextItem.id;
      jumpToV3Target(nextItem.id);
    }
    return;
  }

  handleV4Click(event);
}

function handleV4Click(event) {
  const gbRefreshBtn = event.target.closest('[data-v4-gb-refresh]');
  if (gbRefreshBtn) {
    renderInlineSceneBox(currentSelectedKey);
    showStudioNotice('방명록 목록을 새로고침했어요.');
    return;
  }

  const gbDeleteBtn = event.target.closest('[data-v4-gb-delete-id]');
  if (gbDeleteBtn) {
    const storageKey = gbDeleteBtn.dataset.v4GbDeleteKey;
    const id = gbDeleteBtn.dataset.v4GbDeleteId;
    if (storageKey && id && deleteLocalGuestbookEntry(storageKey, id)) {
      renderInlineSceneBox(currentSelectedKey);
      showStudioNotice('선택한 방명록 메시지를 삭제했어요.');
    }
    return;
  }

  const gbClearBtn = event.target.closest('[data-v4-gb-clear-all]');
  if (gbClearBtn) {
    if (window.confirm('저장된 방명록 메시지를 모두 삭제할까요?')) {
      const removed = clearAllLocalGuestbookEntries();
      renderInlineSceneBox(currentSelectedKey);
      showStudioNotice(`방명록 메시지 ${removed}개를 모두 삭제했어요.`);
    }
    return;
  }

  const presetBtn = event.target.closest('[data-v4-preset]');
  if (presetBtn) {
    const id = presetBtn.dataset.v4Preset;
    const preset = V4_PRESETS[id];
    const card = PRESET_CARDS.find((item) => item.id === id);
    if (preset) {
      updateFeatures(preset.patch, {
        peekSceneId: preset.patch.companionMode !== 'none' ? getActiveCompanionScene().id : '',
      });
      showStudioNotice(`‘${card?.title || preset.label}’ 구성을 미리보기에 적용했어요`);
    }
    return;
  }

  const loadLiveBtn = event.target.closest('[data-v4-load-live]');
  if (loadLiveBtn) {
    importLiveInvitation({ silentIfEmpty: false });
    return;
  }

  const modeBtn = event.target.closest('[data-v4-mode]');
  if (modeBtn) {
    const nextMode = modeBtn.dataset.v4Mode;
    updateFeatures(
      { companionMode: nextMode },
      { peekSceneId: nextMode !== 'none' ? getActiveCompanionScene().id : '' },
    );
    return;
  }

  const presenceBtn = event.target.closest('[data-v4-presence]');
  if (presenceBtn) {
    updateFeatures(
      { companionPresence: presenceBtn.dataset.v4Presence },
      { peekSceneId: getActiveCompanionScene().id },
    );
    return;
  }

  const durationBtn = event.target.closest('[data-v4-duration]');
  if (durationBtn) {
    updateFeatures(
      { companionDurationMs: Number(durationBtn.dataset.v4Duration) },
      { peekSceneId: getActiveCompanionScene().id },
    );
    return;
  }

  const fontBtn = event.target.closest('[data-v4-font]');
  if (fontBtn) {
    updateFeatures(
      { companionFont: fontBtn.dataset.v4Font },
      { peekSceneId: getActiveCompanionScene().id },
    );
    return;
  }

  const sideBtn = event.target.closest('[data-v4-side]');
  if (sideBtn) {
    updateFeatures(
      { companionSide: sideBtn.dataset.v4Side },
      { peekSceneId: getActiveCompanionScene().id },
    );
    return;
  }

  const peekBtn = event.target.closest('[data-v4-peek-now]');
  if (peekBtn) {
    event.preventDefault();
    event.stopPropagation();
    postToPreview({
      type: 'studio-v4:peek-now',
      sceneId: peekBtn.dataset.v4PeekNow || getActiveCompanionScene().id,
    });
    return;
  }

  const spotBtn = event.target.closest('[data-v4-spot]');
  if (spotBtn) {
    postToPreview({
      type: 'studio-v4:spot',
      selector: spotBtn.dataset.v4Spot,
      label: `📍 ${spotBtn.dataset.v4SpotLabel || '여기가 바뀌어요'}`,
      scroll: true,
    });
    return;
  }

  const foldBtn = event.target.closest('[data-v4-fold-count]');
  if (foldBtn) {
    updateFeatures(
      { galleryFoldCount: Number(foldBtn.dataset.v4FoldCount) },
      { spotSelector: '#gallery', spotLabel: `사진 ${foldBtn.dataset.v4FoldCount}장 미리보기`, scrollSpot: true },
    );
    return;
  }

  const boolBtn = event.target.closest('[data-v4-bool]');
  if (boolBtn) {
    const field = boolBtn.dataset.v4Bool;
    updateFeatures(
      { [field]: !features[field] },
      { spotSelector: '#v4-rsvp, #accounts', spotLabel: '참석 의사 질문 변경', scrollSpot: true },
    );
    return;
  }

  const personaBtn = event.target.closest('[data-v4-persona]');
  if (personaBtn) {
    personaMode = personaBtn.dataset.v4Persona || 'standard';
    postToPreview({
      type: 'studio-v4:persona',
      mode: personaMode,
    });
    updateTabBadges();
    showStudioNotice(
      personaMode === 'parents'
        ? '👓 어르신 큰글씨 시선(?for=parents)으로 미리보기를 전환했어요'
        : '👓 일반 하객 시선으로 미리보기를 전환했어요',
    );
    return;
  }

  const toggleEl = event.target.closest('[data-v4-toggle]');
  if (toggleEl) {
    const key = toggleEl.dataset.v4Toggle;
    const spec = V4_ENHANCEMENT_SPECS.find((item) => item.key === key);
    if (!spec) return;
    const nextValue = !features[key];
    updateFeatures(
      { [key]: nextValue },
      {
        spotSelector: spec.spotSelector,
        spotLabel: `📍 ${spec.spotLabel || spec.title} ${nextValue ? '켜짐' : '꺼짐'}`,
        scrollSpot: true,
      },
    );
  }
}

function handleV4Input(event) {
  const bubbleInput = event.target.closest('[data-v4-bubble-scene]');
  if (bubbleInput) {
    const sceneId = bubbleInput.dataset.v4BubbleScene;
    features = normalizeV4Features({
      ...features,
      companionBubbles: {
        ...features.companionBubbles,
        [sceneId]: bubbleInput.value,
      },
    });
    syncPreviewFeatures();
    postToPreview({
      type: 'studio-v4:peek-now',
      sceneId,
    });
    const liveBubbleText = document.querySelector('#v4-hub .v4-char-live-bubble p');
    if (liveBubbleText && getActiveCompanionScene().id === sceneId) {
      liveBubbleText.textContent = `“${bubbleInput.value || getActiveCompanionScene().defaultBubble}”`;
    }
    schedulePersist();
    return;
  }

  const snapUrlInput = event.target.closest('[data-v4-snap-url]');
  if (snapUrlInput) {
    features = normalizeV4Features({
      ...features,
      guestSnapUrl: snapUrlInput.value,
    });
    syncPreviewFeatures();
    schedulePersist();
  }
}

function handleV3SelectionChange(forcedKey = '') {
  const inspector = document.getElementById('studio-settings');
  const key = forcedKey || inspector?.dataset?.key || currentSelectedKey || 'cover';
  const changedKey = key !== currentSelectedKey;
  currentSelectedKey = key;

  if (GLOBAL_KEYS_SET.has(key)) {
    lastGlobalKey = key;
    if (!switchingTabInternally && activeTab !== 'style') {
      setActiveTab('style', { syncV3Selection: false });
      return;
    }
  } else {
    const selectedRow = document.querySelector('#scene-list .scene-row.selected');
    const mappedSceneId = selectedRow?.dataset?.scene || KEY_TO_SCENE_ID[key] || '';
    if (mappedSceneId && !(switchingTabInternally && activeTab === 'media')) {
      lastSceneId = mappedSceneId;
    }

    if (!switchingTabInternally) {
      if (activeTab === 'media' && key === 'album') {
        // Stay in Media Studio tab when editing gallery photos
      } else if (activeTab !== 'scene') {
        setActiveTab('scene', { syncV3Selection: false });
        return;
      }
    }
  }

  dockInspectorToActiveTab();
  renderSceneFocusHeader();
  renderInlineSceneBox(key);
  decorateSceneRows();
  updateTopContextBar();
  spotSceneByKey(key, { scroll: false });

  if (changedKey && activeTab === 'scene') {
    const scroller = document.getElementById('v4-focus-scroll');
    if (scroller) scroller.scrollTop = 0;
  }
}

async function initV4StudioAddon() {
  mountWorkbenchV4();

  const stored = await v4Store.load();
  features = normalizeV4Features(stored?.v4 || {});

  renderStyleQuickCard();
  renderMediaV4Card();
  renderHubState();
  decorateSceneRows();
  renderSceneFocusHeader();
  renderInlineSceneBox(currentSelectedKey);
  updateTopContextBar();

  document.addEventListener('studio-v2:selection', () => {
    handleV3SelectionChange();
  });

  document.addEventListener('studio-v4:reselect', (event) => {
    const key = event.detail?.key || currentSelectedKey;
    handleV3SelectionChange(key);
    spotSceneByKey(key, { scroll: true });
  });

  document.addEventListener('studio-v2:change', () => {
    decorateSceneRows();
    renderSceneFocusHeader();
    updateTopContextBar();
    schedulePersist();
  });

  window.addEventListener('message', (event) => {
    if (event.origin !== window.location.origin) return;
    const type = event.data?.type;
    if (
      type === 'studio-v4:ready' ||
      type === 'invitation-studio:ready' ||
      type === 'invitation-studio:applied'
    ) {
      syncPreviewFeatures();
    }
  });

  const frame = document.getElementById('invitation-preview');
  frame?.addEventListener('load', () => {
    syncPreviewFeatures();
  });

  await contentReady;

  const snapshot = getSnapshot();
  const hasSeededBefore = (() => {
    try {
      return localStorage.getItem(LIVE_SEED_FLAG) === '1';
    } catch {
      return false;
    }
  })();

  if (!hasSeededBefore && (snapshot?.content?.photos?.length || 0) === 0) {
    await importLiveInvitation({ silentIfEmpty: true });
  }

  // Open the first visible scene immediately in the Right Focused Panel so it is never blank on load
  const scenes = getVisibleSceneRows();
  const initialScene = scenes.find((s) => s.id === 'top') || scenes[0];
  if (initialScene) {
    lastSceneId = initialScene.id;
    jumpToV3Target(initialScene.id);
  }

  syncPreviewFeatures();
  decorateSceneRows();
  renderSceneFocusHeader();
  updateTopContextBar();
}

initV4StudioAddon();

