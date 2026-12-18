import {experienceDefaults,EXPERIENCE_LISTS} from './js/experience-config.mjs';
import {resolveDraftPhotos} from './js/content-draft.mjs';
import {sceneVisibility} from './model.mjs';

export const PANES={content:'내용',design:'디자인',motion:'모션',advanced:'고급'};
export function fieldPane(id){
  if(['petals','opening','bridge','celebration'].includes(id))return 'motion';
  if(['audioStyle','storyMode','passStyle','messageStyle'].includes(id))return 'design';
  if(['readable','personalized','dayMode','weather','walletApple','walletGoogle','afterEnabled','afterAt','afterText','kakaoKey','shareImage'].includes(id))return 'advanced';
  return 'content';
}
export function fieldVisible(id,values){
  if(id==='coverVideo')return values.coverMedia!=='photo';
  if(id==='voiceText')return Boolean(values.voice);
  if(['afterAt','afterText'].includes(id))return values.afterEnabled;
  return true;
}
// Empty repeater rows contain default selects; those are not authored content.
export function meaningfulRows(key,rows=[]){const fields=EXPERIENCE_LISTS[key]?.fields||[];return rows.filter(row=>fields.some(f=>!['select','checkbox','number'].includes(f.type)&&String(row[f.id]??'').trim()));}
export const SCENE_CATEGORIES={
  'day-pass':'안내','guest-guide':'안내',checklist:'안내',keepsake:'안내','busan-guide':'안내',
  promises:'우리 이야기','couple-notes':'우리 이야기','thank-you':'우리 이야기','couple-profile':'우리 이야기',
  'wedding-quiz':'참여·사진',playlist:'참여·사진','time-machine':'참여·사진'
};
export function reviewSnapshot(snapshot,photos=[]){
  const e=experienceDefaults(snapshot.content?.experience),v=e.values,visible=new Set(sceneVisibility(snapshot.composition,snapshot.content).visible.map(s=>s.id)),items=[];
  const add=(scene,text)=>{if(visible.has(scene))items.push({scene,text});};
  const list=(key)=>meaningfulRows(key,e.lists[key]);
  const photoIds=new Set(resolveDraftPhotos(snapshot.content,photos).map(p=>p.id));
  const mediaIds=new Set(e.media.map(m=>m.id));
  if(v.coverMedia!=='photo'&&!mediaIds.has(v.coverVideo))add('top','표지 영상이 연결되지 않아 사진으로 표시돼요.');
  if(v.coverPhoto&&!photoIds.has(v.coverPhoto))add('top','대표 사진을 다시 선택해 주세요.');
  if(v.storyMode==='perspective'&&(!v.groomStory||!v.brideStory))add('our-story','서로의 기억 중 비어 있는 문장을 채워 주세요.');
  if(v.storyMode==='chat'&&!list('dialogue').some(r=>r.text))add('our-story','대화 방식이지만 대화 내용이 비어 있어요.');
  if(!list('profiles').some(r=>r.question&&r.answer))add('couple-profile','인터뷰의 질문과 답변을 한 쌍 이상 적어 주세요.');
  if(!list('quizzes').some(r=>r.question&&r.a&&r.b))add('wedding-quiz','퀴즈 질문과 두 보기를 준비해 주세요.');
  if(!list('places').some(r=>r.name))add('busan-guide','추천할 장소를 한 곳 이상 적어 주세요.');
  if(!list('playlist').some(r=>r.title&&(mediaIds.has(r.audio)||r.url)))add('playlist','곡 이름과 미리 듣기 파일 또는 음원 링크를 연결해 주세요.');
  if(!photoIds.has(v.beforePhoto)||!photoIds.has(v.afterPhoto))add('time-machine','비교할 왼쪽·오른쪽 사진을 선택해 주세요.');
  if(v.afterEnabled&&(!v.afterAt||!v.afterText))add('closing','감사장 전환 시각과 인사말을 모두 준비해 주세요.');
  for(const [key,rows]of Object.entries(e.lists)){
    const spec=EXPERIENCE_LISTS[key];if(!spec||!visible.has(spec.group))continue;
    if(key==='dialogue'&&v.storyMode!=='chat'||key==='contacts'&&v.contactMode==='hide')continue;
    if(rows.length>meaningfulRows(key,rows).length)add(spec.group,`${spec.label}에 빈 항목이 있어요. 채우거나 제외해 주세요.`);
    if(key==='livePhotos'&&rows.some(r=>r.photo&&!mediaIds.has(r.video)))add('gallery','라이브 사진에 연결할 영상이 빠져 있어요.');
  }
  return items;
}
