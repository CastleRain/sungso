import {SCENARIOS,applyScenario} from './scenarios.mjs';
import {experienceDefaults} from './js/experience-config.mjs';
import {meaningfulRows,SCENE_CATEGORIES} from './editor-guidance.mjs';

// Compose existing, server-validated guest widgets. No additional guest permissions.
export const packs=[
  {id:'cafe-poll',section:'wedding-quiz',title:'우리의 카페 투표',detail:'아메리카노와 라테 중 하객의 선택을 모아요.',composition:{quizStyle:'balance'},lists:{quizzes:[
    {question:'두 사람과 커피 한 잔, 어떤 걸로 드릴까요?',a:'아메리카노',b:'카페라테',answer:'balance',story:'우리도 커피숍에서 처음 만났어요. 다음엔 같이 마셔요!',photo:'$photo1'},
    {question:'커피 한 잔에 어울리는 건?',a:'갓 구운 빵',b:'달콤한 케이크',answer:'balance',story:'오늘도 두고두고 생각날 만큼 달콤한 하루였으면 해요.',photo:'$photo2'}
  ]}},
  {id:'our-issue',section:'couple-profile',title:'두 사람의 작은 잡지',detail:'두 장의 사진과 짧은 인터뷰를 한 지면에 담아요.',composition:{profileStyle:'magazine'},lists:{profiles:[
    {side:'bride',question:'처음 만난 장소는?',answer:'소개로 만난 커피숍이요. 처음엔 마주 앉았는데, 이제는 나란히 걸어가네요.',photo:'$photo1'},
    {side:'groom',question:'어느 순간 결혼을 생각했어요?',answer:'소희가 카페를 꾸려 가는 모습을 봤을 때요. 이 사람이랑은 뭘 해도 되겠다 싶었어요.',photo:'$photo2'}
  ]}},
  {id:'after-walk',section:'busan-guide',title:'예식 뒤, 부산 산책',detail:'바다와 공원 두 코스를 지도 링크와 함께 소개해요.',composition:{busanStyle:'list'},lists:{places:[
    {name:'바다를 보고 싶다면 · 광안리해수욕장',description:'바닷가를 따라 걷다가 광안대교를 배경으로 한 컷 남겨 보세요.',url:'https://map.naver.com/p/search/'+encodeURIComponent('광안리해수욕장')},
    {name:'나무 그늘을 따라 · 부산시민공원',description:'여유롭게 이야기 나누며 산책하고 싶을 때 추천해요.',url:'https://map.naver.com/p/search/'+encodeURIComponent('부산시민공원')}
  ]}}
];

const samples={
  'day-pass':['예식 날짜와 시간','예식장 · 층 · 홀','길찾기와 일정 저장'],
  'guest-guide':['지하철과 자가용 안내','입력한 주차·식사 정보'],
  'day-checklist':['예식 일정 확인','오는 길 확인','하객이 항목별로 체크해요.'],
  keepsake:['두 사람의 이름과 예식 일시','이미지 또는 일정으로 간직해요.'],
  promises:['함께 지키고 싶은 약속','한 줄씩 읽거나 넘겨 볼 수 있어요.'],
  'couple-notes':['성우가 소희에게','소희가 성우에게','한 문장씩 마음을 전해요.'],
  'thank-you':['함께해 주셔서 고맙습니다.','마지막에 짧은 인사를 남겨요.'],
  'time-machine':['예전 사진  /  지금 사진','손으로 밀어 두 장을 비교해요.'],
  playlist:['곡 제목과 가수','미리 듣기 또는 음악 링크']
};
export function withPreview(button,id,recipe){
  const box=document.createElement('div'),info=document.createElement('details'),summary=document.createElement('summary');
  box.className='sample-choice';
  summary.textContent='구성 미리보기';
  summary.setAttribute('aria-label',button.querySelector('strong').textContent+' 구성 미리보기');
  info.append(summary);
  const data=recipe?.lists,quiz=data?.quizzes?.[0],profile=data?.profiles?.[0];
  const lines=quiz?[quiz.question,quiz.a+'  /  '+quiz.b]:
    profile?[profile.question,profile.answer]:
    data?.places?.length?data.places.map(p=>p.name):
    samples[id]||[recipe?.title,recipe?.detail];
  for(const value of lines.filter(Boolean)){
    const line=document.createElement('p');line.textContent=value;info.append(line);
  }
  box.append(button,info);
  return box;
}

