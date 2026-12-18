import {GLOBAL_KEYS,sceneVisibility} from './model.mjs';
import {APPEARANCE_PALETTES} from './js/appearance.mjs';
import {CHOICES} from './js/composition.mjs';
import {createContentStore,resolveDraftPhotos} from './js/content-draft.mjs';
import {weddingShareFeed} from './js/expanded-social.mjs';
import config from './runtime.mjs';
import {mountPhotos} from './photos.mjs';
import {mountDesk} from './desk.mjs';
import {mountEditions} from './editions.mjs';

// Published photos in the build are relative to the preview, not the editor.
const studioAsset=url=>url?.startsWith('../')?new URL(url,new URL('./preview/',location.href)).href:url;
const runtime={...config,photos:config.photos.map(p=>({...p,src:studioAsset(p.src),thumb:studioAsset(p.thumb)}))};

const $=id=>document.getElementById(id);
const q=s=>document.querySelector(s);
const el=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls||'';if(text)n.textContent=text;return n;};
const btn=(cls,text,click)=>{const b=el('button',cls,text);b.type='button';b.onclick=click;return b;};
const glyphs={
 cover:'M3 4h18v16H3z M3 16l6-6 5 5 3-3 4 4 M15 8h.5',
 opening:'M3 21l5-1L21 7l-4-4L4 16z M14 6l4 4M3 21h17',
 intro:'M3 6h18v13H3z M3 6l9 7 9-7',
 date:'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M9 15h1m4 0h1',
 album:'M6 3h15v15H6z M3 7v14h14 M6 15l5-5 4 4 2-2 4 4 M16 7h.5',
 arrival:'M12 22S4 14 4 9a8 8 0 0 1 16 0c0 5-8 13-8 13z M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 story:'M12 21 4 13C-3 5 7-1 12 7 17-1 27 5 20 13Z',
 wishes:'M4 4h16v13H10l-6 4zM8 9h8M8 13h5',
 gifting:'M4 9h16v12H4zM2 6h20v3H2zM12 6v15M12 6C3 6 7-3 12 6c9 0 5-9 0 0',
 navigation:'M3 6h18M3 12h18M3 18h18',
 ending:'M12 3v12m-5-7 5-5 5 5M4 12v9h16v-9',
 extra:'M12 2q1 9 10 10-9 1-10 10-1-9-10-10 9-1 10-10Z',
 back:'M14 6l-6 6 6 6',arrow:'M6 9l6 6 6-6',
};
function icon(key){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
 const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',glyphs[key]||glyphs.extra);svg.append(p);
 return svg;
}
const pretty={top:'표지 디자인',opening:'오프닝',invitation:'인사말 · 가족 소개','wedding-day':'예식 일정',gallery:'사진첩',location:'오시는 길',accounts:'마음 전하실 곳',guestbook:'방명록',closing:'마지막 인사 · 공유',navigation:'빠른 메뉴'};
const globalLabels={palette:'색감',font:'서체',textSize:'글자 크기',spacing:'여백',motion:'스크롤',photoTone:'사진 톤'};
const selected=(c,key)=>CHOICES[key]?.find(x=>x.id===c[key])?.label||'';

