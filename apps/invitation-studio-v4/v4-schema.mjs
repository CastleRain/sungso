// Studio V4 local-only schema, enhancement specs, section blueprint, and IndexedDB store.
// All new features default to OFF ('none' / false) so existing invitations remain 100% unchanged until toggled.

export const V4_SCHEMA_VERSION = 1;
export const V4_STORAGE_DB = 'sungso-invitation-studio-v4';
export const V4_STORAGE_OBJECT = 'workspace';
export const V4_STORAGE_KEY = 'current';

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

export const V4_PRESETS = Object.freeze({
  clean: Object.freeze({
    label: '기본 원본 (신기능 모두 끄기)',
    description: '현재 모바일 청첩장과 동일한 기본 상태로 되돌립니다.',
    patch: { ...V4_DEFAULTS },
  }),
  recommended: Object.freeze({
    label: '추천 밸런스 팩',
    description: '3D 커플 캐릭터 + 달력 드로잉 + 교통 카드 + 참석 확인 + 더보기 접기 등 핵심만 깔끔하게 켭니다.',
    patch: {
      ...V4_DEFAULTS,
      companionMode: 'clay',
      calendarDraw: true,
      scrollRibbon: true,
      microBurst: true,
      cleanPaper: true,
      practicalCards: true,
      rsvpSection: true,
      galleryFold: true,
      foldedPayFix: true,
      smoothReadable: true,
    },
  }),
  uxOnly: Object.freeze({
    label: '깔끔 실용 UX 팩 (캐릭터 제외)',
    description: '캐릭터 없이 타사 모청의 실용 기능(교통 카드, 참석 여부, 하객 스냅, 혼주 연락, 접기)만 적용합니다.',
    patch: {
      ...V4_DEFAULTS,
      cleanPaper: true,
      practicalCards: true,
      rsvpSection: true,
      guestSnap: true,
      galleryFold: true,
      contactCards: true,
      foldedPayFix: true,
      smoothReadable: true,
    },
  }),
  motionOnly: Object.freeze({
    label: '스크롤 이펙트 & 3D 캐릭터 팩',
    description: '3D 커플 가이드와 스크롤 인터랙션 4종만 집중적으로 테스트합니다.',
    patch: {
      ...V4_DEFAULTS,
      companionMode: 'clay',
      calendarDraw: true,
      scrollRibbon: true,
      heroParallax: true,
      microBurst: true,
    },
  }),
});

