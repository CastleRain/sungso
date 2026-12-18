import { normalizeTextScale } from './composition.mjs';
/** Appearance changes are visual only; never read/write invitation data or media. */
export const APPEARANCE_PALETTES = Object.freeze(Object.fromEntries(Object.entries({
  mist: { label: '안개 블루', paper: '#fcfdfd', ink: '#243b50', accent: '#436c92', muted: '#5a7285', line: '#d9e4ec', soft: '#edf4f8', outer: '#e6edf2', surface: '#ffffff', tint: '#e6eff7', night: '#20394a' },
  paper: { label: '따뜻한 종이 질감', paper: '#faf7f2', ink: '#3f3934', accent: '#795953', muted: '#655950', line: '#ded5ca', soft: '#f2eae2', outer: '#ece6de', surface: '#fdfbf7', tint: '#eadbd2', night: '#302822' },
  'paper-white': { label: '백색 종이 · 먹색', paper: '#faf9f7', ink: '#33312e', accent: '#59544f', muted: '#625d58', line: '#dedbd7', soft: '#efedea', outer: '#e9e7e3', surface: '#fffdfa', tint: '#e8e4df', night: '#292621' },
  'paper-rose': { label: '분홍 종이 · 말린 장미', paper: '#fcf5f6', ink: '#412e34', accent: '#834b60', muted: '#71535d', line: '#e7d4da', soft: '#f4e7eb', outer: '#f0e4e7', surface: '#fffafb', tint: '#ead7df', night: '#38222a' },
  'paper-sage': { label: '연두 종이 · 세이지', paper: '#f6f8f2', ink: '#323b2f', accent: '#4d6146', muted: '#525e4c', line: '#d7dfd1', soft: '#ebf0e5', outer: '#e6ebe0', surface: '#fcfdf8', tint: '#dce7d5', night: '#263321' },
  azure: { label: '맑은 블루', paper: '#fbfdff', ink: '#243b50', accent: '#285fa0', muted: '#566f86', line: '#d6e3f1', soft: '#edf4fb', outer: '#e6edf5', surface: '#ffffff', tint: '#e3eefb', night: '#16374f' },
  rose: { label: '로즈 화이트', paper: '#fffdfd', ink: '#493a41', accent: '#8c5166', muted: '#79616c', line: '#eadce2', soft: '#faf0f3', outer: '#f2eaee', surface: '#ffffff', tint: '#f4e4eb', night: '#44313b' },
  midnight: { label: '밤빛 네이비', paper: '#fcfdff', ink: '#24334c', accent: '#324c78', muted: '#596b84', line: '#d8e0eb', soft: '#edf1f7', outer: '#e5eaf2', surface: '#ffffff', tint: '#e1e8f3', night: '#1c2d46' },
  lilac: { label: '라일락 안개', paper: '#fefcff', ink: '#3c344b', accent: '#6e508f', muted: '#70617d', line: '#e1d9eb', soft: '#f3eff9', outer: '#ede8f2', surface: '#ffffff', tint: '#e9e1f2', night: '#30263e' },
  mono: { label: '모노 화이트', paper: '#fdfdfd', ink: '#2f353b', accent: '#414b57', muted: '#626c76', line: '#dde1e5', soft: '#f0f2f4', outer: '#e8ebee', surface: '#ffffff', tint: '#e5e9ed', night: '#252c33' },
}).map(([key, value]) => [key, Object.freeze(value)])));

export const APPEARANCE_FONTS = Object.freeze({
  letter: Object.freeze({ label: '단정한 편지', body: 'RIDIBatang', title: 'Hahmlet', bodyWeight: 400, titleWeight: 500 }),
  'print-serif': Object.freeze({ label: '차분한 인쇄 명조', body: 'StudioGowun', title: 'RIDIBatang', bodyWeight: 400, titleWeight: 400 }),
  'print-mixed': Object.freeze({ label: '명조 제목과 담백한 본문', body: 'StudioSuit', title: 'StudioGowun', bodyWeight: 400, titleWeight: 400 }),
  editorial: Object.freeze({ label: '또렷한 세리프', body: 'Hahmlet', title: 'Hahmlet', bodyWeight: 500, titleWeight: 500 }),
  modern: Object.freeze({ label: '가벼운 모던', body: 'StudioModern', title: 'StudioModern', bodyWeight: 400, titleWeight: 500 }),
  gowun: Object.freeze({ label: '다정한 고운바탕', body: 'StudioGowun', title: 'StudioGowun', bodyWeight: 400, titleWeight: 400 }),
  suit: Object.freeze({ label: '담백한 SUIT', body: 'StudioSuit', title: 'StudioSuit', bodyWeight: 400, titleWeight: 500 }),
  hand: Object.freeze({ label: '나눔 손글씨', body: 'StudioHand', title: 'StudioHand', bodyWeight: 400, titleWeight: 400 }),
});

export function appearanceChoices(value) {
  return {
    palette: typeof value?.palette === 'string' && Object.hasOwn(APPEARANCE_PALETTES, value.palette) ? value.palette : 'mist',
    font: typeof value?.font === 'string' && Object.hasOwn(APPEARANCE_FONTS, value.font) ? value.font : 'letter',
    spacing: value?.spacing === 'quiet' ? 'stationery' : ['compact', 'balanced', 'airy', 'editorial', 'stationery'].includes(value?.spacing) ? value.spacing : 'balanced',
    divider: ['none', 'line', 'chapter', 'breath'].includes(value?.divider) ? value.divider : 'none',
    textSize: ['original', 'comfortable', 'large'].includes(value?.textSize) ? value.textSize : 'original',
    textScale: normalizeTextScale(value?.textScale),
    lineSpace: ['original', 'relaxed'].includes(value?.lineSpace) ? value.lineSpace : 'original',
    photoTone: ['original', 'soft', 'mono'].includes(value?.photoTone) ? value.photoTone : 'original',
    sharing: value?.sharing === 'airy' ? 'airy' : 'original',
    coverFocus: ['original', 'upper', 'lower'].includes(value?.coverFocus) ? value.coverFocus : 'original',
  };
}

