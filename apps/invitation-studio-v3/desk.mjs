import {CHOICES} from './js/composition.mjs';
import {APPEARANCE_PALETTES as colors,APPEARANCE_FONTS as fonts} from './js/appearance.mjs';
import {CONTENT_CLOUD_BYTES,CONTENT_FIELDS,resolveDraftPhotos,draftDefaults} from './js/content-draft.mjs';
import {EXPERIENCE_FIELDS,EXPERIENCE_LISTS} from './js/experience-config.mjs';

const q=s=>document.querySelector(s);
const paths={
 search:'M18 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 5 6',
 tick:'M5 12l5 5 9-10',undo:'M4 11h10a6 6 0 0 1 0 12M10 5l-6 6 6 6',
 redo:'M20 11H10a6 6 0 0 0 0 12M14 5l6 6-6 6',
 book:'M3 5q4-2 9 1 5-3 9-1v14q-5-2-9 1-5-3-9-1V5Zm9 1v14',
 check:'M21 11v1a9 9 0 1 1-6-8M8 11l4 4 9-11',
 preset:'M12 3q1 8 9 9-8 1-9 9-1-8-9-9 8-1 9-9Zm7-1v5m-2.5-2.5h5',
 desktop:'M3 4h18v13H3zM12 17v3m-4 0h8',
 phone:'M8 2h8q2 0 2 2v16q0 2-2 2H8q-2 0-2-2V4q0-2 2-2Zm3 17h2',
 play:'M9 3a9 9 0 1 1-6 9m0-8v5h5M10 8l6 4-6 4Z',
 expand:'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5',
 drag:'M8 5h.1M16 5h.1M8 12h.1M16 12h.1M8 19h.1M16 19h.1',
 storage:'M4 5h16l2 9v5H2v-5Zm-2 9h6l1 2h6l1-2h6',
 music:'M8 17V5l12-2v12M8 8l12-2M8 17a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0m12-2a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0',
 cloud:'M7 18H6A4.5 4.5 0 0 1 5 9a7 7 0 0 1 14 1 4 4 0 0 1-1 8h-1M12 21V11m-4 4 4-4 4 4',
 brand:'M2 8l10 8 10-8v12H2V8Zm0 0 5-3m15 3-5-3M12 11C2 4 11 0 12 5c1-5 10-1 0 6ZM2 20l7-6m13 6-7-6'
};
const tones=['paper-white','paper','paper-rose','rose','lilac','paper-sage','mist','azure','midnight','mono'];
const themes={mist:'블루', 'paper-sage':'세이지','paper-rose':'로즈','paper-white':'먹색',match:'청첩장에 맞춤'};
const copy={
 invitation:[
 ['두 사람의 이야기','커피 한 잔을 사이에 두고 처음 만난 저희가\n이제 매일 아침을 함께 맞이하려 합니다.\n\n저희가 부부가 되는 날,\n함께 웃어 주시면 기쁘겠습니다.'],
 ['짧은 초대','저희 두 사람, 결혼합니다.\n가장 먼저 이 소식을 전하고 싶은\n소중한 분들을 초대합니다.'],
 ['다정한 인사','좋아하는 사람들과 한자리에 모여\n우리의 시작을 함께 기억하고 싶어요.\n부디 오셔서 기쁨을 나눠 주세요.']
 ],
 closing:[
 ['감사 인사','저희 두 사람의 시작을 함께해 주셔서\n진심으로 고맙습니다.'],
 ['짧은 인사','그날, 반가운 얼굴로 만나요.'],
 ['두 사람의 약속','함께 웃는 날이 많은 부부로 살겠습니다.\n보내주신 마음, 오래 기억할게요.']
 ]
};
export function mountDesk({api,runtime,pretty,globalLabels,el,btn,icon,openSection}){
 const mark=k=>{const svg=icon(k);svg.classList.add('desk-icon');svg.querySelector('path').setAttribute('d',paths[k]);return svg;};
 const addIcon=(s,k,only=false)=>{const b=q(s);if(only){b.title=b.getAttribute('aria-label')||b.textContent;b.setAttribute('aria-label',b.title);b.replaceChildren();}b.prepend(mark(k));};
 const word=q('.wordmark');word.prepend(mark('brand'));
 addIcon('#undo','undo',true);addIcon('#redo','redo',true);
 addIcon('#open-library','book');addIcon('#open-presets','preset');
 addIcon('[data-width=mobile]','phone');addIcon('[data-width=wide]','desktop');
 addIcon('#replay-scene','play',true);addIcon('.save-copy','storage');
 q('.preview-tools').prepend(el('strong','device-label','미리보기'));
 q('.preview-actions .utilities summary').textContent='•••';
 q('.utilities summary').setAttribute('aria-label','더 보기');q('.utilities summary').title='더 보기';
 queueMicrotask(()=>{if(q('.editor-save .cloud-trigger'))addIcon('.editor-save .cloud-trigger','cloud');});
 // Studio colors are device preferences. Only guest swatches change the invitation.
 const themeKey='sungso_studio_v3_desk_tone';
 let tone='paper-sage';
 try{const value=localStorage.getItem(themeKey);if(Object.hasOwn(themes,value))tone=value;}catch{}
 const menu=el('details','desk-colors'),label=el('summary','','작업실 색상'),choices=el('div','color-menu');
 menu.append(label,choices);q('.utilities').before(menu);
 function paintTheme(c){
   const p=colors[tone==='match'?c.palette:tone];
   for(const [k,v] of Object.entries({ink:p.ink,link:p.accent,soft:p.soft,muted:p.muted,outer:p.outer,night:p.night,tint:p.tint}))document.body.style.setProperty('--desk-'+k,v);
   for(const b of choices.querySelectorAll('button'))b.setAttribute('aria-pressed',String(tone===b.dataset.tone));
 }
 label.title='작업실 색상';label.setAttribute('aria-label','작업실 색상');label.replaceChildren(el('i'));
 choices.append(el('strong','','작업실 색상'),el('p','','이 기기의 편집 화면에만 적용돼요.'));
 for(const [id,text] of Object.entries(themes)){
   const b=btn('',text,()=>{tone=id;paintTheme(api.read().composition);menu.open=false;try{localStorage.setItem(themeKey,tone);}catch{}});
   b.dataset.tone=id;const dot=el('i');dot.style.background=colors[id]?.accent||'conic-gradient('+tones.map(i=>colors[i].accent).join(',')+')';b.prepend(dot);choices.append(b);
 }
 document.addEventListener('click',e=>{if(!menu.contains(e.target))menu.open=false;});
 const swatches=el('div','swatches');swatches.setAttribute('aria-label','청첩장 색감');swatches.setAttribute('role','group');
 const palette=q('.style-chip');q('.summary-row').append(palette);palette.append(icon('arrow'));
 q('.summary-row').after(swatches);
 for(const id of tones){
   const option=CHOICES.palette.find(p=>p.id===id),p=colors[id];
   const b=btn('swatch','',()=>{
     if(api.read().composition.palette!==id)api.apply({...api.read().composition,palette:id},{demo:true,demoKey:'palette'});
   });
   b.title=option.label;b.dataset.tone=id;b.setAttribute('aria-label',option.label);
   b.style.setProperty('--hue',p.accent);b.style.setProperty('--light',p.tint);b.append(mark('tick'));swatches.append(b);
 }
 // Apply a coordinated look without replacing scene choices, order or the content draft.
 const sets=el('div','mood-sets');
 const looks=[
   ['숲의 편지','paper-sage','letter','original','balanced','세이지 · 단정한 편지'],
   ['흑백 인쇄','paper-white','print-serif','mono','stationery','먹색 · 인쇄 명조'],
   ['로즈 필름','paper-rose','gowun','soft','airy','로즈 · 고운바탕'],
   ['블루 아워','azure','print-mixed','original','editorial','블루 · 명조와 고딕']
 ];
 for(const [name,palette,font,photoTone,spacing,hint] of looks){
   const b=btn('', '',()=>{
     api.apply({...api.read().composition,palette,font,photoTone,spacing},{demo:true,demoKey:'palette'});
     q('#preset-dialog').close();
     api.notify(name+' 스타일을 적용했어요. 장면과 내용은 그대로예요.');
   });
   const sample=el('img');sample.alt='';sample.loading='lazy';sample.src=runtime.photos[0].thumb;
   sample.style.filter=photoTone==='mono'?'grayscale(1)':photoTone==='soft'?'brightness(1.14) saturate(.74)':'none';
   b.style.background=colors[palette].soft;b.style.color=colors[palette].ink;
   const title=el('strong','',name);
   title.style.fontFamily=fonts[font].title+',serif';title.style.fontWeight=fonts[font].titleWeight;
   b.append(sample,title,el('small','',hint));sets.append(b);
 }
 q('#presets').before(el('h3','','스타일만 바꾸기'),el('p','helper','장면과 순서는 그대로 두고 색감, 글꼴, 사진 톤, 여백을 맞춰요.'),sets,el('h3','','전체 조합 고르기'));
 // Find settings even when their parent scene is collapsed.
 const find=el('dialog','finder'),query=el('input'),results=el('div','search-items');
 find.setAttribute('aria-label','설정 찾기');query.type='search';query.placeholder='사진, 인사말, 꽃잎, 주차 안내…';query.setAttribute('aria-label','설정 검색');
 const close=btn('','닫기',()=>find.close()),head=el('div','search-head');head.append(mark('search'),query,close);find.append(head,results);document.body.append(find);
 const trigger=btn('open-find','설정 찾기',()=>{api.stopDemo();query.value='';search();find.showModal();query.focus();});
 trigger.prepend(mark('search'));trigger.append(el('kbd','','Ctrl K'));
 q('.jump').before(trigger);
 function navigate(id,selector){
   openSection(id);
   if(!selector)return;
   const n=q('#editor-content '+(selector==='[data-field=opening]'?'.edition-modes':selector));if(!n){api.notify('장면의 표시 방식부터 확인해 주세요.');return;}
   if(n.closest('[data-pane=advanced]')&&!q('.inspector.expanded'))q('.advanced-toggle').click();
   if(n.closest('[data-field=coverPhoto],[data-field=coverX],[data-field=coverY]')&&!q('.inspector.choosing'))q('.cover-link').click();
   const group=n.closest('details');if(group)group.open=true;
   if(n.closest('[hidden]')){api.notify('관련 기능을 먼저 켜면 이 설정이 열려요.');return;}
   n.scrollIntoView({block:'center',behavior:'instant'});
   const focus=n.matches('input,textarea,button')?n:[...n.querySelectorAll('summary,input,textarea,select,button')].find(t=>!t.disabled&&t.getClientRects().length);
   focus?.focus({preventScroll:true});
   if(!matchMedia('(prefers-reduced-motion:reduce)').matches)n.animate([{backgroundColor:'var(--desk-tint)'},{backgroundColor:'transparent'}],{duration:1200});
 }
 function search(){
   const filter=query.value.trim().replaceAll(' ','').toLowerCase(),all=api.visibleScenes();
   const dest=[];
   const item=(id,title,field='',extra='')=>{const scene=all.find(s=>s.id===id);if(scene||globalLabels[id])dest.push({id,title,field,extra,group:scene?pretty[id]||scene.label:'전체 스타일'});};
   if(!filter){
     item('top','대표 사진 변경','[data-field=coverPhoto]');item('invitation','초대 문구','[name=invitation]');
     item('wedding-day','예식 날짜와 시간','[data-field=weddingDate]');item('gallery','사진 추가와 순서','.content-photo-add');
     item('accounts','계좌 등록과 순서','.studio-accounts');item('closing','공유 카드','.share-design');
   }else{
     for(const f of EXPERIENCE_FIELDS)if(f.group!=='internal'){
       const dependencies={coverVideo:'coverMedia',voiceText:'voice',afterAt:'afterEnabled',afterText:'afterEnabled'};
       const v=api.read().currentContent.experience?.values||{};
       const key=dependencies[f.id]&&(!v[dependencies[f.id]]||v[dependencies[f.id]]==='photo')?dependencies[f.id]:f.id;
       item(f.group,f.label.split(' (')[0],'[data-field='+key+']', (f.labels||[]).join(' '));
     }
     for(const f of CONTENT_FIELDS)item(f.section,f.label,'[name='+f.id+']');
     for(const [key,f] of Object.entries(EXPERIENCE_LISTS))item(f.group,f.label,key==='contacts'?'[data-field=contactMode]':key==='dialogue'?'[data-field=storyMode]':'[data-list='+key+']');
     item('top','클래식 아치 초대장','.edition-front','바른손 테마');
     item('opening','3D 봉투 · 별 잇기','.edition-modes','게임 손글씨 입체 오프닝 실링');
     item('accounts','계좌 등록과 순서','.studio-accounts','복사 은행');item('closing','카카오톡과 URL 공유','.share-design','카톡 대표 이미지');
     item('gallery','사진 자르기와 회전','.content-photo-list','편집');item('top','표지 사진 구도','[data-field=coverPhoto]','첫사진');
   }
   for(const s of all)item(s.id,pretty[s.id]||s.label,'',s.label);
   for(const [id,title] of Object.entries(globalLabels))item(id,title,'',(CHOICES[id]||[]).map(c=>c.label).join(' ')+(id==='motion'?'애니메이션 속도 강도':id==='font'?'글씨체 폰트':''));
   results.replaceChildren();
   for(const v of dest){
     if(![v.title,v.extra,v.group].some(s=>s.toLowerCase().replaceAll(' ','').includes(filter)))continue;
     const b=btn('',v.title,()=>{find.close();navigate(v.id,v.field);});b.append(el('small','',v.title===v.group?'장면 열기':v.group));results.append(b);
   }
   if(!results.children.length)results.append(el('p','','표시 중인 장면에서 찾지 못했어요. 숨김 목록과 장면 추가도 확인해 보세요.'));
   results.scrollTop=0;
 }
 query.oninput=search;
 find.onkeydown=e=>{if(e.isComposing)return;
   if(e.key==='Enter'&&e.target===query){e.preventDefault();results.querySelector('button')?.click();}
   if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();const rows=[query,...results.querySelectorAll('button')];rows[(rows.indexOf(e.target)+(e.key==='ArrowUp'?-1:1)+rows.length)%rows.length].focus();}
 };
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape')menu.open=false;
   if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&!q('dialog[open]')){e.preventDefault();trigger.click();}
 });
 // Suggestions replace a single draft field, and participate in the shared undo history.
 for(const [key,pairs] of Object.entries(copy)){
   const input=q('#content-editor [name='+key+']');
   const examples=el('details','word-list');examples.append(el('summary','',key==='closing'?'마지막 인사 예시':'초대 문구 예시'));
   for(const [title,text] of pairs){
     const use=btn('',title,async()=>{
       const {composition,currentContent}=api.read();
       if(currentContent.text[key]&&currentContent.text[key]!==text&&!confirm('작성한 문구를 이 예시로 바꿀까요?'))return;
       try{await api.loadSnapshot({composition,content:{...currentContent,text:{...currentContent.text,[key]:text}}});examples.open=false;input.focus();}catch(e){api.notify(e.message);}
     });use.append(el('small','',text));examples.append(use);
   }
   input.closest('.content-field').before(examples);
 }
 const review=q('#review-project'),oldReview=review.onclick;
 const audit=btn('audit-open','공개 전 확인',()=>review.click());audit.prepend(mark('check'));
 const badge=el('span');audit.append(badge);q('#open-library').after(audit);
 review.hidden=true;audit.title='공개 전 확인';q('#open-presets').title='추천 조합';
 const updateBadge=()=>{const count=Number(review.dataset.count)||0;badge.hidden=!count;badge.textContent=count;};
 new MutationObserver(updateBadge).observe(review,{attributes:true,attributeFilter:['data-count']});
 updateBadge();
 review.onclick=()=>{
   oldReview();
   const v=api.read().currentContent,values=v.experience?.values||{},defaults=draftDefaults(runtime);
   const checks=el('div','summary-checks'),list=q('#review-list');q('.summary-checks')?.remove();
   const entries=[
     ['invitation','두 사람',[v.text.groom||defaults.groom,v.text.bride||defaults.bride].join(' · ')],
     ['wedding-day','예식 일정',(values.weddingDate||runtime.wedding.startsAt.slice(0,10))+'  '+(values.weddingTime||runtime.wedding.startsAt.slice(11,16))],
     ['location','장소',[values.venue||runtime.wedding.venue,values.room||runtime.wedding.room].join(' ')],
     ['gallery','사진첩',resolveDraftPhotos(v,runtime.photos).length+'장'],
     ['closing','공유 카드',values.shareImage?'직접 지정한 이미지':'기본 이미지']
   ];
   for(const [id,text,value] of entries){
     const b=btn('',text,()=>{q('#review-dialog').close();navigate(id,id==='closing'?'.share-design':'');});
     b.disabled=!api.visibleScenes().some(s=>s.id===id);b.append(el('strong','',b.disabled?'숨김':value),icon('arrow'));checks.append(b);
   }
   const bytes=new TextEncoder().encode(JSON.stringify(v)).length;
   checks.append(el('p','', '문구·사진·영상 약 '+(bytes/1048576).toFixed(2)+' MB / '+(CONTENT_CLOUD_BYTES/1048576)+' MB'+(bytes>CONTENT_CLOUD_BYTES?' · 공동 저장 전에 용량을 줄여 주세요.':'')));
   list.before(checks);
 };
 function changed(){
   const {currentContent}=api.read(),v=currentContent.experience?.values||{};
   const lookup=id=>currentContent.photos.find(p=>p.id===id)||runtime.photos.find(p=>p.id===id);
   const cover=lookup(v.coverPhoto)||lookup(currentContent.albumOrder?.[0])||runtime.photos[0];
   const b=q('[data-scene=top] .open-row');
   if(cover)for(const sample of sets.querySelectorAll('img'))if(sample.getAttribute('src')!==(cover.thumb||cover.src))sample.src=cover.thumb||cover.src;
   if(b&&cover){let img=b.querySelector('img');if(!img){img=el('img');img.alt='';b.prepend(img);}const src=cover.thumb||cover.src;if(img.getAttribute('src')!==src)img.src=src;}
 }
 function update(){
   const {composition:c}=api.read();paintTheme(c);
   for(const b of swatches.children)b.setAttribute('aria-pressed',String(b.dataset.tone===c.palette));
   for(const grip of document.querySelectorAll('.grip:not(:has(svg))'))grip.replaceChildren(mark('drag'));
   changed();
 }
 return {update,changed};
}