export function mountPacks({getSnapshot,loadSnapshot,selectScene,notify,photos}){
  SCENE_CATEGORIES['day-checklist']='안내';
  SCENARIOS.push(...packs);
  const $=id=>document.getElementById(id);
  const box=document.createElement('section'),buttons=document.createElement('div');
  box.className='v3-packs';
  const title=document.createElement('h3');title.textContent='문구까지 담은 추천 콘텐츠';
  box.append(title,buttons);$('extra-filters').after(box);
  const info=$('add-dialog').querySelector('h2');
  info.textContent='콘텐츠 추가';
  info.nextElementSibling.textContent='구성을 먼저 살펴보세요. 제목을 누르면 현재 장면 다음에 추가됩니다.';
  let busy=false;
  for(const pack of packs){
    const button=document.createElement('button');
    button.type='button';button.dataset.pack=pack.id;
    const label=document.createElement('strong'),text=document.createElement('small'),img=document.createElement('img');
    label.textContent=pack.title;text.textContent=pack.detail;img.alt='';
    const p=photos[[1,0,5][buttons.children.length]]||photos[0];
    if(p)img.src=new URL(p.thumb||p.src,new URL('./preview/',location.href));
    button.append(img,label,text);buttons.append(withPreview(button,pack.section,pack));
    button.onclick=async()=>{
      if(busy)return;
      const source=getSnapshot(),c=source.composition,section=pack.section;
      const exp=experienceDefaults(source.content.experience);
      const key=Object.keys(pack.lists)[0],rows=exp.lists[key]||[];
      if(meaningfulRows(key,rows).length||rows.some(r=>Object.entries(r).some(([k,v])=>!['side','answer'].includes(k)&&v))){
        notify('이 장면에 작성한 내용이 있어요. 기존 내용을 유지했어요.');
        return;
      }
      const order=[...c.order],extras=[...c.extras];
      if(!extras.includes(section)){
        extras.push(section);
        const active=document.querySelector('#scene-list .selected')?.dataset.scene;
        const index=order.indexOf(active);
        order.splice(index>=0?index+1:['top','opening'].includes(active)?0:order.length,0,section);
      }
      exp.values.hiddenScenes=(exp.values.hiddenScenes||'').split(',').filter(s=>s&&s!==section).join(',');
      const next=applyScenario({composition:{...c,order,extras},content:{...source.content,experience:exp}},pack.id,photos);
      busy=true;
      try{
        await loadSnapshot(next);$('add-dialog').close();selectScene(section);
        notify('예시를 넣었어요. 문구와 사진을 확인한 뒤 공개해 주세요.');
      }catch(e){notify(e.message);}finally{busy=false;}
    };
  }
  return category=>{
    const query=$('extra-search').value.trim(),s=getSnapshot(),exp=experienceDefaults(s.content.experience);
    for(const [i,item] of [...buttons.children].entries()){
      const b=item.querySelector('button');
      const pack=packs[i],key=Object.keys(pack.lists)[0];
      item.hidden=(category!=='전체'&&category!==SCENE_CATEGORIES[pack.section])||!(pack.title+pack.detail).includes(query);
      const exists=s.composition.extras.includes(pack.section)||meaningfulRows(key,exp.lists[key]).length>0;
      b.disabled=exists;
      b.querySelector('small').textContent=exists?'이미 추가한 장면이에요. 해당 장면에서 편집해 주세요.':pack.detail;
    }
    box.hidden=![...buttons.children].some(b=>!b.hidden);
  };
}
