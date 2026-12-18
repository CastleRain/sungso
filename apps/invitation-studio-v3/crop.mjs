import {prepareDraftPhoto,resolveDraftPhotos,CONTENT_CLOUD_BYTES} from './js/content-draft.mjs';
import {experienceDefaults,EXPERIENCE_FIELDS,EXPERIENCE_LISTS} from './js/experience-config.mjs';

// Inputs are immutable. Only an edited copy of the displayed photo goes into the draft.
export function replacePhoto(draft,photos,oldId,photo){
 const experience=experienceDefaults(draft.experience);
 const replace=(record,fields)=>{
   for(const f of fields)if(f.type==='photo'&&record[f.id]===oldId)record[f.id]=photo.id;
 };
 replace(experience.values,EXPERIENCE_FIELDS);
 for(const [key,spec]of Object.entries(EXPERIENCE_LISTS))for(const row of experience.lists[key]||[])replace(row,spec.fields);
 const albumOrder=photos.map(p=>p.id===oldId?photo.id:p.id);
 return {...draft,experience,photos:[...draft.photos.filter(p=>p.id!==oldId),photo],albumOrder};
}

export function mountCrop(api,runtime){
 const dialog=document.createElement('dialog');
 dialog.className='crop-dialog';dialog.setAttribute('aria-labelledby','crop-title');
 dialog.innerHTML=`<header><strong id="crop-title">사진 자르기</strong><button data-close>취소</button></header>
 <div class="crop-box"><canvas tabindex="0" aria-label="사진 위치 조정. 끌거나 방향키로 이동하세요."></canvas></div>
 <div class="crop-ratios"><button data-ratio="0">원본 비율</button><button data-ratio="1">1:1</button><button data-ratio="0.8">4:5</button><button data-ratio="0.5625">9:16</button></div>
 <label>확대<input type="range" min="100" max="300" value="100" step="1"><output>100%</output></label>
 <p role="status">사진을 끌어 맞춰 주세요. 원본 파일은 유지돼요.</p>
 <footer><button data-turn>↻ 회전</button><button data-reset>초기화</button><button data-save>초안에 적용</button></footer>`;
 document.body.append(dialog);
 const $=s=>dialog.querySelector(s),canvas=$('canvas'),zoom=$('input'),save=$('[data-save]'),msg=$('p'),initial=msg.textContent;
 const presets=dialog.querySelectorAll('[data-ratio]');
 let state;
 function draw(){
   if(!state?.ready)return;
   const {img,turn,ratio}=state,rotated=turn%2;
   const w=rotated?img.naturalHeight:img.naturalWidth,h=rotated?img.naturalWidth:img.naturalHeight;
   const r=ratio||w/h,scale=Number(zoom.value)/100;
   const top=Math.min(h,w/r)/scale,left=top*r;
   const fit=Math.min(1,1080/Math.max(top,left));
   canvas.width=Math.max(1,Math.round(left*fit));canvas.height=Math.max(1,Math.round(top*fit));
   const bound=(v,n)=>Math.min(Math.max(0,n),Math.max(-n,v));
   state.dx=bound(state.dx,(w/left-1)/2);state.dy=bound(state.dy,(h/top-1)/2);
   const ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high';
   ctx.translate(canvas.width*(.5+state.dx),canvas.height*(.5+state.dy));
   ctx.scale(canvas.width/left,canvas.height/top);ctx.rotate(turn*Math.PI/2);
   ctx.drawImage(img,-img.naturalWidth/2,-img.naturalHeight/2);
   $('output').textContent=zoom.value+'%';
   for(const b of presets)b.setAttribute('aria-pressed',String(Number(b.dataset.ratio)===ratio));
 }
 function reset(){Object.assign(state,{dx:0,dy:0,turn:0,ratio:0});zoom.value=100;draw();}
 for(const b of presets)b.onclick=()=>{Object.assign(state,{dx:0,dy:0,ratio:Number(b.dataset.ratio)});draw();};
 zoom.oninput=draw;
 $('[data-close]').onclick=()=>dialog.close();
 $('[data-reset]').onclick=reset;
 $('[data-turn]').onclick=()=>{state.turn=(state.turn+1)%4;state.dx=state.dy=0;draw();};
 canvas.onpointerdown=e=>{
   if(!state?.ready||!e.isPrimary)return;
   canvas.setPointerCapture(e.pointerId);state.start=[state.dx,state.dy,e.clientX,e.clientY];
 };
 canvas.onpointermove=e=>{
   if(!canvas.hasPointerCapture(e.pointerId)||!state?.start)return;
   const [x,y,px,py]=state.start;state.dx=x+(e.clientX-px)/canvas.clientWidth;state.dy=y+(e.clientY-py)/canvas.clientHeight;draw();
 };
 canvas.onkeydown=e=>{
   const step={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!step||!state.ready)return;
   e.preventDefault();state.dx+=step[0]*.025;state.dy+=step[1]*.025;draw();
 };
 dialog.onclose=()=>{state=null;canvas.width=1;canvas.height=1;};
 save.onclick=async()=>{
   const job=state;if(!job?.ready||save.disabled)return;
   save.disabled=true;
   try{
     const {before,photos,id}=job;
     const budget=CONTENT_CLOUD_BYTES-new TextEncoder().encode(JSON.stringify({...before,photos:before.photos.filter(p=>p.id!==id)})).length-4096;
     if(budget<6000)throw Error('공동 저장 용량을 확인해 주세요.');
     const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
     if(!blob)throw Error('사진을 다시 선택해 주세요.');
     const photo=await prepareDraftPhoto(blob,{maxBytes:Math.min(170000,budget)});
     if(state!==job||!dialog.open)return;
     if(api.read().currentContent!==before)throw Error('초안이 바뀌어 중단했어요. 사진을 다시 열어 주세요.');
     await api.loadSnapshot({composition:api.read().composition,content:replacePhoto(before,photos,id,photo)});
     dialog.close();api.notify('초안에 적용했어요. 되돌리기로 복원할 수 있어요.');
   }catch(e){if(job===state){msg.textContent=e.message;save.disabled=false;}}
 };
 return async id=>{
   const before=api.read().currentContent,photos=resolveDraftPhotos(before,runtime.photos),photo=photos.find(p=>p.id===id);if(!photo)return;
   api.stopDemo();
   const img=new Image(),job={before,photos,id,img};state=job;reset();
   save.disabled=true;dialog.showModal();msg.textContent='사진을 준비하고 있어요.';
   try{
     img.src=photo.src;await img.decode();
     if(job!==state||!dialog.open)return;
     job.ready=true;msg.textContent=initial;draw();save.disabled=false;
   }catch{if(job===state)msg.textContent='사진을 읽지 못했어요. 잠시 후 다시 시도해 주세요.';}
 };
}
