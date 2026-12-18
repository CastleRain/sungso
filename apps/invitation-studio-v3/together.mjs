// Keep the V3-only layout when older servers normalize the spacing enum.
const tag='[V3:quiet] ';
export function restoreLayout(draft){
 if(draft.note?.startsWith(tag)){
   draft.snapshot.composition.spacing='quiet';
   draft.note=draft.note.slice(tag.length);
 }
 return draft;
}
export function sharedShelf({request,notify,getSnapshot,loadSnapshot,node,button,dialog,clock}){
 const box=node('section','pair-shelf'),rows=node('div','pair-list'),message=node('p','pair-status');
 message.setAttribute('role','status');
 let state,busy=false,limit=6,pending,reading;
 const refresh=button('pair-refresh','새로고침',()=>refreshList());
 const more=button('pair-more','더 보기',()=>{limit+=6;paint()});
 const save=button('pair-save','함께 저장 ＋',()=>store(getSnapshot()));
 const tools=node('div','pair-tools');tools.append(save,refresh);
 const recovered=button('pair-recover','3월의 편지 · 복구본 열기 ↗',()=>open());
 recovered.hidden=!__PAIR_BACKUP__;
 box.append(tools,message,recovered,rows,more);
 function paint(){
   rows.replaceChildren();const items=state?.drafts||[];
   more.hidden=limit>=items.length;
   for(const d of items.slice(0,limit)){
     const b=button('pair-row','',()=>open(d));
     const info=node('span','shelf-info');
     info.append(node('strong','',d.name),node('small','',(d.editor==='sohee'?'소희':'성우')+' · '+clock.format(d.updatedAt)));
     b.append(node('span','pair-mark',d.rating>=4?'★':d.editor==='sohee'?'희':'우'),info,node('span','','열기 ↗'));
     rows.append(b);
   }
 }
 function accept(data){
   if(state&&state.revision>data.revision)return;
   state=data;paint();
   document.dispatchEvent(new CustomEvent('pair:state',{detail:data}));
 }
 async function refreshList(){
   if(busy||reading)return;
   if(!state)message.textContent='공동 조합을 확인하고 있어요…';
   try{
     reading=request('manage');const data=await reading;
     if(!busy){if(!state||state.revision!==data.revision)accept(data);message.textContent='두 사람만 볼 수 있어요 · '+data.drafts.length+'/40';}
   }catch(e){if(!busy)message.textContent='공동 목록 연결 실패 · '+e.message;}
   finally{reading=null;}
 }
 function lock(flag){busy=flag;save.disabled=refresh.disabled=flag;const b=document.querySelector('.save-copy');if(b)b.disabled=flag;}
 function tell(text){message.textContent=text;notify(text);}
 async function open(item){
   if(busy)return;
   const before=JSON.stringify(getSnapshot());
   if(!confirm('현재 편집 내용을 선택한 조합으로 바꿀까요? 저장하지 않은 수정은 사라져요.'))return;
   lock(true);message.textContent='사진과 문구를 불러오고 있어요…';
   try{
     const data=item?restoreLayout((await request('draft/'+item.id)).draft).snapshot:
       (await (await fetch('./march-recovery.json',{cache:'no-store'})).json()).items[0];
     if(JSON.stringify(getSnapshot())!==before)throw Error('편집 중인 내용이 바뀌어 불러오기를 멈췄어요.');
     await loadSnapshot({composition:data.composition,content:data.content});
     dialog.close();tell(item?'공동 조합을 불러왔어요.':'3월의 편지를 복구했어요. 함께 저장하면 공동 목록에 남아요.');
   }catch(e){tell(e.message);}finally{lock(false);}
 }
 async function store(value,meta){
   if(busy)return;
   lock(true);const snapshot=structuredClone(value);
   tell('두 사람의 보관함에 저장 중…');
   try{
     const key=JSON.stringify([snapshot,meta?.id]);
     const data=await request('manage');
     accept(data);
     if(pending&&pending.key===key&&data.drafts.some(d=>d.id===pending.body.id)){
       pending=null;tell('이미 함께 저장한 조합이에요.');return true;
     }
     if(data.drafts.length>=40)throw Error('공동 조합이 40개예요. 공개 기록에서 기존 초안을 수정해 주세요.');
     if(!pending||pending.key!==key||pending.body.expectedRevision!==data.revision){
       const quiet=snapshot.composition.spacing==='quiet';
       let n=data.drafts.length+1;
       const label=quiet?'클래식 에디토리얼 ':'우리의 조합 ';
       while(data.drafts.some(x=>x.name===label+n))n++;
       pending={key,body:{action:'save',id:crypto.randomUUID(),operationId:crypto.randomUUID(),expectedRevision:data.revision,expectedDraftRevision:0,name:meta?.name?.slice(0,32)||label+n,note:((quiet?tag:'')+(meta?.note||(quiet?'공동 보관':''))).slice(0,240),rating:meta?.rating||0,snapshot}};
     }
     const result=await request('manage',{method:'POST',body:JSON.stringify(pending.body)});
     if(!result.drafts.some(d=>d.id===pending.body.id))throw Error('저장 결과를 확인해 주세요.');
     pending=null;accept(result);tell('함께 저장했어요. 하객 화면은 그대로예요.');return true;
   }catch(e){tell('공동 저장 미확인 · '+e.message+' 기기 보관도 가능해요.');}
   finally{lock(false);}
 }
 paint();
 return {box,store,refreshList};
}
