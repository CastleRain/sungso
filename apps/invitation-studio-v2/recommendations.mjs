import {DEFAULT_COMPOSITION, normalizeComposition} from './js/composition.mjs';

const preset = (id, label, detail, changes) => Object.freeze({id, label, detail, composition:Object.freeze(normalizeComposition({...DEFAULT_COMPOSITION,...changes}))});
// Visual recipes only: applying one keeps all edited copy, photos and live data.
export const EDITORIAL_LAYOUT = Object.freeze({
  id: 'v2-editorial-layout', label: '손글씨와 여백을 살린 구성',
  detail: '예식 일시를 먼저, 필름은 작게, 카카오톡 공유는 한 줄로. 현재 사진·문구·모션으로 적용해요.',
  changes: Object.freeze({spacing:'editorial',date:'compact',album:'film-compact',sharing:'airy'}),
});

export const PAPER_LAYOUT = Object.freeze({
  id: 'v2-paper-layout', label: '인쇄 초대장 · 정돈된 구성',
  detail: '종이 위에 직접 배치한 달력, 큰 사진 한 장, 간결한 길찾기와 방명록. 현재 색을 이어서 사용해요.',
  changes: Object.freeze({font:'print-serif',spacing:'stationery',date:'compact',
    album:'stack',sharing:'airy',divider:'none',navigation:'compact',gifting:'folded',
    order:Object.freeze(['invitation','wedding-day','gallery','location','our-story','accounts','guestbook'])}),
});

export function paperCopy(text) {
  return {
    invitation: '저희 두 사람, 결혼합니다.\n\n오래 기억하고 싶은 이 날에 함께해 주세요.',
    closing: '귀한 걸음으로 함께해 주셔서 고맙습니다.\n그날 반갑게 만나요.',
    ...text,
  };
}

export const V2_PRESETS = Object.freeze([
  preset('v2-balance', 'V2 · 우리다운 균형', '지금의 안개 블루와 손글씨. 사진첩 앞의 짧은 나비 선, 한 컷씩 넘기는 필름을 더했어요.', {album:'film',divider:'breath',motion:'signature',order:['invitation','wedding-day','location','gallery','our-story','accounts','guestbook']}),
  preset('v2-cafe', 'V2 · 작은 카페 초대', '영수증형 당일 안내 · 필름 사진첩 · 인화지에 담긴 축하. 공통 스크롤은 더하지 않아 담백해요.', {album:'film',wishes:'polaroid',dayPass:'receipt',extras:['day-pass'],cover:'curtain',motion:'signature',spacing:'compact',order:['invitation','wedding-day','location','day-pass','gallery','our-story','accounts','guestbook']}),
  preset('v2-comfort', 'V2 · 편안하게 읽는 초대', '또렷한 모던 글씨와 조금 큰 본문. 날짜와 오시는 길을 먼저, 스크롤 연출은 쉬어 가요.', {font:'modern',textSize:'comfortable',textScale:1.1,lineScale:1.1,album:'grid',albumColumns:'two',motion:'still',wishes:'notebook',calendarMark:'underline',order:['invitation','wedding-day','location','gallery','our-story','accounts','guestbook']}),
]);
