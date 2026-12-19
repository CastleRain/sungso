// Studio V4 Guest Preview Runtime: visual spotlight, 3D couple companion, scroll FX, and UX enhancements.
import { normalizeV4Features, V4_DEFAULTS, V4_COMPANION_SCENES } from './v4-schema.mjs';
import { renderCompanionSvg, sceneToPoseKey, COMPANION_TMIS } from './v4-companions.mjs';

const ESCAPE_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ESCAPE_MAP[ch]);

export function mountV4Guest({ doc = globalThis.document, win = globalThis.window } = {}) {
  if (!doc || !win) return null;
  const paper = doc.querySelector('main.paper');
  if (!paper) return null;

  let features = normalizeV4Features(V4_DEFAULTS);
  let latestDraft = null;
  let activeSceneId = 'top';
  let companionMinimized = false;
  let tmiIndex = 0;
  let galleryExpanded = false;
  let spotTarget = null;
  let spotTimer = null;
  let spotRaf = 0;
  let scrollRaf = 0;
  let fitRaf = 0;
  let closingBursted = false;
  let internalDomWrite = false;
  let domObserver = null;

  const isMotionOff = () =>
    Boolean(
      doc.documentElement?.classList?.contains('motion-off') ||
        doc.body?.classList?.contains('motion-off')
    );
  const isLargeText = () =>
    Boolean(
      doc.documentElement?.classList?.contains('large-text') ||
        doc.body?.classList?.contains('large-text')
    );

  doc.body.dataset.v4Guest = 'ready';
  doc.body.dataset.v4CleanPaper = String(features.cleanPaper);
  doc.body.dataset.v4Font = features.companionFont;
  doc.body.dataset.v4CalendarBtn = String(Boolean(features.calendarSaveButton));
  function attachDomObserver() {
    if (!domObserver) return;
    const galleryGrid = doc.getElementById('gallery-grid');
    const accountHost = doc.getElementById('accounts');
    if (galleryGrid) domObserver.observe(galleryGrid, { childList: true });
    if (accountHost) domObserver.observe(accountHost, { childList: true, subtree: true });
  }

  function withPausedObserver(fn) {
    if (internalDomWrite) return;
    internalDomWrite = true;
    if (domObserver) domObserver.disconnect();
    try {
      fn();
    } finally {
      if (domObserver) {
        domObserver.takeRecords();
        attachDomObserver();
      }
      internalDomWrite = false;
    }
  }

  // 1. Visual Spotlight Ring ("📍 여기가 바뀌어요")
  const spotRing = doc.createElement('div');
  spotRing.className = 'v4-spotlight-ring';
  spotRing.setAttribute('aria-hidden', 'true');
  const spotBadge = doc.createElement('span');
  spotBadge.className = 'v4-spotlight-badge';
  spotRing.appendChild(spotBadge);
  doc.body.appendChild(spotRing);

  function updateSpotPosition() {
    if (!spotTarget || !doc.body.contains(spotTarget)) {
      spotRing.dataset.visible = 'false';
      return;
    }
    const rect = spotTarget.getBoundingClientRect();
    if (rect.width < 2 && rect.height < 2) {
      spotRing.dataset.visible = 'false';
      return;
    }
    const pad = 6;
    const top = Math.max(4, rect.top - pad);
    const left = Math.max(4, rect.left - pad);
    const width = Math.min((win.innerWidth || 375) - left - 4, rect.width + pad * 2);
    const height = Math.min((win.innerHeight || 760) - 8, Math.max(36, rect.height + pad * 2));
    spotRing.style.top = `${Math.round(top)}px`;
    spotRing.style.left = `${Math.round(left)}px`;
    spotRing.style.width = `${Math.round(width)}px`;
    spotRing.style.height = `${Math.round(height)}px`;
    spotRing.dataset.badgeInside = String(rect.top < 38);
    spotRing.dataset.visible = 'true';
  }

  function clearSpotlight() {
    spotTarget = null;
    spotRing.dataset.visible = 'false';
    if (spotTimer) {
      win.clearTimeout(spotTimer);
      spotTimer = null;
    }
  }

  function findFirstVisible(selectorList) {
    const selectors = String(selectorList || '')
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
    for (const sel of selectors) {
      try {
        const el = doc.querySelector(sel);
        if (el && el.dataset?.studioHidden !== 'true') return el;
      } catch {
        // Ignore invalid selector fallback
      }
    }
    return null;
  }

  function spotlight({ selector, label = '선택한 영역', scroll = true, durationMs = 2800 } = {}) {
    const target = findFirstVisible(selector);
    if (!target) {
      clearSpotlight();
      return false;
    }
    spotTarget = target;
    const cleanLabel = String(label || '선택한 영역')
      .replace(/^📍\s*/, '')
      .replace(/^여기가 바뀌어요\s*·?\s*/, '')
      .replace(/\s*·?\s*여기가 바뀌어요\s*$/, '')
      .trim();
    spotBadge.textContent = cleanLabel ? `📍 여기가 바뀌어요 · ${cleanLabel}` : '📍 여기가 바뀌어요';
    if (scroll && typeof target.scrollIntoView === 'function') {
      const rect = target.getBoundingClientRect();
      const vh = win.innerHeight || 760;
      if (rect.top < 48 || rect.top > vh * 0.68) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
    updateSpotPosition();
    if (spotTimer) win.clearTimeout(spotTimer);
    if (durationMs > 0) {
      spotTimer = win.setTimeout(() => {
        spotRing.dataset.visible = 'false';
        spotTarget = null;
      }, durationMs);
    }
    return true;
  }

  // 2. Burst Particle Layer (`microBurst`)
  let burstLayer = null;
  function triggerBurst(clientX, clientY) {
    if (!features.microBurst || isMotionOff()) return;
    if (!burstLayer) {
      burstLayer = doc.createElement('div');
      burstLayer.className = 'v4-burst-layer';
      burstLayer.setAttribute('aria-hidden', 'true');
      doc.body.appendChild(burstLayer);
    }
    const palette = ['#f497b6', '#7aa9d8', '#ffd280', '#9ad4b8', '#d6a4e8', '#f6b399'];
    for (let i = 0; i < 10; i += 1) {
      const dot = doc.createElement('span');
      dot.className = 'v4-burst-dot';
      const angle = (Math.PI * 2 * i) / 10;
      const dist = 24 + (i % 3) * 14;
      dot.style.left = `${Math.round(clientX)}px`;
      dot.style.top = `${Math.round(clientY)}px`;
      dot.style.background = palette[i % palette.length];
      dot.style.setProperty('--dx', `${Math.round(Math.cos(angle) * dist)}px`);
      dot.style.setProperty('--dy', `${Math.round(Math.sin(angle) * dist - 18)}px`);
      dot.style.setProperty('--rot', `${90 + i * 32}deg`);
      burstLayer.appendChild(dot);
      win.setTimeout(() => dot.remove(), 900);
    }
  }

  doc.addEventListener('click', event => {
    const target = event.target?.closest?.(
      '[data-copy-address], .account-copy, #copy-link, #guestbook-write, .v4-rsvp-submit, .v4-kakaopay-pill'
    );
    if (target && features.microBurst) {
      const rect = target.getBoundingClientRect();
      triggerBurst(rect.left + rect.width / 2, rect.top + rect.height / 2);
    }
  });

  // 3. Smooth Readable Override (`smoothReadable`)
  doc.addEventListener(
    'click',
    event => {
      if (!features.smoothReadable) return;
      const btn = event.target?.closest?.('[data-expanded="readability"] button');
      if (!btn) return;
      event.preventDefault();
      event.stopPropagation();
      const textBtn = doc.getElementById('text-size-toggle');
      const nextLarge = !isLargeText();
      if (textBtn) textBtn.click();
      else {
        doc.documentElement?.classList?.toggle('large-text', nextLarge);
        doc.body.classList.toggle('large-text', nextLarge);
      }
      btn.textContent = isLargeText()
        ? '기본 글씨 크기로 돌아가기'
        : '큰 글씨로 편하게 보기';
      scheduleFitSingleLine();
    },
    true
  );

  // 4. 3D-Style Couple Companion (`companionMode` + `companionPresence` peek-and-disappear)
  let companionDock = null;
  let companionBubbleText = null;
  let companionArtWrap = null;
  let currentPoseKey = '';
  let companionVisibility = 'visible';
  let companionHovering = false;
  let companionHideTimer = null;
  let companionSpeakTimer = null;
  let peekSettleTimer = null;
  let lastSpokenSceneId = '';

  function clearCompanionTimers() {
    if (companionHideTimer) {
      win.clearTimeout(companionHideTimer);
      companionHideTimer = null;
    }
    if (companionSpeakTimer) {
      win.clearTimeout(companionSpeakTimer);
      companionSpeakTimer = null;
    }
    if (peekSettleTimer) {
      win.clearTimeout(peekSettleTimer);
      peekSettleTimer = null;
    }
  }

  function setCompanionVisibility(next) {
    companionVisibility = next;
    if (companionDock) {
      companionDock.dataset.visibility = next;
    }
  }

  function scheduleCompanionHide(customDelayMs) {
    if (companionHideTimer) {
      win.clearTimeout(companionHideTimer);
      companionHideTimer = null;
    }
    if (!companionDock || features.companionMode === 'none') return;
    if (features.companionPresence === 'always') {
      setCompanionVisibility('visible');
      return;
    }
    const waitMs = Number.isFinite(customDelayMs) ? customDelayMs : (features.companionDurationMs || 3800);
    companionHideTimer = win.setTimeout(() => {
      companionHideTimer = null;
      if (!companionDock || companionHovering) return;
      if (features.companionPresence === 'peek-tab') {
        setCompanionVisibility('tucked');
      } else if (features.companionPresence === 'peek') {
        setCompanionVisibility('hidden');
      }
    }, waitMs);
  }

  function triggerSpeakingPulse() {
    if (!companionDock) return;
    companionDock.dataset.speaking = 'false';
    if (companionSpeakTimer) win.clearTimeout(companionSpeakTimer);
    win.requestAnimationFrame(() => {
      if (!companionDock) return;
      companionDock.dataset.speaking = 'true';
    });
    companionSpeakTimer = win.setTimeout(() => {
      companionSpeakTimer = null;
      if (companionDock) companionDock.dataset.speaking = 'false';
    }, 1750);
  }

  function dismissCompanionNow() {
    if (!companionDock) return;
    if (companionHideTimer) {
      win.clearTimeout(companionHideTimer);
      companionHideTimer = null;
    }
    if (features.companionPresence === 'peek') {
      setCompanionVisibility('hidden');
    } else if (features.companionPresence === 'peek-tab') {
      setCompanionVisibility('tucked');
    } else {
      companionMinimized = true;
      companionDock.dataset.minimized = 'true';
    }
  }

  function presentCompanion(sceneId, { forceRender = false, durationMs } = {}) {
    activeSceneId = sceneId || activeSceneId || 'top';
    lastSpokenSceneId = activeSceneId;
    if (!companionDock || features.companionMode === 'none') return;
    companionMinimized = false;
    companionDock.dataset.minimized = 'false';
    syncCompanionScene(activeSceneId, forceRender);
    setCompanionVisibility('visible');
    triggerSpeakingPulse();
    scheduleCompanionHide(durationMs);
  }

  function ensureCompanion(forcePeek = false) {
    if (features.companionMode === 'none') {
      clearCompanionTimers();
      if (companionDock) {
        companionDock.remove();
        companionDock = null;
        companionBubbleText = null;
        companionArtWrap = null;
        currentPoseKey = '';
      }
      return;
    }
    const isFirstMount = !companionDock;
    if (!companionDock) {
      companionDock = doc.createElement('aside');
      companionDock.className = 'v4-companion-dock';
      companionDock.setAttribute('aria-label', '성우와 소희 안내 캐릭터');

      const bubble = doc.createElement('div');
      bubble.className = 'v4-companion-bubble';
      companionBubbleText = doc.createElement('span');
      const closeBtn = doc.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'v4-companion-close';
      closeBtn.setAttribute('aria-label', '안내 캐릭터 닫기');
      closeBtn.textContent = '×';
      closeBtn.addEventListener('click', ev => {
        ev.stopPropagation();
        dismissCompanionNow();
      });
      bubble.append(companionBubbleText, closeBtn);

      const avatarBtn = doc.createElement('button');
      avatarBtn.type = 'button';
      avatarBtn.className = 'v4-companion-avatar-btn';
      avatarBtn.setAttribute('aria-label', '캐릭터 말풍선 보기 또는 작은 이야기 듣기');
      companionArtWrap = doc.createElement('div');
      const tag = doc.createElement('span');
      tag.className = 'v4-companion-pill-tag';
      tag.textContent = '성우 · 소희';
      avatarBtn.append(companionArtWrap, tag);

      avatarBtn.addEventListener('click', () => {
        if (companionMinimized || companionVisibility !== 'visible') {
          presentCompanion(activeSceneId, { forceRender: true });
          return;
        }
        if (features.companionTmi && companionBubbleText) {
          companionBubbleText.textContent = COMPANION_TMIS[tmiIndex % COMPANION_TMIS.length];
          tmiIndex += 1;
          triggerSpeakingPulse();
          scheduleCompanionHide();
        }
      });

      const summonBtn = doc.createElement('button');
      summonBtn.type = 'button';
      summonBtn.className = 'v4-companion-summon';
      summonBtn.setAttribute('aria-label', '성우와 소희 가이드 다시 부르기');
      summonBtn.innerHTML =
        '<span class="v4-summon-badge" aria-hidden="true">' +
        '<svg viewBox="0 0 24 24" fill="none">' +
        '<circle cx="9" cy="9" r="3.1" fill="#3a5a78"/>' +
        '<path d="M4.6 18.4c0-2.4 1.9-4.1 4.4-4.1s4.4 1.7 4.4 4.1" stroke="#3a5a78" stroke-width="1.6" stroke-linecap="round"/>' +
        '<circle cx="15.5" cy="9.5" r="2.9" fill="#c56b86"/>' +
        '<path d="M11.7 18.4c.3-2.1 1.9-3.6 4-3.6 2.1 0 3.7 1.5 4 3.6" stroke="#c56b86" stroke-width="1.6" stroke-linecap="round"/>' +
        '</svg>' +
        '</span>' +
        '<span class="v4-summon-label">성우·소희</span>' +
        '<span class="v4-summon-dot" aria-hidden="true"></span>';
      summonBtn.addEventListener('click', () => {
        presentCompanion(activeSceneId, { forceRender: false });
      });

      companionDock.addEventListener('pointerenter', () => {
        companionHovering = true;
        if (companionHideTimer) {
          win.clearTimeout(companionHideTimer);
          companionHideTimer = null;
        }
      });
      companionDock.addEventListener('pointerleave', () => {
        companionHovering = false;
        if (companionVisibility === 'visible' && features.companionPresence !== 'always') {
          scheduleCompanionHide(1800);
        }
      });

      companionDock.append(bubble, avatarBtn, summonBtn);
      doc.body.appendChild(companionDock);
    }
    companionDock.dataset.side = features.companionSide;
    companionDock.dataset.presence = features.companionPresence;
    companionDock.dataset.font = features.companionFont;
    companionDock.dataset.minimized = String(companionMinimized);
    syncCompanionClearance();

    if (features.companionPresence === 'always') {
      if (companionHideTimer) {
        win.clearTimeout(companionHideTimer);
        companionHideTimer = null;
      }
      setCompanionVisibility('visible');
      syncCompanionScene(activeSceneId, true);
    } else if (isFirstMount || forcePeek) {
      presentCompanion(activeSceneId, { forceRender: true });
    } else {
      syncCompanionScene(activeSceneId, true);
    }
  }

  function syncCompanionScene(sceneId, force = false) {
    activeSceneId = sceneId || 'top';
    if (!companionDock || features.companionMode === 'none') return;
    const poseKey = sceneToPoseKey(activeSceneId);
    const renderKey = `${features.companionMode}:${poseKey}`;
    if (force || renderKey !== currentPoseKey) {
      currentPoseKey = renderKey;
      companionArtWrap.innerHTML = renderCompanionSvg(poseKey, features.companionMode, 'v4c-live');
    }
    if (companionBubbleText) {
      const line =
        features.companionBubbles?.[activeSceneId] ||
        V4_COMPANION_SCENES.find(s => s.id === activeSceneId)?.defaultBubble ||
        V4_COMPANION_SCENES[0].defaultBubble;
      companionBubbleText.textContent = line;
    }
  }

  function syncCompanionClearance() {
    if (!companionDock) return;
    const dock = doc.querySelector('.experience-dock');
    const vh = win.innerHeight || 760;
    if (
      dock &&
      !dock.classList?.contains('is-cover') &&
      !dock.classList?.contains('reading-down')
    ) {
      const rect = dock.getBoundingClientRect();
      if (rect.height > 0 && rect.top > vh * 0.45 && rect.top <= vh + 4) {
        const clearance = Math.max(74, Math.min(132, Math.round(vh - rect.top + 12)));
        companionDock.style.setProperty('--v4-dock-clearance', `${clearance}px`);
        return;
      }
    }
    companionDock.style.setProperty('--v4-dock-clearance', '76px');
  }

  // Track sections via scroll position with gentle settle debounce for peek mode
  function detectCurrentScene() {
    const vh = win.innerHeight || 760;
    const probeY = vh * 0.44;
    const candidates = [
      ['top', doc.querySelector('section.hero')],
      ['invitation', doc.getElementById('invitation')],
      ['wedding-day', doc.getElementById('wedding-day')],
      ['location', doc.getElementById('location')],
      ['our-story', doc.getElementById('our-story')],
      ['gallery', doc.getElementById('gallery')],
      ['rsvp', doc.getElementById('v4-rsvp')],
      ['accounts', doc.getElementById('accounts')],
      ['guestbook', doc.getElementById('guestbook')],
      ['closing', doc.querySelector('footer.closing-section')],
    ];
    let matched = 'top';
    for (const [id, el] of candidates) {
      if (!el || el.dataset?.studioHidden === 'true') continue;
      const rect = el.getBoundingClientRect();
      if (rect.height > 0 && rect.top <= probeY) {
        matched = id;
      }
    }
    if (matched !== activeSceneId) {
      activeSceneId = matched;
      if (features.companionPresence === 'always') {
        syncCompanionScene(matched);
        triggerSpeakingPulse();
      } else if (features.companionMode !== 'none') {
        if (peekSettleTimer) win.clearTimeout(peekSettleTimer);
        peekSettleTimer = win.setTimeout(() => {
          peekSettleTimer = null;
          if (activeSceneId !== lastSpokenSceneId) {
            presentCompanion(activeSceneId);
          }
        }, 170);
      }
      if (matched === 'closing' && features.microBurst && !closingBursted) {
        closingBursted = true;
        triggerBurst((win.innerWidth || 375) * 0.5, (win.innerHeight || 760) * 0.72);
      }
    }
    if (companionDock) {
      const openDialog = [...doc.querySelectorAll('dialog')].some(d => Boolean(d.open));
      companionDock.dataset.dialogOpen = String(openDialog);
      syncCompanionClearance();
    }
  }

  // 5. Calendar Hand-Drawn Ring & D-Day Count-Up (`calendarDraw`)
  let calendarRing = null;
  let calendarObserved = false;
  function applyCalendarDraw(replay = false) {
    const cell = doc.querySelector('.calendar td.wedding-day');
    if (!features.calendarDraw) {
      if (calendarRing) {
        calendarRing.remove();
        calendarRing = null;
      }
      return;
    }
    if (!cell) return;
    if (!calendarRing || !cell.contains(calendarRing)) {
      calendarRing = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
      calendarRing.setAttribute('viewBox', '0 0 48 48');
      calendarRing.setAttribute('class', 'v4-calendar-ring');
      calendarRing.setAttribute('aria-hidden', 'true');
      const path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute(
        'd',
        'M24 5 C36 4.5, 44 12, 43.5 24 C43 36.5, 34.5 43.5, 23 43 C11.5 42.5, 4.5 35, 5.5 23 C6.2 12.5, 14.5 6, 26.5 6.8'
      );
      calendarRing.appendChild(path);
      cell.appendChild(calendarRing);
    }
    const triggerDraw = () => {
      if (!calendarRing) return;
      calendarRing.dataset.drawn = 'false';
      const daysNode = doc.querySelector('[data-count="days"]');
      if (daysNode && !isMotionOff()) {
        const targetVal = Number.parseInt(daysNode.dataset.v4TargetDays || daysNode.textContent, 10);
        if (Number.isFinite(targetVal) && targetVal > 0) {
          daysNode.dataset.v4TargetDays = String(targetVal);
          const start = Math.max(0, targetVal - 24);
          let step = 0;
          const tick = () => {
            step += 1;
            const cur = Math.round(start + ((targetVal - start) * step) / 14);
            daysNode.textContent = String(step >= 14 ? targetVal : cur);
            if (step < 14) win.setTimeout(tick, 32);
          };
          tick();
        }
      }
      win.requestAnimationFrame(() => {
        if (calendarRing) calendarRing.dataset.drawn = 'true';
      });
    };

    if (replay) {
      triggerDraw();
      return;
    }
    if (!calendarObserved && typeof win.IntersectionObserver === 'function') {
      calendarObserved = true;
      const io = new win.IntersectionObserver(
        entries => {
          for (const entry of entries) {
            if (entry.isIntersecting && features.calendarDraw) triggerDraw();
          }
        },
        { threshold: 0.35 }
      );
      const sec = doc.getElementById('wedding-day');
      if (sec) io.observe(sec);
    } else {
      calendarRing.dataset.drawn = 'true';
    }
  }

  // 6. Scroll Story Ribbon (`scrollRibbon`) & Hero Parallax (`heroParallax`)
  let ribbonSvg = null;
  let ribbonProgress = null;
  let ribbonNib = null;

  function ensureScrollRibbon() {
    if (!features.scrollRibbon) {
      if (ribbonSvg) {
        ribbonSvg.remove();
        ribbonSvg = null;
        ribbonProgress = null;
        ribbonNib = null;
      }
      return;
    }
    if (!ribbonSvg) {
      ribbonSvg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
      ribbonSvg.setAttribute('viewBox', '0 0 400 4');
      ribbonSvg.setAttribute('preserveAspectRatio', 'none');
      ribbonSvg.setAttribute('class', 'v4-scroll-ribbon');
      ribbonSvg.setAttribute('aria-hidden', 'true');

      const d = 'M0 2 L400 2';
      const track = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
      track.setAttribute('d', d);
      track.setAttribute('class', 'v4-scroll-ribbon-track');

      ribbonProgress = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
      ribbonProgress.setAttribute('d', d);
      ribbonProgress.setAttribute('class', 'v4-scroll-ribbon-progress');
      ribbonProgress.setAttribute('pathLength', '1');
      ribbonProgress.style.strokeDasharray = '1';
      ribbonProgress.style.strokeDashoffset = '1';

      ribbonNib = doc.createElementNS('http://www.w3.org/2000/svg', 'circle');
      ribbonNib.setAttribute('cx', '0');
      ribbonNib.setAttribute('cy', '2');
      ribbonNib.setAttribute('r', '2');
      ribbonNib.setAttribute('class', 'v4-scroll-ribbon-nib');

      ribbonSvg.append(track, ribbonProgress, ribbonNib);
      doc.body.appendChild(ribbonSvg);
    }
    updateScrollEffects();
  }

  function updateScrollEffects() {
    const scrollTop = win.scrollY || doc.documentElement?.scrollTop || 0;
    const maxScroll = Math.max(1, (doc.documentElement?.scrollHeight || 1000) - (win.innerHeight || 760));
    const progress = Math.min(1, Math.max(0, scrollTop / maxScroll));

    if (features.scrollRibbon && ribbonProgress && ribbonNib) {
      ribbonProgress.style.strokeDashoffset = String((1 - progress).toFixed(4));
      const x = progress * 400;
      ribbonNib.setAttribute('cx', x.toFixed(1));
    }

    const heroImg = doc.querySelector('.hero-photo img');
    if (heroImg) {
      if (features.heroParallax && !isMotionOff() && scrollTop < 900) {
        const shift = Math.round(scrollTop * 0.16);
        heroImg.style.transform = `translate3d(0, ${shift}px, 0) scale(1.05)`;
        heroImg.style.willChange = 'transform';
      } else if (heroImg.style.willChange === 'transform') {
        heroImg.style.transform = '';
        heroImg.style.willChange = '';
      }
    }
  }

  // 7. Scannable Practical Transport / Parking / Dining Cards (`practicalCards`)
  let practicalHost = null;
  function syncPracticalCards() {
    const journey = doc.querySelector('#location .journey');
    const expandedPractical = doc.querySelector('#location [data-expanded="practical"]');
    if (!features.practicalCards) {
      if (practicalHost) {
        practicalHost.remove();
        practicalHost = null;
      }
      if (journey) journey.hidden = false;
      if (expandedPractical && expandedPractical.children.length > 0) expandedPractical.hidden = false;
      return;
    }
    const locInner = doc.querySelector('#location .section-inner');
    if (!locInner) return;

    const text = latestDraft?.text || {};
    const exp = latestDraft?.experience?.values || {};
    const subwayText =
      text.subway ||
      doc.querySelector('#location .journey li:first-child p')?.textContent?.trim() ||
      '부산 지하철 1·3호선 연산역 7번 출구 인근';
    const carText =
      exp.parking ||
      text.parkingNote ||
      doc.querySelector('#location .journey li:nth-child(2) p')?.textContent?.trim() ||
      '연제구 중앙대로 1125 시티타워 · 웨딩홀 주차 안내 확인';
    const busText = exp.bus || exp.ktx || '부산역에서 지하철 1호선 탑승 후 연산역 하차 (7번 출구 인근)';
    const diningText = exp.dining || '시티타워 15층 벨리스홀 · 예식장 연회 안내를 확인해 주세요.';

    const items = [
      { icon: '🚇', title: '지하철 이용 시', body: subwayText },
      { icon: '🚗', title: '자가용 · 주차 안내', body: carText },
      { icon: '🚌', title: '기차 · 대중교통', body: busText },
      { icon: '🍽️', title: '식사 · 연회 안내', body: diningText },
    ];

    if (!practicalHost) {
      practicalHost = doc.createElement('div');
      practicalHost.className = 'v4-practical-grid';
      const anchor = expandedPractical || journey;
      if (anchor?.parentNode) anchor.parentNode.insertBefore(practicalHost, anchor);
      else locInner.appendChild(practicalHost);
    }
    if (journey) journey.hidden = true;
    if (expandedPractical) expandedPractical.hidden = true;

    practicalHost.innerHTML = items
      .map(
        item => `<div class="v4-practical-card">
          <span class="v4-practical-icon" aria-hidden="true">${item.icon}</span>
          <div class="v4-practical-body">
            <strong>${esc(item.title)}</strong>
            <p>${esc(item.body)}</p>
          </div>
        </div>`
      )
      .join('');
  }

  // 8. Groom / Bride Quick Contact Cards (`contactCards`)
  let contactHost = null;
  function syncContactCards() {
    if (!features.contactCards) {
      if (contactHost) {
        contactHost.remove();
        contactHost = null;
      }
      return;
    }
    const invInner = doc.querySelector('#invitation .section-inner');
    if (!invInner) return;
    if (!contactHost) {
      contactHost = doc.createElement('div');
      contactHost.className = 'v4-contact-cards';
      const familyBlock = invInner.querySelector('.family-grid, .family');
      if (familyBlock?.nextSibling) invInner.insertBefore(contactHost, familyBlock.nextSibling);
      else invInner.appendChild(contactHost);
    }
    const rawContacts = latestDraft?.experience?.lists?.contacts;
    const hasCustom = Array.isArray(rawContacts) && rawContacts.some(c => c?.name || c?.phone);
    const list = hasCustom
      ? rawContacts
      : [
          { side: '신랑측', role: '신랑', name: '성우', phone: '010-0000-0000' },
          { side: '신랑측', role: '혼주', name: latestDraft?.text?.groomFather || '아버님', phone: '010-0000-0000' },
          { side: '신부측', role: '신부', name: '소희', phone: '010-0000-0000' },
          { side: '신부측', role: '혼주', name: latestDraft?.text?.brideFather || '아버님', phone: '010-0000-0000' },
        ];
    const groomList = list.filter(c => !String(c.side || '').includes('신부'));
    const brideList = list.filter(c => String(c.side || '').includes('신부'));

    const renderCol = (heading, rows) => `<div class="v4-contact-col">
      <p class="v4-contact-col-head">${esc(heading)}${hasCustom ? '' : ' · 예시'}</p>
      ${rows
        .map(row => {
          const digits = String(row.phone || '').replace(/\D/g, '') || '01000000000';
          return `<div class="v4-contact-person">
            <span class="v4-contact-person-label">
              <small>${esc(row.role || heading)}</small>
              <strong>${esc(row.name || '')}</strong>
            </span>
            <span class="v4-contact-actions">
              <a class="v4-contact-btn" href="tel:${esc(digits)}" aria-label="${esc(row.name)} 전화하기">📞</a>
              <a class="v4-contact-btn" href="sms:${esc(digits)}" aria-label="${esc(row.name)} 문자하기">💬</a>
            </span>
          </div>`;
        })
        .join('')}
    </div>`;

    contactHost.innerHTML = renderCol('신랑측 연락하기', groomList) + renderCol('신부측 연락하기', brideList);
  }

  // 9. Non-blocking Inline RSVP Section (`rsvpSection`)
  let rsvpSec = null;
  let rsvpState = { side: '신랑측', attend: '참석', count: 1, meal: '식사 예정', bus: '개별 이동', name: '', submitted: false };

  function syncRsvpSection() {
    if (!features.rsvpSection) {
      if (rsvpSec) {
        rsvpSec.remove();
        rsvpSec = null;
      }
      return;
    }
    if (!rsvpSec) {
      rsvpSec = doc.createElement('section');
      rsvpSec.id = 'v4-rsvp';
      rsvpSec.className = 'section v4-rsvp-section';
      const accountsSec = doc.getElementById('accounts');
      if (accountsSec?.parentNode) accountsSec.parentNode.insertBefore(rsvpSec, accountsSec);
      else paper.appendChild(rsvpSec);
    }

    const chip = (field, val, label) =>
      `<button type="button" class="v4-rsvp-chip" data-rsvp-field="${field}" data-rsvp-val="${esc(val)}" aria-pressed="${
        rsvpState[field] === val
      }">${esc(label)}</button>`;

    rsvpSec.innerHTML = `<div class="section-inner">
      <p class="eyebrow">R.S.V.P</p>
      <h2 class="section-title">참석 의사 전달하기</h2>
      <p class="section-lead">축하해 주시는 모든 분들을 더욱 정성껏 모실 수 있도록 참석 여부를 알려주세요.</p>
      <div class="v4-rsvp-card" role="group" aria-label="참석 의사 입력">
        <div class="v4-rsvp-row">
          <span class="v4-rsvp-label">어느 분의 하객이신가요?</span>
          <div class="v4-rsvp-Segment">
            ${chip('side', '신랑측', '신랑 성우측')}
            ${chip('side', '신부측', '신부 소희측')}
          </div>
        </div>
        <div class="v4-rsvp-row">
          <span class="v4-rsvp-label">참석 여부</span>
          <div class="v4-rsvp-Segment">
            ${chip('attend', '참석', '참석할게요')}
            ${chip('attend', '미정', '조율 중이에요')}
            ${chip('attend', '불참', '마음으로 축하')}
          </div>
        </div>
        <div class="v4-rsvp-row">
          <span class="v4-rsvp-label">성함 및 동반 인원 (본인 포함)</span>
          <div style="display:flex;gap:8px;align-items:center;">
            <input type="text" class="v4-rsvp-input" data-rsvp-name placeholder="성함을 입력해 주세요" value="${esc(rsvpState.name)}" maxlength="30">
            <div class="v4-rsvp-stepper">
              <button type="button" data-rsvp-step="-1" aria-label="인원 감소">−</button>
              <strong>${rsvpState.count}명</strong>
              <button type="button" data-rsvp-step="1" aria-label="인원 증가">+</button>
            </div>
          </div>
        </div>
        ${
          features.rsvpMealOption
            ? `<div class="v4-rsvp-row">
                <span class="v4-rsvp-label">식사 여부</span>
                <div class="v4-rsvp-Segment">
                  ${chip('meal', '식사 예정', '식사 예정')}
                  ${chip('meal', '식사 안 함', '식사 안 함')}
                  ${chip('meal', '미정', '당일 결정')}
                </div>
              </div>`
            : ''
        }
        ${
          features.rsvpBusOption
            ? `<div class="v4-rsvp-row">
                <span class="v4-rsvp-label">전세버스 탑승 여부</span>
                <div class="v4-rsvp-Segment">
                  ${chip('bus', '개별 이동', '개별 이동')}
                  ${chip('bus', '전세버스 탑승', '전세버스 이용')}
                </div>
              </div>`
            : ''
        }
        <button type="button" class="v4-rsvp-submit">참석 의사 전달하기</button>
        ${
          rsvpState.submitted
            ? `<p class="v4-rsvp-done" role="status">✓ ${esc(rsvpState.name || '하객')}님 (${esc(rsvpState.side)} · ${esc(
                rsvpState.attend
              )} · ${rsvpState.count}명) 미리보기 전달이 확인되었습니다.</p>`
            : ''
        }
      </div>
    </div>`;

    rsvpSec.querySelectorAll('[data-rsvp-field]').forEach(btn => {
      btn.addEventListener('click', () => {
        rsvpState[btn.dataset.rsvpField] = btn.dataset.rsvpVal;
        rsvpState.submitted = false;
        syncRsvpSection();
      });
    });
    rsvpSec.querySelectorAll('[data-rsvp-step]').forEach(btn => {
      btn.addEventListener('click', () => {
        const delta = Number(btn.dataset.rsvpStep) || 0;
        rsvpState.count = Math.min(8, Math.max(1, rsvpState.count + delta));
        rsvpState.submitted = false;
        syncRsvpSection();
      });
    });
    const nameInput = rsvpSec.querySelector('[data-rsvp-name]');
    if (nameInput) {
      nameInput.addEventListener('input', () => {
        rsvpState.name = nameInput.value;
      });
    }
    const submitBtn = rsvpSec.querySelector('.v4-rsvp-submit');
    if (submitBtn) {
      submitBtn.addEventListener('click', () => {
        rsvpState.submitted = true;
        syncRsvpSection();
      });
    }
  }

  // 10. Gallery "더 보기 (+N장)" Fold (`galleryFold`) & Guest Snap (`guestSnap`)
  let galleryMoreWrap = null;
  let guestSnapCard = null;

  function syncGalleryEnhancements() {
    const gallerySec = doc.getElementById('gallery');
    const grid = doc.getElementById('gallery-grid');
    if (!gallerySec || !grid) return;
    const inner = gallerySec.querySelector('.section-inner') || gallerySec;
    const items = [...grid.querySelectorAll('.gallery-photo')];
    const gridVisible =
      !grid.hidden &&
      (!win.getComputedStyle || win.getComputedStyle(grid).display !== 'none');

    withPausedObserver(() => {
      if (!features.galleryFold || !gridVisible) {
        items.forEach(item => item.classList.remove('v4-gallery-fold-hidden'));
        if (galleryMoreWrap) {
          galleryMoreWrap.remove();
          galleryMoreWrap = null;
        }
      } else {
        const limit = items.length > features.galleryFoldCount
          ? features.galleryFoldCount
          : Math.max(4, items.length - 2);
        const hiddenCount = Math.max(0, items.length - limit);
        items.forEach((item, idx) => {
          item.classList.toggle('v4-gallery-fold-hidden', !galleryExpanded && hiddenCount > 0 && idx >= limit);
        });
        if (hiddenCount > 0) {
          if (!galleryMoreWrap) {
            galleryMoreWrap = doc.createElement('div');
            galleryMoreWrap.className = 'v4-gallery-more-wrap';
            const moreBtn = doc.createElement('button');
            moreBtn.type = 'button';
            moreBtn.className = 'v4-gallery-more-btn';
            moreBtn.onclick = () => {
              galleryExpanded = !galleryExpanded;
              syncGalleryEnhancements();
            };
            galleryMoreWrap.appendChild(moreBtn);
            grid.insertAdjacentElement('afterend', galleryMoreWrap);
          }
          const btn = galleryMoreWrap.querySelector('button') || galleryMoreWrap.children?.[0];
          if (btn) {
            btn.textContent = galleryExpanded ? '사진 접기 ▲' : `사진 더 보기 (+${hiddenCount}장) ▼`;
          }
        } else if (galleryMoreWrap) {
          galleryMoreWrap.remove();
          galleryMoreWrap = null;
        }
      }

      if (!features.guestSnap) {
        if (guestSnapCard) {
          guestSnapCard.remove();
          guestSnapCard = null;
        }
      } else {
        if (!guestSnapCard) {
          guestSnapCard = doc.createElement('div');
          guestSnapCard.className = 'v4-guest-snap';
          inner.appendChild(guestSnapCard);
        }
        const href = features.guestSnapUrl || '#gallery';
        const externalAttrs = features.guestSnapUrl ? ' target="_blank" rel="noopener noreferrer"' : '';
        guestSnapCard.innerHTML = `
          <span class="v4-guest-snap-kicker">GUEST SNAP</span>
          <h3>📸 ${esc(features.guestSnapTitle)}</h3>
          <p>${esc(features.guestSnapDesc)}</p>
          <a class="v4-guest-snap-link" href="${esc(href)}"${externalAttrs}>
            우리가 찍은 사진 올리기 ${features.guestSnapUrl ? '↗' : '(미리보기)'}
          </a>`;
      }
    });
  }

  // 11. Left/Right Account Selector (`#accounts`), 2-Tier Remittance Cards & KakaoPay Fix (`foldedPayFix`)
  function refreshAccountSideButtons() {
    const disclosures = doc.getElementById('account-disclosures');
    if (!disclosures) return;
    const sideGrid = disclosures.querySelector('.v4-account-side-grid');
    if (!sideGrid) return;
    const detailsList = [...disclosures.querySelectorAll('details')];
    const btns = [...sideGrid.querySelectorAll('.v4-account-side-btn')];
    btns.forEach(btn => {
      const side = btn.dataset?.side;
      const detail = detailsList.find(d => d.dataset?.accountDisclosure === side);
      if (!detail) return;
      const isHidden = Boolean(detail.hidden);
      const isOpen = !isHidden && Boolean(detail.open);
      const rowCount = detail.querySelectorAll('.account-row').length;
      btn.disabled = isHidden;
      btn.dataset.open = String(isOpen);
      btn.setAttribute('aria-expanded', String(isOpen));
      const countNode = btn.querySelector('.v4-account-side-count');
      if (countNode) {
        countNode.textContent = isHidden ? '미등록' : rowCount > 0 ? `${rowCount}곳` : '안내';
      }
    });
  }

  function syncAccountsUi() {
    const host = doc.getElementById('accounts');
    if (!host) return;
    withPausedObserver(() => {
      const disclosures = doc.getElementById('account-disclosures');
      if (disclosures) {
        const detailsList = [...disclosures.querySelectorAll('details')];
        const groomDetail =
          detailsList.find(d => d.dataset?.accountDisclosure === 'groom') || detailsList[0] || null;
        const brideDetail =
          detailsList.find(d => d.dataset?.accountDisclosure === 'bride') || detailsList[1] || null;

        if (groomDetail && brideDetail) {
          let sideGrid = disclosures.querySelector('.v4-account-side-grid');
          if (!sideGrid) {
            sideGrid = doc.createElement('div');
            sideGrid.className = 'v4-account-side-grid';
            sideGrid.setAttribute('role', 'group');
            sideGrid.setAttribute('aria-label', '신랑 신부 계좌 선택');

            const makeSideBtn = (side, kickerText, labelText, targetDetail, otherDetail) => {
              const btn = doc.createElement('button');
              btn.type = 'button';
              btn.className = 'v4-account-side-btn';
              btn.dataset.side = side;
              btn.dataset.open = 'false';
              btn.setAttribute('aria-expanded', 'false');

              const kicker = doc.createElement('span');
              kicker.className = 'v4-account-side-kicker';
              const kickerLabel = doc.createElement('span');
              kickerLabel.textContent = kickerText;
              const chevron = doc.createElement('span');
              chevron.className = 'v4-account-side-chevron';
              chevron.setAttribute('aria-hidden', 'true');
              chevron.textContent = '▾';
              kicker.append(kickerLabel, chevron);

              const bottomRow = doc.createElement('span');
              bottomRow.className = 'v4-account-side-row';
              const mainLabel = doc.createElement('span');
              mainLabel.className = 'v4-account-side-label';
              mainLabel.textContent = labelText;
              const countSpan = doc.createElement('span');
              countSpan.className = 'v4-account-side-count';
              bottomRow.append(mainLabel, countSpan);

              btn.append(kicker, bottomRow);
              btn.addEventListener('click', () => {
                if (targetDetail.hidden) return;
                const nextOpen = !targetDetail.open;
                if (nextOpen && otherDetail.open) otherDetail.open = false;
                targetDetail.open = nextOpen;
                refreshAccountSideButtons();
                scheduleFitSingleLine();
              });
              return btn;
            };

            const groomBtn = makeSideBtn('groom', 'GROOM', '신랑 측 계좌', groomDetail, brideDetail);
            const brideBtn = makeSideBtn('bride', 'BRIDE', '신부 측 계좌', brideDetail, groomDetail);
            sideGrid.append(groomBtn, brideBtn);
            const firstChild = disclosures.firstChild || disclosures.children?.[0] || null;
            if (firstChild) disclosures.insertBefore(sideGrid, firstChild);
            else disclosures.appendChild(sideGrid);
          }

          const bindDetailToggle = (targetDetail, otherDetail) => {
            if (targetDetail.dataset.v4BoundToggle === 'true') return;
            targetDetail.dataset.v4BoundToggle = 'true';
            targetDetail.addEventListener('toggle', () => {
              if (targetDetail.open && otherDetail.open) {
                otherDetail.open = false;
              }
              refreshAccountSideButtons();
              scheduleFitSingleLine();
            });
          };
          bindDetailToggle(groomDetail, brideDetail);
          bindDetailToggle(brideDetail, groomDetail);
          if (groomDetail.open && brideDetail.open) {
            brideDetail.open = false;
          }
          doc.body.dataset.v4AccountsReady = 'true';
        }

        // Upgrade folded `.account-row` into 2-tier layout (preserving original `.account-copy` & feedback)
        const foldedRows = disclosures.querySelectorAll('.account-row');
        foldedRows.forEach(row => {
          if (row.dataset?.v4Upgraded === 'folded') return;
          const transfer = row.querySelector('.account-transfer');
          const owner = row.querySelector('.account-owner');
          const numberBox = row.querySelector('.account-number');
          const copyBtn = row.querySelector('.account-copy');
          if (!transfer || !owner || !numberBox || !copyBtn) return;

          const roleText = (owner.textContent || '').trim() || '계좌';
          const bankEl = numberBox.querySelector('.account-bank');
          const digitsEl = numberBox.querySelector('.account-digits');
          const rawBank = (bankEl?.textContent || '').trim();
          const parts = rawBank.split('·').map(s => s.trim()).filter(Boolean);
          const bankName = parts[0] || rawBank;
          const holderName = parts.slice(1).join(' · ');

          owner.innerHTML = '';
          const roleBadge = doc.createElement('span');
          roleBadge.className = 'v4-account-role';
          roleBadge.textContent = roleText;
          owner.appendChild(roleBadge);
          if (holderName) {
            const holderStrong = doc.createElement('strong');
            holderStrong.className = 'v4-account-holder';
            holderStrong.textContent = holderName;
            owner.appendChild(holderStrong);
          }

          if (bankEl) {
            bankEl.textContent = bankName;
            if (digitsEl && digitsEl.parentNode === numberBox) {
              numberBox.insertBefore(bankEl, digitsEl);
            }
          }

          const head = doc.createElement('div');
          head.className = 'v4-account-head';
          const actions = doc.createElement('div');
          actions.className = 'v4-account-actions';
          actions.appendChild(copyBtn);
          head.append(owner, actions);

          transfer.classList.add('v4-account-bankbox');
          transfer.addEventListener('click', ev => {
            if (ev.target?.closest?.('button, a')) return;
            if (!copyBtn.disabled) copyBtn.click?.();
          });

          row.insertBefore(head, transfer);
          row.dataset.v4Upgraded = 'folded';
        });

        refreshAccountSideButtons();
      }

      // Upgrade card-mode `#account-panel .account-row` while preserving `small`/`span`, `id`, and `hidden`
      const panel = doc.getElementById('account-panel');
      if (panel) {
        const cardRows = panel.querySelectorAll('.account-row');
        cardRows.forEach(row => {
          if (row.dataset?.v4Upgraded === 'card') return;
          const owner = row.querySelector('.account-owner');
          const numberEl = row.querySelector('.account-number');
          const copyBtn = row.querySelector('.account-copy');
          if (!owner || !numberEl || !copyBtn) return;

          const nativePay = [...row.querySelectorAll('a')].find(a =>
            String(a.href || '').includes('kakaopay')
          );
          if (nativePay) {
            nativePay.classList.add('v4-native-pay-pill');
            nativePay.setAttribute('aria-label', nativePay.textContent || '카카오페이 송금');
            nativePay.innerHTML =
              '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.1c-3.6 0-6.5 2.25-6.5 5.05 0 1.8 1.22 3.38 3.06 4.28l-.58 2.27 2.55-1.58c.47.06.96.1 1.47.1 3.6 0 6.5-2.26 6.5-5.07S11.6 2.1 8 2.1Z" fill="#191919"/><text x="8" y="9.1" text-anchor="middle" font-size="6.4" font-weight="800" fill="#FEE500" font-family="sans-serif">₩</text></svg><span>송금</span>';
          }

          const head = doc.createElement('div');
          head.className = 'v4-account-head';
          const actions = doc.createElement('div');
          actions.className = 'v4-account-actions';
          if (nativePay) actions.appendChild(nativePay);
          actions.appendChild(copyBtn);
          head.append(owner, actions);

          numberEl.classList.add('v4-account-bankbox');
          numberEl.addEventListener('click', () => {
            if (!copyBtn.disabled) copyBtn.click?.();
          });

          row.insertBefore(head, numberEl);
          row.dataset.v4Upgraded = 'card';
        });
      }
    });
  }

  function syncFoldedPayFix() {
    const host = doc.getElementById('accounts');
    if (!host) return;
    syncAccountsUi();
    withPausedObserver(() => {
      if (!features.foldedPayFix) {
        host.querySelectorAll('.v4-kakaopay-pill').forEach(node => node.remove());
        return;
      }
      const rows = host.querySelectorAll('#account-disclosures .account-row, #account-panel .account-row');
      rows.forEach(row => {
        if (row.querySelector('.account-pay, .v4-kakaopay-pill, .v4-native-pay-pill')) return;
        const copyBtn = row.querySelector('.account-copy');
        if (!copyBtn) return;
        const badge = doc.createElement('button');
        badge.type = 'button';
        badge.className = 'v4-kakaopay-pill';
        badge.innerHTML =
          '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.1c-3.6 0-6.5 2.25-6.5 5.05 0 1.8 1.22 3.38 3.06 4.28l-.58 2.27 2.55-1.58c.47.06.96.1 1.47.1 3.6 0 6.5-2.26 6.5-5.07S11.6 2.1 8 2.1Z" fill="#191919"/><text x="8" y="9.1" text-anchor="middle" font-size="6.4" font-weight="800" fill="#FEE500" font-family="sans-serif">₩</text></svg><span>송금</span>';
        badge.title = '카카오페이 송금 링크 연동 시 바로 연결됩니다';
        badge.addEventListener('click', ev => {
          ev.stopPropagation?.();
          if (!row.dataset?.v4Upgraded) return;
          let note = row.querySelector('.v4-pay-feedback');
          if (!note) {
            note = doc.createElement('p');
            note.className = 'account-copy-feedback v4-pay-feedback';
            row.appendChild(note);
          }
          note.textContent = '카카오페이 송금 QR 링크를 등록하면 터치 한 번으로 바로 연결돼요.';
          note.hidden = false;
          win.setTimeout(() => {
            if (note) note.hidden = true;
          }, 3000);
        });
        const actions = row.querySelector('.v4-account-actions');
        if (actions && copyBtn.parentNode === actions) {
          actions.insertBefore(badge, copyBtn);
        } else {
          copyBtn.insertAdjacentElement('afterend', badge);
        }
      });
    });
  }

  // 11b. Boutique Stationery Guestbook Composer (`#guestbook-composer`)
  const WISH_PRESETS = [
    '결혼을 진심으로 축하해요 💐',
    '늘 오늘처럼 행복하세요 ✨',
    '꽃길만 가득하길 바랄게요 🌸',
    '기쁜 날 함께 축하합니다 🤍',
  ];

  function syncGuestbookComposer() {
    const form = doc.getElementById('guestbook-form');
    if (!form) return;
    const nameInput = doc.getElementById('guest-name');
    const msgInput = doc.getElementById('guest-message');
    if (nameInput && !nameInput.placeholder) {
      nameInput.placeholder = '성함 또는 애칭을 적어 주세요';
      nameInput.setAttribute?.('placeholder', '성함 또는 애칭을 적어 주세요');
    }
    if (msgInput && !msgInput.placeholder) {
      msgInput.placeholder = '두 사람의 새로운 시작에 따뜻한 한마디를 남겨 주세요.';
      msgInput.setAttribute?.('placeholder', '두 사람의 새로운 시작에 따뜻한 한마디를 남겨 주세요.');
    }
    if (!msgInput || form.querySelector('.v4-wish-chips-wrap')) return;

    let isComposing = false;
    msgInput.addEventListener('compositionstart', () => {
      isComposing = true;
    });
    msgInput.addEventListener('compositionend', () => {
      isComposing = false;
    });

    const wrap = doc.createElement('div');
    wrap.className = 'v4-wish-chips-wrap';
    const label = doc.createElement('span');
    label.className = 'v4-wish-chips-label';
    label.textContent = '눌러서 바로 채우는 축하 문구';
    const chipRow = doc.createElement('div');
    chipRow.className = 'v4-wish-chips';
    chipRow.setAttribute('role', 'group');
    chipRow.setAttribute('aria-label', '추천 축하 문구');

    WISH_PRESETS.forEach(phrase => {
      const chip = doc.createElement('button');
      chip.type = 'button';
      chip.className = 'v4-wish-chip';
      chip.textContent = phrase;
      chip.addEventListener('click', () => {
        if (isComposing) return;
        const submitBtn = form.querySelector('.letter-submit');
        if (submitBtn?.disabled) return;
        const maxLen = Number(msgInput.maxLength) > 0 ? Number(msgInput.maxLength) : 300;
        const cur = String(msgInput.value || '');
        const sep = cur.trim().length > 0 ? (cur.endsWith(' ') || cur.endsWith('\n') ? '' : ' ') : '';
        const nextCodepoints = Array.from(`${cur}${sep}${phrase}`).slice(0, maxLen);
        msgInput.value = nextCodepoints.join('');
        const countNode = doc.getElementById('message-count');
        if (countNode) countNode.textContent = String(nextCodepoints.length);
        if (typeof win.Event === 'function' && typeof msgInput.dispatchEvent === 'function') {
          msgInput.dispatchEvent(new win.Event('input', { bubbles: true }));
        }
        chip.classList.add('is-applied');
        win.setTimeout(() => chip.classList.remove('is-applied'), 420);
        msgInput.focus?.();
      });
      chipRow.appendChild(chip);
    });

    wrap.append(label, chipRow);
    const msgLabel = [...(form.children || [])].find(
      ch => ch.tagName === 'LABEL' && ch.querySelector?.('#guest-message')
    );
    if (msgLabel) form.insertBefore(wrap, msgLabel);
    else form.insertBefore(wrap, msgInput);
  }

  // 11c. Calendar Save Entry Toggle & Uniform Schedule Dialog (`#calendar-dialog`)
  function syncCalendarDialog() {
    doc.body.dataset.v4CalendarBtn = String(Boolean(features.calendarSaveButton));
    const dialog = doc.getElementById('calendar-dialog');
    if (!dialog || dialog.dataset?.v4Upgraded === 'true') return;

    const timeNode = doc.getElementById('calendar-ceremony-time');
    const placeNode = doc.getElementById('calendar-ceremony-place');
    const deviceLink = doc.getElementById('device-calendar');
    const googleLink = doc.getElementById('google-calendar');
    const copyCalBtn = doc.getElementById('copy-calendar-details');
    const kakaoLink = [...dialog.querySelectorAll('a')].find(
      a => a !== deviceLink && a !== googleLink
    );

    if (timeNode && placeNode) {
      const summaryCard = doc.createElement('div');
      summaryCard.className = 'v4-cal-summary-card';
      const kicker = doc.createElement('span');
      kicker.className = 'v4-cal-summary-kicker';
      kicker.textContent = 'WEDDING SCHEDULE';
      dialog.insertBefore(summaryCard, timeNode);
      summaryCard.append(kicker, timeNode, placeNode);
    }

    const actionItems = [
      {
        el: deviceLink,
        icon: '📱',
        title: '기기 기본 캘린더에 저장',
        sub: '아이폰 · 갤럭시 기본 달력 앱 (.ics)',
        arrow: '↓',
      },
      {
        el: googleLink,
        icon: '🗓️',
        title: 'Google 캘린더에 등록',
        sub: '구글 캘린더 일정 추가 화면으로 열기',
        arrow: '↗',
      },
      {
        el: kakaoLink,
        icon: '💛',
        title: '카카오 톡캘린더 열기',
        sub: '카카오톡 일정 화면에서 직접 등록하기',
        arrow: '↗',
      },
      {
        el: copyCalBtn,
        icon: '📋',
        title: '예식 일시 · 장소 텍스트 복사',
        sub: '메모장이나 대화창에 바로 붙여넣기',
        arrow: '복사',
      },
    ].filter(item => Boolean(item.el));

    if (actionItems.length > 0) {
      const listWrap = doc.createElement('div');
      listWrap.className = 'v4-cal-action-list';
      actionItems.forEach(({ el, icon, title, sub, arrow }) => {
        el.classList.remove('text-action');
        el.classList.add('v4-cal-row');
        el.innerHTML = '';
        const iconSpan = doc.createElement('span');
        iconSpan.className = 'v4-cal-icon';
        iconSpan.setAttribute('aria-hidden', 'true');
        iconSpan.textContent = icon;

        const copyWrap = doc.createElement('span');
        copyWrap.className = 'v4-cal-copy';
        const strong = doc.createElement('strong');
        strong.textContent = title;
        const small = doc.createElement('small');
        small.textContent = sub;
        copyWrap.append(strong, small);

        const arrowSpan = doc.createElement('span');
        arrowSpan.className = 'v4-cal-arrow';
        arrowSpan.setAttribute('aria-hidden', 'true');
        arrowSpan.textContent = arrow;

        el.append(iconSpan, copyWrap, arrowSpan);
        listWrap.appendChild(el);
      });
      dialog.appendChild(listWrap);
    }

    dialog.dataset.v4Upgraded = 'true';
  }

  // 11d. Dynamic Single-Line Anti-Wrap Fit (`scheduleFitSingleLine`)
  const SINGLE_LINE_SELECTORS =
    '.hero-names, .hero-date, .hero-venue, .dday, .date-month, .subway-headline, .account-digits, .v4-account-holder, .v4-account-side-label, .v4-cal-copy strong, .v4-cal-copy small';

  function runFitSingleLineNow() {
    const candidates = doc.querySelectorAll(SINGLE_LINE_SELECTORS);
    if (!candidates || candidates.length === 0) return;
    // Phase 1: reset prior V4 fit variables
    candidates.forEach(node => {
      if (node.dataset?.v4Fitted === 'true') {
        delete node.dataset.v4Fitted;
        node.removeAttribute?.('data-v4-fitted');
        node.style?.removeProperty?.('--v4-fit-fs');
        node.style?.removeProperty?.('--v4-fit-ls');
      }
    });
    if (isLargeText() || typeof win.getComputedStyle !== 'function') return;

    // Phase 2: batch read geometry without interleaved writes
    const pendingWrites = [];
    candidates.forEach(node => {
      const cw = Number(node.clientWidth) || 0;
      const sw = Number(node.scrollWidth) || 0;
      if (cw <= 24 || sw <= cw + 1) return;
      const baseFs = Number.parseFloat(win.getComputedStyle(node)?.fontSize || '0');
      if (!Number.isFinite(baseFs) || baseFs <= 11.5) return;
      const ratio = cw / (sw + 2);
      const nextFs = Math.max(11.5, Math.floor(baseFs * ratio * 10) / 10);
      if (nextFs < baseFs) {
        pendingWrites.push([node, nextFs]);
      }
    });

    // Phase 3: batch apply CSS variables
    pendingWrites.forEach(([node, nextFs]) => {
      node.style?.setProperty?.('--v4-fit-fs', `${nextFs}px`);
      node.style?.setProperty?.('--v4-fit-ls', '-0.025em');
      if (node.dataset) node.dataset.v4Fitted = 'true';
      node.setAttribute?.('data-v4-fitted', 'true');
    });
  }

  let fitQueued = false;
  function scheduleFitSingleLine() {
    if (fitQueued) return;
    fitQueued = true;
    fitRaf = win.requestAnimationFrame(() => {
      fitQueued = false;
      fitRaf = 0;
      runFitSingleLineNow();
    });
  }

  // 11e. Senior Editorial Polish: Unified D-Day Display & Clean 2-Line Wedding Date/Time
  let ddayDisplayNode = null;
  let ddayObserver = null;
  let lastDdayRaw = '';

  function renderDdayDisplay() {
    const source = doc.getElementById('dday-text');
    if (!source) return;
    const raw = String(source.textContent || '').trim();
    if (!ddayDisplayNode || !source.parentNode?.contains(ddayDisplayNode)) {
      ddayDisplayNode = doc.createElement('p');
      ddayDisplayNode.className = 'dday v4-dday-display';
      ddayDisplayNode.setAttribute('aria-hidden', 'true');
      source.insertAdjacentElement?.('afterend', ddayDisplayNode);
      if (!ddayDisplayNode.parentNode && source.parentNode) {
        source.parentNode.appendChild(ddayDisplayNode);
      }
      doc.body.dataset.v4DdaySynced = 'true';
    }
    if (raw === lastDdayRaw && ddayDisplayNode.childNodes?.length > 0) return;
    lastDdayRaw = raw;
    if (!raw) {
      ddayDisplayNode.textContent = '';
      return;
    }
    const futureMatch = raw.match(/^(.*?)\s*(\d+)일\s*남았습니다\.?$/);
    if (futureMatch) {
      const days = futureMatch[2];
      ddayDisplayNode.innerHTML = `저희의 결혼식까지 <strong class="v4-dday-num">D-${esc(days)}</strong>`;
    } else {
      ddayDisplayNode.textContent = raw;
    }
  }

  function syncEditorialPolish() {
    withPausedObserver(() => {
      // Ensure `.date-copy` keeps date & time cleanly separated into 2 non-wrapping lines
      const dateCopy = doc.querySelector('#wedding-day .date-copy');
      if (dateCopy && !dateCopy.querySelector('strong')) {
        const raw = String(dateCopy.textContent || '').trim();
        const nlIdx = raw.indexOf('\n');
        const timeMatch = nlIdx >= 0 ? null : raw.match(/^(.*?)\s+((?:오전|오후)\s*\d+시(?:\s*\d+분)?.*)$/);
        let line1 = '';
        let line2 = '';
        if (nlIdx >= 0) {
          line1 = raw.slice(0, nlIdx).trim();
          line2 = raw.slice(nlIdx + 1).trim();
        } else if (timeMatch) {
          line1 = timeMatch[1].trim();
          line2 = timeMatch[2].trim();
        }
        if (line1 && line2) {
          const dateSpan = doc.createElement('span');
          dateSpan.className = 'v4-date-main';
          dateSpan.textContent = line1;
          const timeStrong = doc.createElement('strong');
          timeStrong.className = 'v4-date-time';
          timeStrong.textContent = line2;
          dateCopy.replaceChildren?.(dateSpan, timeStrong);
          if (!dateCopy.replaceChildren) {
            dateCopy.innerHTML = `<span class="v4-date-main">${esc(line1)}</span><strong class="v4-date-time">${esc(line2)}</strong>`;
          }
        }
      }

      // Sync `#dday-text` into `.v4-dday-display` without colliding with `app.mjs` 1s timer
      renderDdayDisplay();
      const ddaySource = doc.getElementById('dday-text');
      if (ddaySource && !ddayObserver && typeof win.MutationObserver === 'function') {
        ddayObserver = new win.MutationObserver(() => {
          renderDdayDisplay();
        });
        ddayObserver.observe(ddaySource, { childList: true, characterData: true, subtree: true });
      }
    });
  }

  // 12. Guest Persona Preview (`?for=parents` / `?to=Name`)
  let personaBanner = null;
  function applyPersona({ mode = 'standard', guestName = '소중한 분' } = {}) {
    if (personaBanner) {
      personaBanner.remove();
      personaBanner = null;
    }
    if (mode === 'parents') {
      doc.documentElement?.classList?.add('large-text');
      doc.body.classList.add('large-text');
      personaBanner = doc.createElement('div');
      personaBanner.className = 'v4-persona-banner';
      personaBanner.innerHTML = '👓 <strong>어르신 배려 모드 (?for=parents)</strong> · 큰 글씨와 편안한 간격으로 안내합니다.';
    } else {
      doc.documentElement?.classList?.remove('large-text');
      doc.body.classList.remove('large-text');
      if (mode === 'named') {
        personaBanner = doc.createElement('div');
        personaBanner.className = 'v4-persona-banner';
        personaBanner.innerHTML = `💌 <strong>${esc(guestName)}</strong>님을 성우 · 소희의 결혼식에 정중히 초대합니다.`;
      }
    }
    if (personaBanner) {
      const invInner = doc.querySelector('#invitation .section-inner');
      if (invInner) invInner.insertBefore(personaBanner, invInner.firstChild);
    }
    scheduleFitSingleLine();
  }

  // Master apply function
  function applyFeatures(nextRaw) {
    const prev = features;
    features = normalizeV4Features(nextRaw);
    const companionChanged =
      prev.companionMode !== features.companionMode ||
      prev.companionPresence !== features.companionPresence ||
      prev.companionDurationMs !== features.companionDurationMs ||
      prev.companionFont !== features.companionFont ||
      prev.companionSide !== features.companionSide ||
      JSON.stringify(prev.companionBubbles) !== JSON.stringify(features.companionBubbles);
    doc.body.dataset.v4Guest = 'ready';
    doc.body.dataset.v4CleanPaper = String(features.cleanPaper);
    doc.body.dataset.v4Font = features.companionFont;
    doc.body.dataset.v4CalendarBtn = String(Boolean(features.calendarSaveButton));
    ensureCompanion(companionChanged);
    applyCalendarDraw(false);
    ensureScrollRibbon();
    updateScrollEffects();
    syncPracticalCards();
    syncContactCards();
    syncRsvpSection();
    syncGalleryEnhancements();
    syncFoldedPayFix();
    syncGuestbookComposer();
    syncCalendarDialog();
    syncEditorialPolish();
    syncCompanionClearance();
    scheduleFitSingleLine();
    if (spotTarget) updateSpotPosition();
  }

  // Initial baseline enhancement pass on mount
  syncAccountsUi();
  syncGuestbookComposer();
  syncCalendarDialog();
  syncEditorialPolish();
  scheduleFitSingleLine();
  if (doc.fonts?.ready && typeof doc.fonts.ready.then === 'function') {
    doc.fonts.ready.then(() => scheduleFitSingleLine()).catch(() => {});
  }

  // Listen to scroll & resize efficiently
  win.addEventListener(
    'scroll',
    () => {
      if (spotTarget) {
        if (!spotRaf) {
          spotRaf = win.requestAnimationFrame(() => {
            spotRaf = 0;
            updateSpotPosition();
          });
        }
      }
      if (!scrollRaf) {
        scrollRaf = win.requestAnimationFrame(() => {
          scrollRaf = 0;
          updateScrollEffects();
          detectCurrentScene();
        });
      }
    },
    { passive: true }
  );

  win.addEventListener('resize', () => {
    if (spotTarget) updateSpotPosition();
    updateScrollEffects();
    syncCompanionClearance();
    scheduleFitSingleLine();
  });

  // Listen to V3 studio content & layout events on both `doc` and `win`
  const onStudioContentChange = event => {
    latestDraft = event?.detail || latestDraft;
    syncPracticalCards();
    syncContactCards();
    syncGalleryEnhancements();
    syncFoldedPayFix();
    syncGuestbookComposer();
    syncCalendarDialog();
    syncEditorialPolish();
    scheduleFitSingleLine();
  };
  doc.addEventListener?.('invitation:content-change', onStudioContentChange);
  win.addEventListener('invitation:content-change', onStudioContentChange);

  doc.addEventListener?.('lab:layout-changed', () => {
    syncAccountsUi();
    syncEditorialPolish();
    syncCompanionClearance();
    scheduleFitSingleLine();
  });
  doc.addEventListener?.('lab:dialog-change', () => {
    if (companionDock) {
      const openDialog = [...doc.querySelectorAll('dialog')].some(d => Boolean(d.open));
      companionDock.dataset.dialogOpen = String(openDialog);
    }
    scheduleFitSingleLine();
  });

  // Keep gallery fold & account rows synced when underlying studio updates DOM
  const isV4OwnedNode = node =>
    node?.nodeType === 1 &&
    typeof node.className === 'string' &&
    (node.className.includes('v4-') ||
      node.classList?.contains('v4-kakaopay-pill') ||
      node.classList?.contains('v4-gallery-more-wrap') ||
      node.classList?.contains('v4-guest-snap'));

  if (typeof win.MutationObserver === 'function') {
    domObserver = new win.MutationObserver(records => {
      if (internalDomWrite) return;
      const hasExternalMutation = records.some(rec =>
        [...(rec.addedNodes || []), ...(rec.removedNodes || [])].some(node => !isV4OwnedNode(node))
      );
      if (!hasExternalMutation) return;
      if (features.galleryFold || features.guestSnap) syncGalleryEnhancements();
      syncFoldedPayFix();
      syncEditorialPolish();
      scheduleFitSingleLine();
    });
    attachDomObserver();
  }

  // Studio V4 postMessage protocol (+ passive listen to V3 content sync)
  win.addEventListener('message', event => {
    if (event.origin && win.location?.origin && event.origin !== 'null' && event.origin !== win.location.origin) return;
    const data = event.data;
    if (!data || typeof data.type !== 'string') return;
    if (data.type === 'invitation-studio:content' && data.draft) {
      latestDraft = data.draft;
      syncPracticalCards();
      syncContactCards();
      syncGalleryEnhancements();
      return;
    }
    if (!data.type.startsWith('studio-v4:')) return;

    switch (data.type) {
      case 'studio-v4:features':
        applyFeatures(data.features);
        break;
      case 'studio-v4:spot':
        spotlight(data);
        break;
      case 'studio-v4:spot-clear':
        clearSpotlight();
        break;
      case 'studio-v4:companion-preview':
      case 'studio-v4:peek-now':
        presentCompanion(data.sceneId || activeSceneId || 'top', { forceRender: true, durationMs: data.durationMs });
        if (companionDock && data.spot !== false) {
          spotlight({ selector: '.v4-companion-dock', label: '3D 커플 캐릭터 가이드', scroll: false, durationMs: 2200 });
        }
        break;
      case 'studio-v4:replay-calendar':
        spotlight({ selector: '#wedding-day .calendar, #wedding-day', label: '3월 6일 원 드로잉 재생', scroll: true });
        applyCalendarDraw(true);
        break;
      case 'studio-v4:persona':
        applyPersona(data);
        break;
      case 'studio-v4:replay-opening':
        win.scrollTo?.({ top: 0, behavior: 'smooth' });
        doc.querySelector('[data-replay-opening], #replay-opening')?.click?.();
        break;
      case 'studio-v4:toggle-audio':
        doc.getElementById('music-toggle')?.click?.();
        break;
      default:
        break;
    }
  });

  // Notify Studio V4 parent that guest runtime is mounted
  try {
    win.parent?.postMessage?.({ type: 'studio-v4:ready' }, win.location?.origin || '*');
  } catch {
    // Standalone preview mode
  }

  return {
    applyFeatures,
    spotlight,
    clearSpotlight,
    syncCompanionScene,
    presentCompanion,
    dismissCompanionNow,
    applyCalendarDraw,
    applyPersona,
    getState: () => ({ features, activeSceneId, companionMinimized, companionVisibility, galleryExpanded }),
  };
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => mountV4Guest(), { once: true });
  } else {
    mountV4Guest();
  }
}