export const V4_ENHANCEMENT_SPECS = Object.freeze([
  {
    key: 'cleanPaper',
    group: 'ux',
    priority: 'P0',
    title: '종이 질감 제거 · 깔끔 솔리드 톤',
    badge: '전체 배경',
    summary: '종이 노이즈/텍스처를 걷어내고 깨끗한 솔리드 화이트·파스텔 카드 면으로 정돈합니다.',
    spotSelector: 'main.paper',
    spotLabel: '전체 배경 · 깔끔 솔리드 톤',
  },
  {
    key: 'practicalCards',
    group: 'ux',
    priority: 'P0',
    title: '교통·주차·식사 아이콘 카드',
    badge: '오시는 길',
    summary: '지하철·자가용/주차·식사·버스 안내를 한눈에 들어오는 아이콘 카드로 구조화합니다.',
    spotSelector: '#location',
    spotLabel: '오시는 길 · 교통·주차 아이콘 카드',
  },
  {
    key: 'foldedPayFix',
    group: 'ux',
    priority: 'P0',
    title: '계좌 카드 빠른 송금 버튼 함께 표시',
    badge: '마음 전하실 곳',
    summary: '신랑·신부 좌우 계좌 카드의 복사 버튼 옆에 단정한 송금 캡슐 버튼을 나란히 표시합니다.',
    spotSelector: '#accounts',
    spotLabel: '마음 전하실 곳 · 송금 버튼 연동',
  },
  {
    key: 'smoothReadable',
    group: 'ux',
    priority: 'P0',
    title: '위치 점프 없는 큰 글씨 토글',
    badge: '배려 기능',
    summary: '큰 글씨 버튼을 눌러도 오시는 길로 화면이 튀지 않고 읽던 위치 그대로 글자만 부드럽게 키웁니다.',
    spotSelector: '[data-expanded="readability"], #text-size-toggle',
    spotLabel: '큰 글씨 모드 · 현재 위치 유지',
  },
  {
    key: 'rsvpSection',
    group: 'ux',
    priority: 'P1',
    title: '인라인 참석 의사(RSVP) 카드',
    badge: '참석 확인',
    summary: '팝업 강제 없이 본문 흐름 안에서 참석 여부·인원·식사 여부를 10초 만에 전달하는 섹션을 추가합니다.',
    spotSelector: '#v4-rsvp, #accounts',
    spotLabel: '참석 의사 전달(RSVP) 섹션',
  },
  {
    key: 'contactCards',
    group: 'ux',
    priority: 'P1',
    title: '신랑측·신부측 원터치 연락처 카드',
    badge: '초대 인사',
    summary: '혼주·신랑·신부에게 바로 전화하거나 문자할 수 있는 단정한 2열 연락 카드를 초대글 아래에 배치합니다.',
    spotSelector: '.v4-contact-cards, #invitation',
    spotLabel: '초대 인사 · 혼주/신랑신부 연락 카드',
  },
  {
    key: 'galleryFold',
    group: 'ux',
    priority: 'P1',
    title: '사진첩 "더 보기 (+N장)" 접기',
    badge: '사진첩',
    summary: '사진이 많을 때 첫 6장만 먼저 보여주고 더 보기 버튼으로 펼쳐 스크롤 피로도를 줄입니다.',
    spotSelector: '#gallery',
    spotLabel: '사진첩 · 더 보기 접기 버튼',
  },
  {
    key: 'guestSnap',
    group: 'ux',
    priority: 'P2',
    title: '하객 스냅 사진 업로드 안내 카드',
    badge: '사진첩 하단',
    summary: '예식 당일 하객이 찍은 사진을 클라우드 앨범이나 오픈채팅 링크로 바로 올릴 수 있는 카드를 추가합니다.',
    spotSelector: '.v4-guest-snap, #gallery',
    spotLabel: '사진첩 · 하객 스냅 업로드 카드',
  },
  {
    key: 'calendarSaveButton',
    group: 'ux',
    priority: 'P2',
    title: '예식 달력 하단 "일정 저장" 버튼 표시',
    badge: '예식 달력',
    summary: '기본은 달력만 깔끔하게 두고, 켰을 때만 단정한 일정 저장 캡슐 버튼과 캘린더 등록 모달 진입점을 표시합니다.',
    spotSelector: '.save-date-action, #wedding-day',
    spotLabel: '예식 달력 · 일정 저장 버튼',
  },
  {
    key: 'calendarDraw',
    group: 'scroll',
    priority: 'FX',
    title: '3월 6일 손글씨 원 드로잉 & D-Day 카운트업',
    badge: '예식 달력',
    summary: '달력이 화면에 들어올 때 3월 6일 주위에 손그림 원이 그려지고 남은 날짜 숫자가 부드럽게 카운트업됩니다.',
    spotSelector: '#wedding-day .calendar, #wedding-day',
    spotLabel: '예식 달력 · 3월 6일 원 드로잉',
  },
  {
    key: 'scrollRibbon',
    group: 'scroll',
    priority: 'FX',
    title: '스크롤 연동 스토리 실선(Thread)',
    badge: '전체 흐름',
    summary: '스크롤 깊이에 맞춰 페이지 가장자리를 따라 은은한 인연의 실선과 빛방울이 함께 내려옵니다.',
    spotSelector: '.v4-scroll-ribbon, main.paper',
    spotLabel: '스크롤 연동 스토리 실선',
  },
  {
    key: 'heroParallax',
    group: 'scroll',
    priority: 'FX',
    title: '표지 사진 시네마틱 깊이감 패럴랙스',
    badge: '표지 화면',
    summary: '첫 화면을 내릴 때 표지 사진과 타이포그래피가 서로 다른 호흡으로 움직여 입체감을 줍니다.',
    spotSelector: 'section.hero',
    spotLabel: '표지 사진 · 깊이감 패럴랙스',
  },
  {
    key: 'microBurst',
    group: 'scroll',
    priority: 'FX',
    title: '복사·축하 완료 마이크로 꽃잎 이펙트',
    badge: '버튼 반응',
    summary: '주소 복사, 계좌 복사, 참석 전달, 마지막 인사에 도달할 때 잔잔한 축하 꽃잎 반짝임이 피어납니다.',
    spotSelector: 'footer.closing-section',
    spotLabel: '마이크로 꽃잎 · 축하 반짝임',
  },
]);

