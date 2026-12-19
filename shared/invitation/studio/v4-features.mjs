export const V4_COMPANION_MODES = Object.freeze(['none', 'clay', 'mini']);
export const V4_COMPANION_SIDES = Object.freeze(['right', 'left']);
export const V4_COMPANION_PRESENCES = Object.freeze(['peek', 'peek-tab', 'always']);
export const V4_COMPANION_DURATIONS = Object.freeze([2800, 3800, 5200]);
export const V4_COMPANION_FONTS = Object.freeze(['gowun', 'ridi', 'hahmlet', 'hand', 'match', 'suit']);
export const V4_GALLERY_FOLD_COUNTS = Object.freeze([4, 6, 9]);

export const V4_COMPANION_PRESENCE_OPTIONS = Object.freeze([
  { id: 'peek', label: '필요할 때 말하고 사라짐', desc: '장면 도착 시 인사와 안내만 건네고 완전히 사라져 화면을 가리지 않아요 (추천)' },
  { id: 'peek-tab', label: '말한 뒤 끝단 작은 탭 남김', desc: '이야기를 마친 뒤 사라지고, 모서리에 아주 작은 💬 부름 탭만 남겨둬요' },
  { id: 'always', label: '항상 모서리에 표시', desc: '하객이 직접 접기 전까지 화면 모서리에 계속 함께 있어요' },
]);

export const V4_COMPANION_FONT_OPTIONS = Object.freeze([
  { id: 'gowun', label: '고운바탕', note: '따뜻한 웨딩 바탕체' },
  { id: 'ridi', label: '리디바탕', note: '단정한 책갈피 명조' },
  { id: 'hahmlet', label: '함렛 세리프', note: '선명한 에디토리얼' },
  { id: 'hand', label: '나눔펜 손글씨', note: '다정한 손편지 느낌' },
  { id: 'match', label: '본문 서체 연동', note: '청첩장 서체와 통일' },
  { id: 'suit', label: '모던 SUIT', note: '깔끔한 산세리프' },
]);

export const V4_COMPANION_SCENES = Object.freeze([
  { id: 'top', label: '표지 (첫 화면)', defaultBubble: '와주셔서 반가워요! 아래로 천천히 내려보세요 ✨' },
  { id: 'invitation', label: '초대 인사 · 혼주', defaultBubble: '설레는 마음으로 두 사람이 첫 인사를 드려요 🤍' },
  { id: 'wedding-day', label: '예식 일시 · 달력', defaultBubble: '3월 6일 토요일 오후 3시 30분, 달력에 꼭 표시해 주세요 📅' },
  { id: 'location', label: '오시는 길 · 교통', defaultBubble: '연산역 7번 출구 인근 · 시티타워 15층 벨리스홀이에요 🚇' },
  { id: 'our-story', label: '우리의 이야기', defaultBubble: '커피 한 잔으로 시작된 저희 이야기예요 ☕' },
  { id: 'gallery', label: '사진첩 · 스냅', defaultBubble: '사진을 터치하면 크게 넘겨보실 수 있어요 📸' },
  { id: 'rsvp', label: '참석 의사 전달', defaultBubble: '참석 여부를 알려주시면 정성껏 자리 준비할게요 🙏' },
  { id: 'accounts', label: '마음 전하실 곳', defaultBubble: '축하해 주시는 따뜻한 마음만으로도 큰 기쁨이에요 💐' },
  { id: 'guestbook', label: '축하 방명록', defaultBubble: '짧은 응원 한마디 남겨주시면 평생 소중히 간직할게요 💌' },
  { id: 'closing', label: '마무리 · 공유', defaultBubble: '끝까지 봐주셔서 고마워요! 3월 6일 반갑게 만나요 🎉' },
]);

export const DEFAULT_COMPANION_BUBBLES = Object.freeze(
  Object.fromEntries(V4_COMPANION_SCENES.map(item => [item.id, item.defaultBubble]))
);