export function mountWorkspace(api){
 const rail=q('.scene-rail'),list=$('scene-list'),ins=q('.inspector');
 const phone=matchMedia('(max-width:740px)');
 const pane=el('div','edit-scroll'),bar=el('div','editor-bar'),foot=el('div','editor-save');
 const summary=el('div','summary-row'),style=el('section','v3-style'),chips=el('div','style-chips');
 let opened='',align=false,cloud,replies,loaded=false,hiding=false;
 ins.hidden=true;
 const byId=new Map();
 ins.id='studio-settings';
 rail.setAttribute('aria-label','청첩장 편집');
 q('.workbench').append(rail);
 const title=el('h1','','청첩장 편집');
 const collapse=btn('collapse','모두 접기',()=>{opened='';api.stopDemo();render();pane.scrollTop=0;});
 bar.append(title,collapse);
 const more=el('details','utilities'),tools=el('div','utility-items');
 more.append(el('summary','','더 보기'),tools);
 const exportView=$('open-preview');
 exportView.textContent='디자인만 새 창 ↗';
 $('share').textContent='디자인 링크 복사';
 tools.append($('review-project'),$('share'),exportView,$('pin-baseline'),$('compare'),q('.compact-toggle'),q('.v1-link'));
 q('.preview-actions').append(more);
 document.addEventListener('click',e=>{if(!more.contains(e.target)||tools.contains(e.target))more.open=false;});
 more.addEventListener('keydown',e=>{if(e.key==='Escape'){more.open=false;more.querySelector('summary').focus();}});
 $('open-library').textContent='보관함';
 $('open-presets').textContent='추천 조합';
 const presets=$('open-presets');
 q('.preview-actions').prepend(presets);
 const styleTitle=el('h2','','전체 스타일');
 summary.append(styleTitle);
 style.append(summary,chips);
 const chipsFor={};
 for(const [key,text] of Object.entries(globalLabels)){
   const c=btn('style-chip','',()=>open(key,()=>api.selectGlobal(key)));
   c.dataset.styleKey=key;
   const label=el('span','',text),value=el('strong');
   c.append(label,value);chips.append(c);chipsFor[key]={c,value};
 }
 const heading=el('div','sections-label'),count=el('span');
 heading.append(el('h2','','장면과 순서'),count);
 const add=$('add-scene');add.textContent='＋ 콘텐츠 추가';
 const hiddenBtn=btn('hidden-link','',()=>{removed.open=true;removed.scrollIntoView({block:'nearest'});removed.querySelector('summary').focus({preventScroll:true});});
 heading.append(hiddenBtn,add);
 const removed=$('removed-scenes'),status=$('order-status');
 const restore=$('removed-list');
 const jump=el('select','jump');jump.setAttribute('aria-label','편집 항목 바로 찾기');
 jump.onchange=()=>{const id=jump.value;jump.value='';if(!id)return;align=true;if(GLOBAL_KEYS.includes(id))api.selectGlobal(id);else api.selectScene(id);};
 bar.insertBefore(jump,collapse);
 const guidance=el('p','guide','손잡이를 끌어 순서를 바꾸고 스위치로 장면을 숨겨요.');
 pane.append(style,heading,guidance,list,removed,status);
 rail.append(bar,pane,foot);
 const save=btn('save-copy','함께 저장',async()=>{await api.contentReady;document.dispatchEvent(new Event('pair:save'));});
 const mobile=btn('mobile-view','미리보기',()=>showPhone(!document.body.classList.contains('viewing')));
 foot.append(save,mobile);
 const resizer=el('div','resize-v3');resizer.tabIndex=0;resizer.setAttribute('role','separator');resizer.setAttribute('aria-label','편집 영역 너비');resizer.setAttribute('aria-orientation','vertical');
 rail.before(resizer);
 function width(n){const w=Math.round(Math.min(560,Math.max(364,n)));document.body.style.setProperty('--editor-width',w+'px');resizer.setAttribute('aria-valuenow',w);}
 const sizeKey='sungso_studio_v3_panel_width';
 let savedWidth=464;
 try{savedWidth=Number(localStorage.getItem(sizeKey))||464;}catch{}
 width(savedWidth);resizer.setAttribute('aria-valuemin','364');resizer.setAttribute('aria-valuemax','560');
 function rememberWidth(){try{localStorage.setItem(sizeKey,parseInt(document.body.style.getPropertyValue('--editor-width'),10));}catch{}}
 resizer.onpointerdown=e=>{resizer.setPointerCapture(e.pointerId);};
 resizer.onpointermove=e=>{if(resizer.hasPointerCapture(e.pointerId))width(innerWidth-e.clientX);};
 resizer.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();width(rail.offsetWidth+(e.key==='ArrowLeft'?20:-20));}};
 resizer.onpointerup=rememberWidth;
 resizer.onkeyup=rememberWidth;
 resizer.ondblclick=()=>{width(464);rememberWidth();};
 const returnEdit=btn('return-edit','편집으로',()=>showPhone(false));
 q('.preview-tools').prepend(returnEdit);
 function showPhone(on){
   document.body.classList.toggle('viewing',on);
   mobile.textContent=on?'편집으로':'미리보기';
   if(on&&!$('picker').matches('[aria-pressed=true]'))returnEdit.focus();
 }
 const full=btn('full-preview','전체 보기',()=>expand(!document.body.classList.contains('full-view')));
 let resumeEditing=false;
 function expand(on){
   if(on)resumeEditing=$('picker').getAttribute('aria-pressed')==='true';
   if(resumeEditing&&$('picker').getAttribute('aria-pressed')===String(on))$('picker').click();
   document.body.classList.toggle('full-view',on);
   full.textContent=on?'편집으로':'전체 보기';
   full.setAttribute('aria-pressed',String(on));
 }
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('full-view')&&!q('dialog[open]'))expand(false);});
 phone.onchange=()=>{if(document.body.classList.contains('full-view'))expand(false);showPhone(false);};
 const replay=$('replay-scene');replay.textContent='다시 재생';
 const toolbar=q('.preview-tools-right');
 toolbar.prepend(replay,$('stop-demo'));
 toolbar.append(full);
 const next=el('div','stepper');
 next.append($('previous'),$('next'));ins.append(next);
 const adv=btn('advanced-toggle','세부 설정',()=>{ins.classList.toggle('expanded');adv.setAttribute('aria-expanded',String(ins.classList.contains('expanded')));});
 adv.setAttribute('aria-expanded','false');adv.append(icon('arrow'));
 const form=$('editor-content');
 form.append(adv);
 const photos=mountPhotos(api,runtime);
 const card=makeSharing(api);
 const coverLink=btn('cover-link','대표 사진 변경 · 구도 조절',()=>{coverLink.setAttribute('aria-expanded',String(ins.classList.toggle('choosing')));});
 coverLink.setAttribute('aria-expanded','false');
 window.addEventListener('message',event=>{
   if(event.origin!==location.origin||event.source!==$('invitation-preview').contentWindow||api.read().comparing||$('picker').getAttribute('aria-pressed')!=='true')return;
   if(phone.matches&&['invitation-studio:select','studio-v2:photos','studio-v2:cover-photo'].includes(event.data?.type))showPhone(false);
   if(event.data?.type!=='studio-v2:cover-photo'||api.read().selectedKey!=='cover')return;
   ins.classList.add('choosing');coverLink.setAttribute('aria-expanded','true');
   q('[data-field=coverPhoto]')?.scrollIntoView({block:'nearest'});
 });
 const presetsHeading=el('div','design-line');
 presetsHeading.append(coverLink);
 const galleryTools=el('div','gallery-tools');
 const jumpPhotos=()=>{q('[data-content-step="photos"]').open=true;$('content-wrap').scrollIntoView({block:'start'});};
 galleryTools.append(btn('','＋ 사진 추가',()=>{jumpPhotos();q('.content-photo-add input').click();}),btn('','순서 · 표지 변경',jumpPhotos));
 form.prepend(presetsHeading,galleryTools);
 const media=el('div','media-shortcuts');
 const input=q('.content-photo-add input'),drop=q('.content-photo-add');
 const files=btn('batch-add','＋ 사진 추가',()=>{
   if(input.disabled)return;
   input.click();
 });
 const cover=btn('','표지 교체',()=>photos.chooseCover());
 const sound=btn('','배경음악',()=>listen.showModal());
 const listen=musicDialog(runtime.music);
 const info=el('small','','여러 장을 선택하거나 여기로 끌어오세요.');
 info.setAttribute('role','status');
 media.append(files,cover,sound,info);
 pane.prepend(media);
 const refresh=()=>{
   files.disabled=input.disabled;
   const count=q('.content-photo-count').textContent.split(' · ')[0];
   info.textContent=input.disabled?'사진을 준비하고 있어요.':count+' · 여러 장 선택 또는 끌어놓기';
 };
 new MutationObserver(refresh).observe(input,{attributes:true,attributeFilter:['disabled']});
 new MutationObserver(refresh).observe(q('.content-photo-count'),{childList:true});
 refresh();
 input.addEventListener('change',()=>{
   if(input.files.length){align=true;api.selectScene('gallery');}
 },true);
 media.ondragover=e=>{e.preventDefault();media.classList.add('drag-over');};
 media.ondragleave=()=>media.classList.remove('drag-over');
 media.ondrop=e=>{media.classList.remove('drag-over');drop.ondrop(e);};

 const compare=$('compare-last');compare.textContent='변경 전 보기';
 const importV2=btn('from-v2','V2 작업 중인 초안 가져오기',async()=>{
   if(!confirm('현재 V3 작업을 이 기기의 V2 초안으로 바꿀까요? V2는 그대로 유지돼요.'))return;
   const store=createContentStore({open:(_,v)=>indexedDB.open('sungso-invitation-studio-v2-content',v)});
   try{
     const rec=await store.read(),design=JSON.parse(localStorage.getItem('sungso_studio_v2_working_design'));
     if(!rec.revision&&!design?.composition)throw Error('이 기기에 저장된 V2 초안이 없어요.');
     await api.loadSnapshot({content:rec.revision?rec.draft:api.read().currentContent,composition:design?.composition||api.read().composition});
     $('library-dialog').close();api.notify('V2 작업본을 복사했어요.');
   }catch(e){api.notify(e.message);}finally{await store.close();}
 });
 $('import-v1-content').before(importV2);
 // The shared library and publishing dialogs are mounted by the authenticated build.
 queueMicrotask(()=>{
   cloud=q('.cloud-trigger');replies=Array.from(q('.preview-actions').children).find(n=>n.textContent==='축하 편지 답장');
   if(cloud){
     cloud.textContent='공개 기록';
     foot.insertBefore(cloud,mobile);
     foot.append(q('.publish-now'));
   }
   const state=q('.cloud-work-status');
   if(state){
     const version=el('div','release-state');
     version.append(state,q('.resume-latest'));bar.after(version);
   }
   if(replies)tools.prepend(replies);
 });
 function open(key,action){
   if(opened===key){
     const anchor=ins.parentElement,top=anchor.getBoundingClientRect().top;
     opened='';api.stopDemo();render();
     pane.scrollTop+=anchor.getBoundingClientRect().top-top;
     return;
   }
   align=true;action();
 }
 function sceneRow(item){
   const label=pretty[item.id]||item.label;
   const li=el('li','scene-row'),row=el('div','v3-row');li.dataset.scene=item.id;li.append(row);
   if(item.movable){
     const drag=btn('grip','⠿',()=>{});drag.title='끌어서 순서 변경 · 위아래 방향키로 이동';drag.setAttribute('aria-label',label+' 순서 변경');
     drag.onpointerdown=e=>{if(e.button!==0)return;api.setDrag({id:item.id,pointer:e.pointerId,x:e.clientX,y:e.clientY,moved:false,target:null,handle:drag});drag.setPointerCapture(e.pointerId);};
     drag.onkeydown=e=>{if(!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const items=api.visibleScenes().filter(i=>i.movable);const target=items[items.findIndex(i=>i.id===item.id)+(e.key==='ArrowUp'?-1:1)];if(target){api.reorder(item.id,api.read().composition.order.indexOf(target.id));drag.focus({preventScroll:true});drag.scrollIntoView({block:'nearest'});}};
     row.append(drag);
   }
   const b=btn('open-row','',()=>open(item.key,()=>api.selectScene(item.id)));
   b.append(icon(item.key),el('strong','',label),el('small'),el('span','open-indicator'),icon('arrow'));row.append(b);
   if(item.movable){
     const sw=btn('switch','',async()=>{
       if(!loaded||hiding)return;
       const top=pane.scrollTop,focusRow=li.nextElementSibling||li.previousElementSibling;
       hiding=true;
       try{await api.toggleScene(item.id);}finally{hiding=false;}
       pane.scrollTop=top;focusRow?.querySelector('.open-row')?.focus({preventScroll:true});
     });
     sw.setAttribute('role','switch');sw.setAttribute('aria-checked','true');sw.setAttribute('aria-label',label+' 표시');row.append(sw);
   }
   return li;
 }
 function render(){
   api.ensureScene();
   const {composition:c,currentContent}=api.read(),{visible,removed:off}=sceneVisibility(c,currentContent);
   const global=GLOBAL_KEYS.includes(opened);
   collapse.disabled=!opened;
   count.textContent=String(visible.length);
   for(const [key,{c:button,value}] of Object.entries(chipsFor)){
     const active=key===opened;button.setAttribute('aria-expanded',String(active));
     const label=selected(c,key);
     value.textContent=({textSize:{original:'기본 크기',comfortable:'편안하게',large:'크게'},spacing:{balanced:'기본 여백'},motion:{signature:'장면별 효과'},photoTone:{original:'원본'}})[key]?.[c[key]]||label;
     button.title=label;
     if(key==='palette')button.style.setProperty('--swatch',APPEARANCE_PALETTES[c.palette].accent);
   }
   if(global&&ins.parentElement!==style)style.append(ins);
   const ids=new Set(visible.map(i=>i.id));
   for(const [id,li] of byId)if(!ids.has(id)){li.remove();byId.delete(id);}
   visible.forEach((item,i)=>{
     if(!byId.has(item.id))byId.set(item.id,sceneRow(item));
     const li=byId.get(item.id),b=li.querySelector('.open-row'),active=item.key===opened;
     if(li!==list.children[i])list.insertBefore(li,list.children[i]||null);
     b.setAttribute('aria-expanded',String(active));li.classList.toggle('selected',active);
     if(active)b.setAttribute('aria-controls',ins.id);else b.removeAttribute('aria-controls');
     b.querySelector('.open-indicator').textContent=active?'접기':'+';
     b.querySelector('small').textContent=item.key==='album'?resolveDraftPhotos(currentContent,runtime.photos).length+'장':selected(c,item.key);
     if(active&&ins.parentElement!==li)li.append(ins);
   });
   if(!global&&!visible.some(i=>i.key===opened))opened='';
   ins.hidden=!opened;
   desk.update();
   editions.update();
   hiddenBtn.hidden=!off.length;hiddenBtn.textContent='숨김 '+off.length;
   removed.hidden=!off.length;$('removed-count').textContent=off.length;
   const hiddenKey=off.map(o=>o.id).join(',');
   if(restore.dataset.off!==hiddenKey){
     restore.dataset.off=hiddenKey;
     restore.replaceChildren(...off.map(item=>{
       const row=el('li'),label=pretty[item.id]||item.label;
       const b=btn('restore','다시 표시',async()=>{align=true;await api.toggleScene(item.id);byId.get(item.id)?.querySelector('.open-row')?.focus({preventScroll:true});});
       b.dataset.restore=item.id;b.setAttribute('aria-label',label+' 다시 표시');row.append(el('span','',label),b);return row;
     }));
   }
   const identity=visible.map(i=>i.id).join(',');
   if(jump.dataset.ids!==identity){
     jump.dataset.ids=identity;
     jump.replaceChildren(new Option('바로 찾기',''),...Object.entries(globalLabels).map(([k,title])=>new Option(title,k)),...visible.map(i=>new Option(pretty[i.id]||i.label,i.id)));
   }
 }
 function selection(){
   const {selectedKey:key,activeScene}=api.read();
   if((!loaded&&!align&&!opened&&key==='cover')||(hiding&&key!==opened)){
     opened='';document.body.dataset.inspectorPane='all';render();return;
   }
   const moved=opened!==key;
   if(moved){ins.classList.remove('expanded','choosing');coverLink.setAttribute('aria-expanded','false');adv.setAttribute('aria-expanded','false');}
   opened=key;ins.dataset.key=key;
   document.body.dataset.inspectorPane='all';
   render();
   const global=GLOBAL_KEYS.includes(key);
   const parent=global?style:byId.get(activeScene);
   next.hidden=global;
   presetsHeading.hidden=key!=='cover';
   galleryTools.hidden=key!=='album';
   card.hidden=key!=='ending';if(!card.hidden){form.prepend(card);card.paint();}
   if(replies){if(key==='wishes')form.prepend(replies);else tools.prepend(replies);}
   if(!global&&key==='intro'){
     const group=form.querySelector('[data-content-step=invitation]');
     const family=form.querySelector('[data-content-step=family]');
     if(group&&family&&group.nextElementSibling!==family)family.before(group);
   }
   photos.sync(key);
   if(global)adv.hidden=key!=='motion';
   else adv.hidden=!form.querySelector('#fine-settings .fine-box,.experience-editor [data-pane=advanced],.motion-tools');
   photos.decorate();
   if(moved||align){
     align=false;
     if(phone.matches)showPhone(false);
     if(parent)pane.scrollTop+=parent.getBoundingClientRect().top-pane.getBoundingClientRect().top-8;
   }
 }
 const desk=mountDesk({api,runtime,pretty,globalLabels,icon,el,btn,openSection(id){
   if(document.body.classList.contains('full-view'))expand(false);
   showPhone(false);jump.value=id;jump.onchange();
 }});
 const editions=mountEditions({api,runtime,el,btn,showPhone,phone});
 const fold=btn('fold-current','설정 접기 ↑',()=>ins.closest('.scene-row')?.querySelector('.open-row').click());
 next.before(fold);
 document.addEventListener('studio-v2:selection',selection);
 document.addEventListener('studio-v2:pane',()=>{document.body.dataset.inspectorPane='all';});
 document.addEventListener('studio-v2:change',()=>{
   if(!card.hidden)card.paint();
   const count=byId.get('gallery')?.querySelector('small');
   if(count)count.textContent=resolveDraftPhotos(api.read().currentContent,runtime.photos).length+'장';
   photos.changed();
   desk.changed();
 });
 api.contentReady.then(()=>{loaded=true;});
 return {render};
}