export function mountAppearance({ doc = document, win = window, composition, onLayout = () => {} } = {}) {
  const body = doc.body, dataKeys = ['palette', 'font', 'spacing', 'divider', 'textSize', 'textScale', 'lineSpace', 'photoTone', 'coverFocus', 'sharing'];
  const writeButton = doc.getElementById?.('guestbook-write');
  const writeHeading = writeButton?.parentElement?.querySelector('.section-title');
  const writeTools = writeButton?.previousElementSibling;
  const printHeadings = Object.entries({
    '#invitation .script-title': '결혼식에 초대합니다',
    '#wedding-day h2': '예식 안내',
    '#location h2': '오시는 길',
    '#our-story h2': '우리의 이야기',
    '#gallery h2': '사진첩',
    '#guestbook h2': '방명록',
    '.closing-section .script-title': '그날, 반갑게 만나요',
  }).flatMap(([selector, title]) => {
    const heading = doc.querySelector?.(selector);
    return heading ? [{ heading, title, original: heading.textContent }] : [];
  });
  const originalLayout = body.dataset.layout;
  const originalData = Object.fromEntries(dataKeys.map(key => [key, body.dataset[key]]));
  const originalScale = [body.style.getPropertyValue('--studio-text-scale'), body.style.getPropertyPriority('--studio-text-scale')];
  const tokens = Object.keys(APPEARANCE_PALETTES.mist).filter(key => key !== 'label');
  const originalTokens = tokens.map(key => [key, body.style.getPropertyValue(`--${key}`), body.style.getPropertyPriority(`--${key}`)]);
  const waits = new Set();
  let current, disposed = false, generation = 0, ready = Promise.resolve(true);
  function loadFont(font) {
    const ownGeneration = ++generation;
    if (!doc.fonts?.load) { onLayout(); return Promise.resolve(false); }
    const selected = APPEARANCE_FONTS[font];
    const loaded = Promise.all([
      doc.fonts.load(`${selected.bodyWeight} 16px ${selected.body}`, '성우 소희 함께해 주세요'),
      doc.fonts.load(`${selected.titleWeight} 24px ${selected.title}`, '성우 소희'),
    ]).then(() => true, () => false);
    loaded.then(() => { if (!disposed && ownGeneration === generation) onLayout(); });
    // A slow font may settle later, but must never stall a section preview.
    return new Promise(resolve => {
      const wait = { timer: null, finish: null };
      let finished = false;
      wait.finish = value => {
        if (finished) return;
        finished = true; win.clearTimeout(wait.timer); waits.delete(wait); resolve(value);
      };
      wait.timer = win.setTimeout(() => wait.finish(false), 1500);
      waits.add(wait); loaded.then(wait.finish);
    });
  }
  function setComposition(value) {
    if (disposed) return Promise.resolve(false);
    const quiet = value?.spacing === 'quiet';
    const changed = (body.dataset.layout === 'quiet') !== quiet;
    if (quiet) body.dataset.layout = 'quiet'; else delete body.dataset.layout;
    const next = appearanceChoices(value), previousFont = current?.font;
    // Colour, image tone and focal point do not change boxes. Reading settings do,
    // so the existing scene controllers remeasure without remounting their nodes.
    const layoutChanged = current && ['spacing', 'divider', 'textSize', 'textScale', 'lineSpace', 'sharing'].some(key => current[key] !== next[key]);
    if (writeHeading && writeTools && current?.spacing !== next.spacing) {
      (['editorial', 'stationery'].includes(next.spacing) ? writeHeading : writeTools).after(writeButton);
    }
    if (current?.spacing === 'stationery' || next.spacing === 'stationery') {
      for (const { heading, title, original } of printHeadings) heading.textContent = next.spacing === 'stationery' ? title : original;
    }
    current = next;
    for (const key of dataKeys) body.dataset[key] = next[key];
    body.style.setProperty('--studio-text-scale', String(next.textScale));
    for (const key of tokens) body.style.setProperty(`--${key}`, APPEARANCE_PALETTES[next.palette][key]);
    if (layoutChanged || changed) onLayout();
    if (previousFont !== next.font) ready = loadFont(next.font);
    return ready;
  }
  setComposition(composition);
  return {
    setComposition,
    get whenReady() { return ready; },
    setEnabled() {},
    refresh() { if (!disposed) onLayout(); },
    destroy() {
      if (disposed) return;
      disposed = true; generation++;
      if (writeTools && ['editorial', 'stationery'].includes(current?.spacing)) writeTools.after(writeButton);
      if (current?.spacing === 'stationery') {
        for (const { heading, original } of printHeadings) heading.textContent = original;
      }
      for (const wait of [...waits]) wait.finish(false);
      if (originalLayout === undefined) delete body.dataset.layout; else body.dataset.layout = originalLayout;
      for (const key of dataKeys) {
        if (originalData[key] === undefined) delete body.dataset[key]; else body.dataset[key] = originalData[key];
      }
      for (const [key, value, priority] of originalTokens) {
        if (value) body.style.setProperty(`--${key}`, value, priority); else body.style.removeProperty(`--${key}`);
      }
      if (originalScale[0]) body.style.setProperty('--studio-text-scale', ...originalScale);
      else body.style.removeProperty('--studio-text-scale');
    },
  };
}
