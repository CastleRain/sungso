import {resolveDraftPhotos,prepareDraftPhoto,CONTENT_CLOUD_BYTES,CONTENT_MAX_PHOTOS} from './js/content-draft.mjs';
import {experienceDefaults} from './js/experience-config.mjs';
import {mountCrop} from './crop.mjs';

export function mountPhotos(api,runtime){
 const q=s=>document.querySelector(s);
 const current=()=>api.read().currentContent;
 const photos=()=>resolveDraftPhotos(current(),runtime.photos);
 const list=q('.content-photo-list');
 const edit=mountCrop(api,runtime);
 const button=(text,action)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=action;return b;};
 const upload=document.createElement('input');upload.type='file';upload.accept='image/webp,image/jpeg,image/png';upload.hidden=true;
 const add=button('새 사진 올려서 표지로',()=>upload.click());
 add.className='cover-upload';add.title='사진첩에도 함께 추가됩니다';
 const help=document.createElement('p');help.className='helper';help.textContent='새 사진은 사진첩에도 함께 추가돼요.';
 async function setCover(id,added){
   const c=current(),experience=experienceDefaults(c.experience);
   Object.assign(experience.values,{coverPhoto:id,coverMedia:'photo',coverX:50,coverY:50});
   const album=added?{photos:[...c.photos,added],albumOrder:[...photos().map(p=>p.id),id]}:{};
   await api.loadSnapshot({composition:api.read().composition,content:{...c,...album,experience}});
   api.notify('대표 사진을 바꿨어요.');
 }
 upload.onchange=async()=>{
   const file=upload.files[0];upload.value='';if(!file)return;
   const before=current();add.disabled=true;
   try{
     if(photos().length>=CONTENT_MAX_PHOTOS)throw Error('사진첩에서 한 장을 뺀 뒤 다시 시도해 주세요.');
     const maxBytes=Math.min(150000,CONTENT_CLOUD_BYTES-new TextEncoder().encode(JSON.stringify(before)).length-32768);
     if(maxBytes<6000)throw Error('공동 초안의 저장 공간을 확인해 주세요.');
     const photo=await prepareDraftPhoto(file,{maxBytes});
     if(current()!==before)throw Error('편집 내용이 바뀌어 사진 추가를 중지했어요. 다시 골라 주세요.');
     await setCover(photo.id,photo);
   }catch(e){api.notify(e.message);}finally{add.disabled=false;}
 };
 let drag;
 function markPhotos(){
   const all=photos();
   [...list.children].forEach((item,i)=>{
     const p=all[i];if(!p)return;
     item.dataset.pid=p.id;
     const img=item.querySelector('img');img.draggable=false;img.title='끌어서 순서 변경';
     const remove=item.querySelector('.content-photo-actions button:last-child');
     remove.title=remove.getAttribute('aria-label');remove.textContent='×';
     if(!item.querySelector('.make-cover')){
       const b=button('표지로',()=>setCover(p.id).catch(e=>api.notify(e.message)));b.className='make-cover';b.setAttribute('aria-label',(i+1)+'번째 사진을 표지로');
       const crop=button('자르기',()=>edit(item.dataset.pid));
       crop.className='edit-crop';crop.setAttribute('aria-label',(i+1)+'번째 사진 자르기 및 회전');
       item.append(crop,b);
     }
     const b=item.querySelector('.make-cover');
     b.disabled=p.id===(current().experience?.values?.coverPhoto||all[0]?.id);
     b.textContent=b.disabled?'표지':'표지로';
   });
 }
 list.addEventListener('pointerdown',e=>{
   if(!e.target.matches('img')||e.button!==0)return;
   drag={i:e.target.closest('li').dataset.pid,x:e.clientX,y:e.clientY,snapshot:current()};
   list.setPointerCapture(e.pointerId);
 });
 const clear=()=>{list.querySelectorAll('.over').forEach(x=>x.classList.remove('over'));drag=null;};
 list.onpointermove=e=>{
   if(!drag||Math.hypot(drag.x-e.clientX,drag.y-e.clientY)<6)return;
   list.querySelector('.over')?.classList.remove('over');
   const to=document.elementFromPoint(e.clientX,e.clientY)?.closest('.content-photo-item');
   drag.to=to?.dataset.pid;to?.classList.add('over');
   const scroller=q('.edit-scroll'),rect=scroller.getBoundingClientRect();
   if(e.clientY<rect.top+36)scroller.scrollBy(0,-12);
   if(e.clientY>rect.bottom-36)scroller.scrollBy(0,12);
 };
 list.onpointercancel=clear;
 list.onlostpointercapture=clear;
 list.onpointerup=async()=>{
   const d=drag;clear();
   if(!d?.to||d.i===d.to||current()!==d.snapshot)return;
   const ids=photos().map(p=>p.id),i=ids.indexOf(d.i),j=ids.indexOf(d.to);if(i<0||j<0)return;
   ids.splice(i,1);ids.splice(j,0,d.i);
   try{await api.loadSnapshot({composition:api.read().composition,content:{...current(),albumOrder:ids}});}
   catch(e){api.notify(e.message);}
 };
 new MutationObserver(markPhotos).observe(list,{childList:true});
 const zone=q('.content-photo-add');
 zone.addEventListener('dragover',e=>{e.preventDefault();zone.classList.add('drag-over');});
 zone.ondragleave=()=>zone.classList.remove('drag-over');
 zone.ondrop=e=>{
   e.preventDefault();zone.classList.remove('drag-over');
   const input=zone.querySelector('input');if(input.disabled||!e.dataTransfer.files.length)return;
   input.files=e.dataTransfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));
 };
 function decorate(){
   const images=photos(),p=images.find(i=>i.id===current().experience?.values?.coverPhoto)||images[0];
   if(!p)return;
   const url=p.thumb||p.src;
   for(const img of document.querySelectorAll('[data-choice=cover] img,[data-choice=coverFocus] img,[data-choice=opening] img,[data-choice=photoTone] img,[data-choice=motion] img')){
     if(img.getAttribute('src')!==url)img.src=url;
   }
   for(const box of document.querySelectorAll('[data-choice=album]')){
     box.querySelectorAll('img').forEach((img,i)=>{const photo=images[i%images.length];img.src=photo.thumb||photo.src;});
   }
   if(q('.cover-link'))q('.cover-link').style.setProperty('--shot','url("'+url+'")');
 }
 function sync(key){
   if(key==='cover'){
     const field=q('[data-field=coverPhoto]');
     field.prepend(add,upload,help);
     field.querySelector('select').options[0].textContent='기본 표지';
     const crop=field.querySelector('[data-crop-preview]');
     crop.nextElementSibling.textContent='사진을 끌거나 아래 슬라이더로 구도를 조절하세요.';
     const axes=['coverX','coverY'].map(k=>q('[data-field='+k+'] input'));
     crop.title='사진을 끌어 표지 초점 조절';
     let start;
     crop.draggable=false;
     crop.onpointerdown=e=>{if(e.button===0){start=[e.clientX,e.clientY,...axes.map(a=>Number(a.value))];crop.setPointerCapture(e.pointerId);}};
     crop.onpointermove=e=>{
       if(!start)return;
       [e.clientX,e.clientY].forEach((v,i)=>{axes[i].value=start[i+2]-(v-start[i])*100/(i?crop.height:crop.width);axes[i].dispatchEvent(new Event('input'));});
       crop.style.objectPosition=axes.map(a=>a.value+'%').join(' ');
     };
     crop.onpointerup=()=>{if(!start)return;start=null;axes.forEach(a=>a.dispatchEvent(new Event('change')));};
     crop.onpointercancel=()=>{if(start)axes.forEach((a,i)=>{a.value=start[i+2];a.dispatchEvent(new Event('input'));});start=null;crop.style.objectPosition=axes.map(a=>a.value+'%').join(' ');};
   }
   if(key==='album')markPhotos();
 }
 return {sync,decorate,chooseCover:()=>add.click(),changed(){if(['cover','album'].includes(api.read().selectedKey))decorate();}};
}