function makeSharing(api){
 const host=el('section','share-design'),tabs=el('div','share-types'),card=el('div','card-view');
 let mode='kakao';
 const img=el('img'),title=el('strong'),info=el('p'),actions=el('div','share-buttons');
 img.alt='공유 미리보기 사진';img.referrerPolicy='no-referrer';
 card.append(img,title,info,actions);
 for(const [key,text]of [['kakao','카카오톡'],['url','URL 붙여넣기']]){
   const b=btn('',text,()=>{mode=key;host.paint();});b.dataset.mode=key;tabs.append(b);
 }
 const weddingOrigin='https://sungso-wedding.vercel.app';
 const picker=el('details','share-picker'),grid=el('div','share-photos');
 picker.append(el('summary','','공유 사진 고르기'),grid,el('p','helper','이미 공개된 사진만 보여요. 다른 사진은 공유 카드 이미지에 HTTPS 주소를 입력해 주세요.'));
 function setImage(url){
   const input=q('[data-field=shareImage] input');
   if(!input)return;
   input.value=url;input.dispatchEvent(new Event('change',{bubbles:true}));
 }
 for(const photo of runtime.photos.filter(p=>p.src.startsWith('/v6/assets/photos/'))){
   const url=new URL(photo.src,weddingOrigin).href;
   const b=btn('','',()=>setImage(url)),thumb=el('img');
   b.dataset.url=url;thumb.loading='lazy';thumb.src=photo.thumb;thumb.alt=photo.alt||'사진 '+(grid.children.length+1);b.append(thumb);grid.append(b);
 }
 picker.append(btn('reset-share','기본 이미지로 복원',()=>setImage('')));
 host.append(tabs,card,el('p','helper','공유 카드 예상 화면이에요. URL 미리보기는 배포한 정보와 앱 캐시에 따라 달라져요.'),picker);
 host.paint=()=>{
   const {text,experience}=api.read().currentContent,v=experience?.values||{},date=v.weddingDate||'2027-03-06',time=v.weddingTime||'15:30';
   const w={...runtime.wedding,canonicalUrl:'https://sungso-wedding.vercel.app/',startsAt:date+'T'+time+':00+09:00',groom:text.groom||'성우',bride:text.bride||'소희',venue:v.venue||runtime.wedding.venue,room:v.room||runtime.wedding.room};
   if(!Number.isFinite(Date.parse(w.startsAt)))return;
   const feed=weddingShareFeed(w,v.shareImage),k=mode==='kakao';
   for(const b of grid.children)b.setAttribute('aria-pressed',String(b.dataset.url===feed.content.imageUrl));
   for(const b of tabs.children)b.setAttribute('aria-pressed',String(mode===b.dataset.mode));
   title.textContent=feed.content.title;
   const d=new Intl.DateTimeFormat('ko-KR',{weekday:'short',timeZone:'Asia/Seoul'}).format(new Date(w.startsAt));
   info.textContent=k?feed.content.description:date.split('-').map(Number).join('.')+'('+d+') '+time+' · '+w.venue+' '+w.room;
   img.style.aspectRatio=k?'1':'2';const url=new URL(feed.content.imageUrl);
   const src=url.origin===weddingOrigin?url.pathname+url.search:url.href;
   if(img.getAttribute('src')!==src)img.src=src;
   actions.replaceChildren(...(k?feed.buttons.map(b=>el('span','',b.title)):[el('small','','sungso-wedding.vercel.app')]));
 };
 host.hidden=true;return host;
}