export const V4_SECTION_BLUEPRINT = Object.freeze([
  {
    id: 'top',
    badge: '01 · 첫인상',
    title: '표지 · 오프닝',
    subtitle: '손글씨 인트로, 대표 사진 구도, 패럴랙스 깊이감',
    spotSelector: 'section.hero',
    canHide: false,
    canMove: false,
    choiceKeys: ['cover', 'opening', 'coverFocus'],
    featureKeys: ['heroParallax', 'cleanPaper'],
    textKeys: [],
    expKeys: ['petals', 'audioStyle', 'readable'],
  },
  {
    id: 'invitation',
    badge: '02 · 인사말',
    title: '초대하는 글 · 양가 소개',
    subtitle: '초대 문구, 혼주 성함 표기, 연락처 카드, 큰 글씨 배려',
    spotSelector: '#invitation',
    canHide: true,
    canMove: true,
    choiceKeys: ['intro', 'textSize', 'lineSpace'],
    featureKeys: ['contactCards', 'smoothReadable'],
    textKeys: ['groom', 'groomFather', 'groomMother', 'bride', 'brideFather', 'brideMother', 'invitation'],
    expKeys: ['groomFatherLate', 'groomMotherLate', 'brideFatherLate', 'brideMotherLate'],
  },
  {
    id: 'wedding-day',
    badge: '03 · 예식일',
    title: '예식 일시 · 달력 · 카운트다운',
    subtitle: '2027년 3월 6일 달력 구성, 손그림 원 드로잉, 일정 저장',
    spotSelector: '#wedding-day',
    canHide: true,
    canMove: true,
    choiceKeys: ['date', 'calendarMark'],
    featureKeys: ['calendarDraw', 'calendarSaveButton'],
    textKeys: [],
    expKeys: ['weddingDate', 'weddingTime', 'dayMode', 'weather'],
  },
  {
    id: 'location',
    badge: '04 · 오시는 길',
    title: '예식장 위치 · 지하철 · 주차 안내',
    subtitle: '약도·내비 버튼 및 지하철/자가용/식사 아이콘 카드',
    spotSelector: '#location',
    canHide: true,
    canMove: true,
    choiceKeys: ['arrival'],
    featureKeys: ['practicalCards'],
    textKeys: [],
    expKeys: ['venue', 'room', 'address', 'venuePhone', 'parking', 'dining', 'bus', 'ktx'],
  },
  {
    id: 'our-story',
    badge: '05 · 스토리',
    title: '우리의 이야기',
    subtitle: '만남부터 결혼까지의 챕터 카드 구성 (숨김 가능)',
    spotSelector: '#our-story',
    canHide: true,
    canMove: true,
    choiceKeys: ['story'],
    featureKeys: [],
    textKeys: ['story1Title', 'story1Body', 'story2Title', 'story2Body', 'story3Title', 'story3Body'],
    expKeys: [],
  },
  {
    id: 'gallery',
    badge: '06 · 웨딩 앨범',
    title: '사진첩 · 하객 스냅',
    subtitle: '앨범 배열, 사진 톤, 더 보기 접기, 하객 스냅 업로드',
    spotSelector: '#gallery',
    canHide: true,
    canMove: true,
    choiceKeys: ['album', 'albumColumns', 'albumRatio', 'photoTone'],
    featureKeys: ['galleryFold', 'guestSnap'],
    textKeys: [],
    expKeys: [],
  },
  {
    id: 'accounts',
    badge: '07 · 축의 안내',
    title: '참석 확인(RSVP) · 마음 전하실 곳',
    subtitle: '인라인 참석 의사 카드, 계좌 펼침/접기 및 카카오페이 송금',
    spotSelector: '#accounts',
    canHide: true,
    canMove: true,
    choiceKeys: ['gifting'],
    featureKeys: ['rsvpSection', 'foldedPayFix'],
    textKeys: [],
    expKeys: [],
  },
  {
    id: 'guestbook',
    badge: '08 · 축하 메시지',
    title: '방명록',
    subtitle: '하객 축하 메시지 목록 및 작성 버튼 스타일',
    spotSelector: '#guestbook',
    canHide: true,
    canMove: true,
    choiceKeys: ['wishes'],
    featureKeys: [],
    textKeys: [],
    expKeys: ['reactions'],
  },
  {
    id: 'closing',
    badge: '09 · 마무리',
    title: '엔딩 인사 · 공유 · 3D 가이드',
    subtitle: '엔딩 서명, 모션 스위치, 꽃잎 반짝임, 3D 커플 캐릭터',
    spotSelector: 'footer.closing-section',
    canHide: false,
    canMove: false,
    choiceKeys: ['ending', 'sharing', 'motion'],
    featureKeys: ['microBurst', 'scrollRibbon'],
    textKeys: ['closing'],
    expKeys: ['celebration', 'afterEnabled', 'afterText'],
  },
]);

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
    return parsed.protocol === 'https:' ? parsed.href : '';
  } catch {
    return '';
  }
}

