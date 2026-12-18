import {experienceDefaults} from './js/experience-config.mjs';

const modes=[
 ['none','손글씨만','바로 표지를 보여줘요.'],
 ['wax','3D 봉투','봉인을 누르면 짧은 영상이 시작돼요.'],
 ['scratch','별 잇기','별 세 개를 눌러 초대장을 열어요.']
];
export const classic=c=>c.cover==='aperture'&&c.spacing==='stationery';
export const classicLook={
  palette:'paper-sage',font:'print-serif',cover:'aperture',spacing:'stationery',divider:'none',
  intro:'letter',date:'compact',calendarMark:'ring',album:'grid',albumColumns:'auto',albumRatio:'auto',
  sharing:'airy',navigation:'compact',gifting:'folded'
};
export function mountEditions({api,runtime,el,btn,showPhone,phone}){
  const q=s=>document.querySelector(s),form=q('#editor-content');
  const front=el('section','edition-front'),modesBox=el('section','edition-modes');
  const head=el('div','edition-head');
  const play=()=>{
    if(phone.matches)showPhone(true);
    api.previewFirst();
  };
  const playButton=btn('edition-replay','처음부터 보기 ↗',play);
  head.append(el('strong','','손글씨가 나오기 전에'),playButton);
  const choices=el('div','first-options');
  let busy=false;
  async function select(mode){
    if(busy)return;
    const {composition,currentContent}=api.read();
    if((currentContent.experience?.values.opening||'none')===mode){play();return;}
    busy=true;
    try{
      const experience=experienceDefaults(currentContent.experience);
      experience.values.opening=mode;
      await api.loadSnapshot({composition,content:{...currentContent,experience}});
      if(api.read().selectedKey==='opening')play();
    }catch(e){api.notify(e.message);}finally{busy=false;}
  }
  for(const [id,title,desc]of modes){
    const b=btn('first-choice','',()=>select(id));
    b.dataset.first=id;
    const art=el('span','first-symbol',id==='wax'?'':id==='scratch'?'✦  ✧  ✦':'We');
    art.setAttribute('aria-hidden','true');b.append(art,el('strong','',title),el('small','',desc));choices.append(b);
  }
  const tip=el('p','helper');
  modesBox.append(head,choices,tip);
  const chooseClassic=()=>{
    const {composition:c}=api.read();
    api.apply({...c,...classicLook});
    q('#preset-dialog').close();
    api.selectScene('top');play();
  };
  function classicTile(){
    const b=btn('classic-option','',chooseClassic);
    const sample=el('span','classic-sample'),pic=el('img');pic.alt='';sample.append(pic);
    const content=el('span');content.append(el('strong','','클래식 · 아치 초대장'),el('small','','아치형 표지와 가족 소개, 달력과 디데이, 세 컷과 두 컷이 이어지는 사진첩'));
    b.append(sample,content,el('i','','↗'));return b;
  }
  const preset=classicTile();
  const quiet=btn('classic-option quiet-option','',()=>{
    const {composition:c}=api.read();
    const order=c.order.filter(id=>id!=='gallery');
    order.splice(order.indexOf('wedding-day')+1,0,'gallery');
    api.apply({...c,...classicLook,spacing:'quiet',palette:'mist',font:'print-mixed',
      cover:'cinema',opening:'ink',calendarMark:'original',arrival:'unfold',order});
    q('#preset-dialog').close();
    api.selectScene('top');play();
  });
  const art=el('span','classic-sample'),image=el('img'),description=el('span');
  image.alt='';art.append(image);
  description.append(el('strong','','클래식 에디토리얼'),el('small','','문구와 사진을 유지하고 달력 다음에 화보형 사진첩을 배치해요.'));
  quiet.append(art,description,el('i','','↗'));
  const keep=btn('quiet-keep','현재 장면과 순서를 유지하고 스타일만 적용',()=>{
    api.apply({...api.read().composition,spacing:'quiet',palette:'mist',font:'print-mixed'},
      {demo:true,demoKey:'spacing'});
    q('#preset-dialog').close();
    api.notify('장면 순서와 내용을 유지했어요. 두 사람의 보관함에 저장할 수 있어요.');
  });
  q('#preset-dialog h2').after(quiet,keep,preset);
  const covers=[
    ['arch','클래식 아치','aperture','none','인쇄 여백과 아치형 사진'],
    ['full','시네마','cinema','none','화면 가득 차는 사진과 손글씨'],
    ['light','빛의 커튼','curtain','none','사진 위로 빛이 양옆으로 열려요'],
    ['window','열리는 창','aperture','none','사진이 창처럼 펼쳐져요'],
    ['pink','장미 시네마','cinema','rose','시네마 위에 장미 꽃잎'],
    ['snow','아이보리 커튼','curtain','ivory','빛의 커튼과 흰 꽃잎']
  ];
  const grid=el('div','cover-catalog'),guide=el('p','cover-caption');
  const label=el('div','cover-heading');
  label.append(el('strong','','표지 구성'),el('span','','사진과 이름 배치'));
  const layouts=[
    ['magazine','잡지형','큰 제호와 한 장의 사진, 아래에는 이름과 예식 정보.'],
    ['film','필름형','어두운 필름에 위아래로 이어지는 두 장면.'],
    ['type','타이포그래피형','두 사람의 이름을 앞에 두고 사진을 타원 안에 담아요.'],
    ['diptych','두 장 분할형','높이가 다른 두 사진을 나란히 담아요.']
  ];
  const prints=el('div','print-covers');
  for(const [id,name,copy]of layouts){
    const b=btn('print-cover','',()=>api.apply({...api.read().composition,cover:id},{demo:true,demoKey:'cover'}));
    b.dataset.layout=id;b.title=copy;
    const art=el('span','print-art'),img=el('img');
    img.alt='';art.setAttribute('aria-hidden','true');
    art.append(el('i','',id==='magazine'?'The Wedding':id==='type'?'':'Our Wedding'),img);
    if(id==='film'||id==='diptych')art.append(img.cloneNode());
    art.append(el('span','print-names'));
    b.append(art,el('strong','',name));prints.append(b);
  }
  const other=el('div','cover-heading');
  other.append(el('strong','','기존 표지'),el('span','','기본 4 · 꽃잎 2'));
  front.append(label,prints,guide,other,grid);
  async function chooseCover([id,title,cover,petals]){
    if(busy)return;
    const {composition:c,currentContent:d}=api.read();
    const spacing=id==='arch'?'stationery':id==='window'&&c.spacing==='stationery'?'balanced':c.spacing;
    const composition={...c,cover,spacing};
    const experience=experienceDefaults(d.experience);
    busy=true;
    try{
      if(experience.values.petals!==petals){
        experience.values.petals=petals;
        await api.loadSnapshot({composition,content:{...d,experience}});
        if(api.read().selectedKey==='cover')api.selectScene('top');
      }else api.apply(composition,{demo:true,demoKey:'cover'});
      if(c.spacing!==spacing)api.notify(title+' 표지에 맞춰 전체 여백을 '+(spacing==='stationery'?'인쇄 초대장':'기본')+'으로 바꿨어요.');
    }catch(e){api.notify(e.message);}finally{busy=false;}
  }
  for(const row of covers){
    const [id,title,,petals,detail]=row;
    const b=btn('cover-tile','',()=>chooseCover(row));
    b.dataset.layout=id;b.title=detail;
    const art=el('span','cover-art'),photo=el('img');
    photo.alt='';art.setAttribute('aria-hidden','true');
    art.append(photo,el('i','','We are getting married'),el('span','','성우  &  소희'));
    if(petals!=='none')for(let i=0;i<9;i++)art.append(el('b'));
    b.append(art,el('strong','',title));grid.append(b);
  }
  const calendar=el('section','edition-calendar');
  const chooseDate=mark=>api.apply({...api.read().composition,date:'compact',calendarMark:mark},{demo:true,demoKey:'date'});
  const dates=btn('classic-option date-option','',()=>chooseDate('ring'));
  const sample=el('span','paired-sample');
  sample.setAttribute('aria-hidden','true');
  const month=el('b'),day=el('strong');
  sample.append(month,day);
  const detail=el('span');
  detail.append(el('strong','','달력과 디데이'),el('small','','주말은 색으로 구분하고 예식일은 동그랗게 표시해요. 남은 시간까지 한눈에 볼 수 있어요.'));
  dates.append(sample,detail,el('i','','↗'));
  const plain=btn('edition-replay','기본 한 장 달력으로',()=>chooseDate('original'));
  calendar.append(dates,plain);
  form.prepend(front,modesBox,calendar);
  const stop=()=>q('#invitation-preview').contentWindow?.postMessage({type:'studio-v3:stop-opening'},location.origin);
  const toolbar=q('#replay-scene'),replay=toolbar.onclick;
  toolbar.onclick=event=>api.read().selectedKey==='opening'?play():replay.call(toolbar,event);
  q('.return-edit').addEventListener('click',stop);
  q('.collapse').addEventListener('click',stop);
  function update(){
    const {composition:c,selectedKey:key,currentContent}=api.read();
    const kind=currentContent.experience?.values?.opening||'none';
    const mode=modes.find(m=>m[0]===kind)||modes[0];
    const row=id=>q('#scene-list [data-scene="'+id+'"] .open-row small');
    const petals=currentContent.experience?.values.petals||'none';
    const page=layouts.find(x=>x[0]===c.cover);
    const layout=page?c.cover:classic(c)?'arch':c.cover==='aperture'?'window':c.cover==='curtain'?(petals==='ivory'?'snow':'light'):(petals==='rose'?'pink':'full');
    const chosen=covers.find(x=>x[0]===layout);
    const suffix=petals!==(chosen?.[3]||'none')?(petals==='rose'?' · 장미':' · 아이보리'):'';
    if(row('top'))row('top').textContent=(page||chosen)[1]+suffix;
    for(const b of [...grid.children,...prints.children])b.setAttribute('aria-pressed',String(b.dataset.layout===layout));
    guide.textContent=(page?page[2]:chosen[4])+suffix;
    if(['film','diptych'].includes(layout))guide.textContent+=' 대표 사진과 겹치지 않는 사진첩 첫 컷을 함께 써요. 한 장이면 한 컷만 보여요.';
    if(c.motion==='still'||matchMedia('(prefers-reduced-motion:reduce)').matches)guide.textContent+=' · 움직임 끄기 적용 중';
    grid.style.setProperty('--photo-preview',c.photoTone==='mono'?'grayscale(1)':c.photoTone==='soft'?'brightness(1.08) saturate(.8)':'none');
    const paired=c.date==='compact'&&c.calendarMark==='ring';
    if(row('wedding-day')&&paired)row('wedding-day').textContent='달력과 디데이';
    calendar.hidden=key!=='date'&&key!=='calendarMark';
    const [,mm,dd]=(currentContent.experience?.values.weddingDate||'2027-03-06').split('-');
    month.textContent=Number(mm)+'월';day.textContent=Number(dd);
    dates.setAttribute('aria-pressed',String(paired));plain.hidden=!paired;
    const compact=q('[data-choice=date][data-value=compact]');
    if(compact){
      compact.setAttribute('aria-pressed',String(c.date==='compact'&&!paired));
      compact.onclick=()=>chooseDate('original');
    }
    const ring=q('[data-choice=calendarMark][data-value=ring]');
    if(ring){
      ring.querySelector(':scope > strong').textContent=c.date==='compact'?'달력과 디데이':'가느다란 동그라미';
      ring.querySelector(':scope > small').textContent=c.date==='compact'?'예식일을 채운 원으로 표시하고 남은 시간을 달력에 담아요.':'가는 테두리로 예식일을 둘러요.';
    }
    if(row('opening')&&kind!=='none')row('opening').textContent=mode[1]+' · 손글씨';
    front.hidden=key!=='cover';modesBox.hidden=key!=='opening';
    for(const b of choices.children)b.setAttribute('aria-pressed',String(kind===b.dataset.first));
    quiet.setAttribute('aria-pressed',String(c.spacing==='quiet'&&c.album==='grid'&&c.date==='compact'&&c.cover==='cinema'));
    preset.setAttribute('aria-pressed',String(classic(c)));
    tip.textContent=matchMedia('(prefers-reduced-motion:reduce)').matches||c.motion==='still'
      ?'동작 줄이기나 스크롤 움직임 끄기를 사용하면 추가 오프닝은 생략돼요.'
      :kind==='wax'?'성우와 소희의 3월 6일을 새긴 무음 영상이에요. 이름이나 날짜가 달라지면 변경한 문구로 열려요.'
      :'하객은 바로 건너뛸 수 있어요. 이어서 보여줄 손글씨를 아래에서 고르세요.';
  }
  function updatePhoto(){
    const {currentContent:d}=api.read();
    const find=id=>d.photos.find(p=>p.id===id)||runtime.photos.find(p=>p.id===id);
    const p=find(d.experience?.values?.coverPhoto)||find(d.albumOrder?.[0])||runtime.photos[0];
    const pair=(d.albumOrder?.map(find)||runtime.photos).find(x=>x&&x.id!==p?.id&&x.src!==p?.src);
    prints.style.setProperty('--photo-preview',grid.style.getPropertyValue('--photo-preview'));
    for(const b of [...grid.children,...prints.children,preset,quiet]){
      const img=b.querySelector('img');
      if(p&&img.getAttribute('src')!==(p.thumb||p.src))img.src=p.thumb||p.src;
      img.style.objectPosition=(d.experience?.values.coverX??50)+'% '+(d.experience?.values.coverY??50)+'%';
      const second=b.querySelector('img+img');
      if(second){
        b.classList.toggle('one-shot',!pair);
        if(pair)second.src=pair.thumb||pair.src;
        else second.removeAttribute('src');
      }
      const names=b.querySelector('.cover-art span,.print-names');
      if(names)names.textContent=(d.text.groom||'성우')+'  &  '+(d.text.bride||'소희');
    }
  }
  updatePhoto();
  document.addEventListener('studio-v2:selection',()=>{stop();update();});
  document.addEventListener('studio-v2:change',()=>{update();updatePhoto();});
  return {update};
}