// Listen without uploading audio to the shared draft or changing the guest player.
function musicDialog(music){
 const panel=el('dialog','music-audition'),head=el('header'),title=el('h2','','배경음악 미리 듣기');
 title.id='audition-title';panel.setAttribute('aria-labelledby',title.id);
 head.append(title,btn('','닫기 ×',()=>panel.close()));
 const player=el('audio'),file=el('input'),track=el('select');
 player.controls=true;player.preload='none';player.loop=true;
 file.type='file';file.hidden=true;file.accept='.mp3,.m4a,.wav,audio/mpeg,audio/mp4,audio/wav';
 track.setAttribute('aria-label','기본 음악에서 들어볼 곡');
 for(const t of music.tracks)track.add(new Option(t.title,t.startsAt));
 const label=el('p','','기본 음악 · '+music.title+' / '+music.artist);
 const state=el('p','helper','곡을 고르면 해당 지점부터 이어서 재생해요.');
 state.setAttribute('role','status');
 let objectUrl='',resume=false;
 function clear(){
   player.pause();player.removeAttribute('src');player.load();
   if(objectUrl)URL.revokeObjectURL(objectUrl);
   objectUrl='';
 }
 function play(){
   const toggle=$('audio-toggle');
   if(toggle.getAttribute('aria-pressed')==='true'){resume=true;toggle.click();}
   player.play().catch(e=>{if(e.name!=='AbortError'&&panel.open)state.textContent='재생 버튼을 눌러 보세요. 재생되지 않으면 MP3 파일을 선택해 주세요.';});
 }
 function basic(){
   if(objectUrl||!player.getAttribute('src')){clear();player.src=studioAsset(music.src);}
   player.currentTime=Number(track.value);
   state.textContent='기본 음악 · '+track.selectedOptions[0].textContent;
   play();
 }
 track.onchange=basic;
 file.onchange=()=>{
   const song=file.files[0];file.value='';if(!song)return;
   clear();objectUrl=URL.createObjectURL(song);player.src=objectUrl;
   state.textContent='내 기기 · '+song.name;play();
 };
 panel.onclose=()=>{
   clear();track.selectedIndex=0;
   state.textContent='곡을 고르면 해당 지점부터 이어서 재생해요.';
   if(resume&&$('audio-toggle').getAttribute('aria-pressed')!=='true')$('audio-toggle').click();
   resume=false;
 };
 const row=el('div');
 row.append(track,btn('','듣기',basic));
 panel.append(head,label,row,player,state,btn('pick-song','내 음악 파일로 들어보기',()=>file.click()),file,
   el('p','helper','선택한 음악은 이 창에서만 재생돼요. 하객용 음악을 바꾸려면 사용 가능한 MP3 파일이나 기본 곡 제목을 알려 주세요. 음원 교체와 배포가 필요해요.'));
 document.body.append(panel);
 return panel;
}