const LEGACY_BUBBLE_MIGRATIONS = Object.freeze({
  '3월 6일 토요일 오후 5시 30분, 달력에 꼭 표시해 주세요 📅': '3월 6일 토요일 오후 3시 30분, 달력에 꼭 표시해 주세요 📅',
  '범일역 7번 출구 도보 5분! 주차 2시간 무료예요 🚇': '연산역 7번 출구 인근 · 시티타워 15층 벨리스홀이에요 🚇',
});

export const V4_SCENE_KEY_META = Object.freeze({
  cover: Object.freeze({ companionSceneId: 'top', spotSelector: 'section.hero', spotLabel: '표지 디자인', featureKeys: ['heroParallax', 'cleanPaper'] }),
  opening: Object.freeze({ companionSceneId: 'top', spotSelector: 'section.hero', spotLabel: '손글씨 오프닝', featureKeys: ['heroParallax'] }),
  intro: Object.freeze({ companionSceneId: 'invitation', spotSelector: '#invitation', spotLabel: '초대 인사 · 양가 소개', featureKeys: ['contactCards', 'smoothReadable'] }),
  date: Object.freeze({ companionSceneId: 'wedding-day', spotSelector: '#wedding-day', spotLabel: '예식 일시 · 달력', featureKeys: ['calendarDraw', 'calendarSaveButton'] }),
  album: Object.freeze({ companionSceneId: 'gallery', spotSelector: '#gallery', spotLabel: '사진첩 · 스냅', featureKeys: ['galleryFold', 'guestSnap'] }),
  arrival: Object.freeze({ companionSceneId: 'location', spotSelector: '#location', spotLabel: '오시는 길 · 교통 안내', featureKeys: ['practicalCards'] }),
  story: Object.freeze({ companionSceneId: 'our-story', spotSelector: '#our-story', spotLabel: '우리의 이야기', featureKeys: ['scrollRibbon'] }),
  gifting: Object.freeze({ companionSceneId: 'accounts', spotSelector: '#accounts', spotLabel: '참석 확인 · 마음 전하실 곳', featureKeys: ['rsvpSection', 'foldedPayFix'] }),
  wishes: Object.freeze({ companionSceneId: 'guestbook', spotSelector: '#guestbook', spotLabel: '축하 방명록', featureKeys: ['microBurst'] }),
  ending: Object.freeze({ companionSceneId: 'closing', spotSelector: 'footer.closing-section', spotLabel: '마지막 인사 · 공유', featureKeys: ['microBurst', 'scrollRibbon'] }),
  palette: Object.freeze({ companionSceneId: 'top', spotSelector: 'main.paper', spotLabel: '종이 배경 · 전체 색감', featureKeys: ['cleanPaper'] }),
  textSize: Object.freeze({ companionSceneId: 'invitation', spotSelector: '#invitation', spotLabel: '본문 글자 크기', featureKeys: ['smoothReadable'] }),
  motion: Object.freeze({ companionSceneId: 'top', spotSelector: 'section.hero', spotLabel: '스크롤 연출 · 이펙트', featureKeys: ['heroParallax', 'calendarDraw', 'scrollRibbon', 'microBurst'] }),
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

export function countActiveV4Features(features) {
  const normalized = normalizeV4Features(features);
  let total = normalized.companionMode !== 'none' ? 1 : 0;
  for (const spec of V4_ENHANCEMENT_SPECS) {
    if (normalized[spec.key]) total += 1;
  }
  return total;
}

export function toggleHiddenSceneCsv(csv, sceneId, visible) {
  const current = new Set(
    String(csv || '')
      .split(',')
      .map(item => item.trim())
      .filter(Boolean)
  );
  if (visible) current.delete(sceneId);
  else current.add(sceneId);
  return [...current].join(',');
}

export function isSceneHiddenCsv(csv, sceneId) {
  return String(csv || '')
    .split(',')
    .map(item => item.trim())
    .includes(sceneId);
}

export function exportV4Snapshot({ composition, content, v4 }) {
  return JSON.stringify(
    {
      kind: 'sungso-studio-v4-snapshot',
      version: V4_SCHEMA_VERSION,
      savedAt: new Date().toISOString(),
      composition: composition || {},
      content: content || {},
      v4: normalizeV4Features(v4),
    },
    null,
    2
  );
}

export function parseV4Snapshot(text) {
  const parsed = typeof text === 'string' ? JSON.parse(text) : text;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('유효한 Studio V4 백업 파일이 아닙니다.');
  }
  if (parsed.kind === 'sungso-studio-v4-snapshot') {
    return {
      composition: parsed.composition || {},
      content: parsed.content || {},
      v4: normalizeV4Features(parsed.v4),
    };
  }
  if (parsed.snapshot && typeof parsed.snapshot === 'object') {
    return {
      composition: parsed.snapshot.composition || {},
      content: parsed.snapshot.content || {},
      v4: normalizeV4Features(parsed.v4),
    };
  }
  throw new Error('지원하지 않는 스냅샷 형식입니다.');
}

export function createV4Store({ indexedDB: idb = globalThis.indexedDB } = {}) {
  let memory = null;
  const openDb = () =>
    new Promise((resolve, reject) => {
      if (!idb) return resolve(null);
      const req = idb.open(V4_STORAGE_DB, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(V4_STORAGE_OBJECT)) {
          db.createObjectStore(V4_STORAGE_OBJECT);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });

  return {
    async load() {
      const db = await openDb().catch(() => null);
      if (!db) return memory ? structuredClone(memory) : null;
      return new Promise(resolve => {
        const tx = db.transaction(V4_STORAGE_OBJECT, 'readonly');
        const req = tx.objectStore(V4_STORAGE_OBJECT).get(V4_STORAGE_KEY);
        req.onsuccess = () => {
          db.close();
          resolve(req.result || null);
        };
        req.onerror = () => {
          db.close();
          resolve(null);
        };
      });
    },
    async save(record) {
      const clean = {
        savedAt: new Date().toISOString(),
        composition: record?.composition || {},
        draft: record?.draft || null,
        v4: normalizeV4Features(record?.v4),
        seededFromLive: Boolean(record?.seededFromLive),
      };
      memory = structuredClone(clean);
      const db = await openDb().catch(() => null);
      if (!db) return clean;
      return new Promise((resolve, reject) => {
        const tx = db.transaction(V4_STORAGE_OBJECT, 'readwrite');
        tx.objectStore(V4_STORAGE_OBJECT).put(clean, V4_STORAGE_KEY);
        tx.oncomplete = () => {
          db.close();
          resolve(clean);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      });
    },
    async clear() {
      memory = null;
      const db = await openDb().catch(() => null);
      if (!db) return;
      return new Promise(resolve => {
        const tx = db.transaction(V4_STORAGE_OBJECT, 'readwrite');
        tx.objectStore(V4_STORAGE_OBJECT).delete(V4_STORAGE_KEY);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          resolve();
        };
      });
    },
  };
}