export const V4_DEFAULTS = Object.freeze({
  companionMode: 'none',
  companionSide: 'right',
  companionPresence: 'peek',
  companionDurationMs: 3800,
  companionFont: 'gowun',
  companionTmi: true,
  companionBubbles: DEFAULT_COMPANION_BUBBLES,
  calendarDraw: false,
  scrollRibbon: false,
  heroParallax: false,
  microBurst: false,
  cleanPaper: false,
  practicalCards: false,
  rsvpSection: false,
  rsvpMealOption: true,
  rsvpBusOption: false,
  guestSnap: false,
  guestSnapTitle: '하객 스냅 함께 찍어요',
  guestSnapDesc: '예식 날 찍어주신 따뜻한 순간들을 공유해 주세요. 두 사람에게 가장 큰 선물이 됩니다.',
  guestSnapUrl: '',
  galleryFold: false,
  galleryFoldCount: 6,
  contactCards: false,
  foldedPayFix: false,
  smoothReadable: false,
  calendarSaveButton: false,
});

function cleanLine(value, fallback = '', max = 140) {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
  return trimmed || fallback;
}

function cleanHttpsUrl(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim().slice(0, 300);
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password && !parsed.port ? parsed.href : '';
  } catch {
    return '';
  }
}

const LEGACY_BUBBLE_MIGRATIONS = Object.freeze({
  '3월 6일 토요일 오후 5시 30분, 달력에 꼭 표시해 주세요 📅': '3월 6일 토요일 오후 3시 30분, 달력에 꼭 표시해 주세요 📅',
  '범일역 7번 출구 도보 5분! 주차 2시간 무료예요 🚇': '연산역 7번 출구 인근 · 시티타워 15층 벨리스홀이에요 🚇',
});

export function normalizeV4Features(raw = {}) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const bubblesSource = source.companionBubbles && typeof source.companionBubbles === 'object' ? source.companionBubbles : {};
  const companionBubbles = {};
  for (const scene of V4_COMPANION_SCENES) {
    const candidate = cleanLine(bubblesSource[scene.id], scene.defaultBubble, 90);
    companionBubbles[scene.id] = LEGACY_BUBBLE_MIGRATIONS[candidate] || candidate;
  }
  const foldRaw = Number(source.galleryFoldCount);
  const durationRaw = Number(source.companionDurationMs);
  return {
    companionMode: V4_COMPANION_MODES.includes(source.companionMode) ? source.companionMode : V4_DEFAULTS.companionMode,
    companionSide: V4_COMPANION_SIDES.includes(source.companionSide) ? source.companionSide : V4_DEFAULTS.companionSide,
    companionPresence: V4_COMPANION_PRESENCES.includes(source.companionPresence) ? source.companionPresence : V4_DEFAULTS.companionPresence,
    companionDurationMs: V4_COMPANION_DURATIONS.includes(durationRaw) ? durationRaw : V4_DEFAULTS.companionDurationMs,
    companionFont: V4_COMPANION_FONTS.includes(source.companionFont) ? source.companionFont : V4_DEFAULTS.companionFont,
    companionTmi: typeof source.companionTmi === 'boolean' ? source.companionTmi : V4_DEFAULTS.companionTmi,
    companionBubbles,
    calendarDraw: Boolean(source.calendarDraw),
    scrollRibbon: Boolean(source.scrollRibbon),
    heroParallax: Boolean(source.heroParallax),
    microBurst: Boolean(source.microBurst),
    cleanPaper: Boolean(source.cleanPaper),
    practicalCards: Boolean(source.practicalCards),
    rsvpSection: Boolean(source.rsvpSection),
    rsvpMealOption: typeof source.rsvpMealOption === 'boolean' ? source.rsvpMealOption : V4_DEFAULTS.rsvpMealOption,
    rsvpBusOption: Boolean(source.rsvpBusOption),
    guestSnap: Boolean(source.guestSnap),
    guestSnapTitle: cleanLine(source.guestSnapTitle, V4_DEFAULTS.guestSnapTitle, 48),
    guestSnapDesc: cleanLine(source.guestSnapDesc, V4_DEFAULTS.guestSnapDesc, 140),
    guestSnapUrl: cleanHttpsUrl(source.guestSnapUrl),
    galleryFold: Boolean(source.galleryFold),
    galleryFoldCount: V4_GALLERY_FOLD_COUNTS.includes(foldRaw) ? foldRaw : V4_DEFAULTS.galleryFoldCount,
    contactCards: Boolean(source.contactCards),
    foldedPayFix: Boolean(source.foldedPayFix),
    smoothReadable: Boolean(source.smoothReadable),
    calendarSaveButton: Boolean(source.calendarSaveButton),
  };
}


