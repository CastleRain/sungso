import {sharedShelf} from './together.mjs';
import runtime from './runtime.mjs';
import {CHOICES} from './js/composition.mjs';
import {parseLibrary,selectSaved,parseImport,cleanName,cleanNote,cleanRating,updateSaved,LIBRARY_LIMIT} from './js/saved-library.mjs';
import {validateSnapshot} from './model.mjs';
import {createProjectLibrary,projectRecord,parseProjectLibrary,PROJECT_LIBRARY_BYTES} from './project-library.mjs';
export const LIBRARY_KEY='sungso_invitation_studio_combinations_v1';
export function mountLibrary({getSnapshot,loadSnapshot,notify}){
  const $=id=>document.getElementById(id),dialog=$('library-dialog'),store=createProjectLibrary();
  let legacy=[],raw=null,index={revision:0,items:[]},readFailed=false,visible=6,editing=null,busy=false,lastError='';
  const metadata=()=>({name:cleanName($('combination-name').value)||'우리의 조합',note:cleanNote($('combination-note').value),rating:cleanRating(Number($('combination-rating').value))});
  const fill=r=>{$('combination-name').value=r.name;$('combination-note').value=r.note;$('combination-rating').value=String(r.rating);};
  const all=()=>[...index.items.map(i=>({...i,source:'project'})),...legacy.map(i=>({...i,source:'legacy'}))];
  async function read(){try{raw=localStorage.getItem(LIBRARY_KEY);legacy=parseLibrary(raw);index=await store.read();readFailed=false;}catch{readFailed=true;$('library-status').textContent='보관함을 읽지 못했어요. 기존 조합은 덮어쓰지 않아요. 현재 작업은 파일로 보관해 주세요.';}}
  async function run(fn){if(busy)return;busy=true;lastError='';dialog.setAttribute('aria-busy','true');try{await fn();}catch(e){lastError=e.message||'저장하지 못했어요. 현재 작업은 남아 있어요.';notify(lastError);await read();}finally{busy=false;dialog.removeAttribute('aria-busy');render();}}
  function persistLegacy(next){if(readFailed)throw Error('보관함을 읽지 못해 바꾸지 않았어요.');if(localStorage.getItem(LIBRARY_KEY)!==raw)throw Error('다른 창의 디자인이 바뀌었어요. 확인한 뒤 다시 시도해 주세요.');const encoded=JSON.stringify(next);localStorage.setItem(LIBRARY_KEY,encoded);raw=encoded;legacy=next;}
  async function commit(change){if(readFailed)throw Error('보관함을 읽지 못해 바꾸지 않았어요.');if(localStorage.getItem(LIBRARY_KEY)!==raw)throw Error('다른 창의 디자인이 바뀌었어요. 목록을 다시 확인해 주세요.');index=await store.commit(index.revision,{...change,legacyCount:legacy.length});}
  function download(data,name){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  const node=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text)n.textContent=text;return n;};
  const button=(cls,text,fn)=>{const b=node('button',cls,text);b.type='button';b.onclick=fn;return b;};
  const list=$('library-list'),search=$('library-search'),favorites=$('library-favorites'),sort=$('library-sort');
  const status=$('library-status'),more=$('library-more'),save=$('save-combination');
  const close=dialog.querySelector('.close-dialog'),heading=node('header','shelf-head');
  const count=node('span','shelf-count');
  const title=node('h2','','우리 보관함');title.id='shelf-title';dialog.setAttribute('aria-labelledby',title.id);
  heading.append(title,count,close);
  const transfer=node('details','shelf-transfer');
  const file=$('import-file').closest('label');
  transfer.append(node('summary','','파일 내보내기 · 이전 버전'),$('export-current'),$('export-library'),$('import-v1-content'));
  const actions=node('div','shelf-actions');
  save.textContent='기기에 보관 ＋';
  actions.append(save,file);
  const prefs=node('dialog','shelf-edit'),editTitle=node('h2','','조합 관리');
  prefs.setAttribute('aria-label','조합 관리');
  const remove=button('shelf-remove','보관 해제',()=>{if(!editing||!confirm('‘'+editing.name+'’을 이 기기에서 삭제할까요?'))return;
    const item=editing;void run(async()=>{
      if(item.source==='legacy')persistLegacy(legacy.filter(r=>r.id!==item.id));else await commit({remove:[item.id]});
      prefs.close();notify('보관을 해제했어요.');
    });
  });
  async function patch(item,values){
    if(item.source==='legacy')persistLegacy(updateSaved(legacy,item.id,values));
    else await commit({patch:{id:item.id,name:item.name,note:item.note,rating:item.rating,...values}});
  }
  const editActions=node('div','shelf-edit-actions');
  const error=node('p','shelf-error');error.setAttribute('role','alert');
  editActions.append(remove,button('','취소',()=>prefs.close()),button('shelf-done','저장',()=>void run(async()=>{
    await patch(editing,metadata());prefs.close();notify('조합 정보를 수정했어요.');
  })));
  prefs.append(editTitle,...['combination-name','combination-rating','combination-note'].map(id=>$(id).closest('label')),error,editActions);
  document.body.append(prefs);
  prefs.onclose=()=>{editing=null;error.textContent='';};
  const filters=dialog.querySelector('.library-filters');
  filters.className='shelf-filters';
  favorites.parentElement.lastChild.textContent=' 즐겨찾기';
  favorites.parentElement.title='별점 4개 이상';
  search.placeholder='이름·메모 검색';
  const empty=node('div','shelf-empty');
  dialog.classList.add('shelf');
  dialog.replaceChildren(heading,actions,filters,status,list,empty,more,transfer);
  const label=(key,id)=>CHOICES[key]?.find(x=>x.id===id)?.label||'';
  const shortDate=new Intl.DateTimeFormat('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const pair=sharedShelf({request:async(...args)=>(await import('/studio-login/session.mjs')).studioRequest(...args),notify,getSnapshot,loadSnapshot,node,button,dialog,clock:shortDate});
  const local=node('div','local-shelf'),tabs=node('div','pair-tabs');
  const sharedTab=button('','함께 보관',()=>switchTab(true)),deviceTab=button('','이 기기',()=>switchTab(false));
  tabs.append(sharedTab,deviceTab);local.append(actions,filters,status,list,empty,more,transfer);
  dialog.append(tabs,pair.box,local);
  function switchTab(shared){
    local.hidden=count.hidden=shared;pair.box.hidden=!shared;
    sharedTab.setAttribute('aria-pressed',String(shared));deviceTab.setAttribute('aria-pressed',String(!shared));
    if(shared)void pair.refreshList();else void run(read);
  }
  document.addEventListener('pair:save',()=>void pair.store(getSnapshot()));
  const sync=()=>{if(dialog.open&&!pair.box.hidden&&!document.hidden)void pair.refreshList();};
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('focus',sync);
  let timer;
  dialog.addEventListener('close',()=>clearInterval(timer));
  const copy=button('copy-to-pair','이 조합을 함께 보관',async()=>{
    if(!editing||copy.disabled)return;
    copy.disabled=true;
    try{
      const item=await store.get(editing.id);
      if(!item?.content)throw Error('먼저 이 조합을 불러와 주세요.');
      if(await pair.store({composition:item.composition,content:item.content},item)){
        prefs.close();switchTab(true);
      }else error.textContent=pair.box.querySelector('.pair-status').textContent;
    }catch(e){error.textContent=e.message;}
    finally{copy.disabled=false;}
  });
  editActions.before(copy);
  const full=item=>item.source==='project'&&item.kind==='project';
  const path=src=>new URL(src,new URL('./preview/',location.href)).href;
  async function thumbnail(img,item){
    try{
      const data=await store.get(item.id);
      if(!img.isConnected)return;
      const cover=data.content.experience?.values?.coverPhoto;
      const photo=[...data.content.photos,...runtime.photos].find(p=>p.id===cover)||runtime.photos[0];
      if(photo)img.src=path(photo.thumb||photo.src);
    }catch{img.hidden=true;}
  }
  function render(){
    if(!dialog.open||local.hidden)return;
    const items=all(),found=selectSaved(items,{search:search.value,favorites:favorites.checked,sort:sort.value});
    count.textContent=items.length+' / '+LIBRARY_LIMIT;
    list.replaceChildren();more.hidden=found.length<=visible;
    empty.hidden=!!found.length;
    empty.textContent=items.length?'조건에 맞는 조합이 없어요.':'마음에 드는 조합을 한 번에 보관하세요. 이 브라우저에 사진과 문구도 함께 저장돼요.';
    if(lastError)status.textContent=lastError;else if(!readFailed)status.textContent='';
    if(prefs.open)error.textContent=lastError;
    filters.hidden=items.length===0;
    for(const item of found.slice(0,visible)){
      const li=node('li','shelf-item'),c=item.composition;
      const load=button('shelf-load','',()=>void run(async()=>{
        const record=item.source==='project'?await store.get(item.id):item;
        const active=getSnapshot();
        await loadSnapshot(record.kind==='project'?record:{...active,composition:record.composition,content:{...active.content,text:{...active.content.text,...record.text}}});
        dialog.close();notify(full(item)?'저장한 조합을 불러왔어요.':'현재 사진에 이전 디자인을 적용했어요.');
      }));
      const art=node('span','shelf-art',full(item)?'':'Aa'),info=node('span','shelf-info'),starred=item.rating>=4;
      const desc=full(item)?[c.spacing==='quiet'?'클래식 에디토리얼':label('palette',c.palette),label('cover',c.cover)].filter(Boolean).join(' · '):'디자인만 적용';
      info.append(node('strong','',item.name),node('span','',desc),node('small','',shortDate.format(item.updatedAt)));
      load.append(art,info);load.setAttribute('aria-label',item.name+' 불러오기 · '+desc);
      const star=button('shelf-star',starred?'★':'☆',()=>void run(async()=>{await patch(item,{rating:starred?0:5});}));
      star.setAttribute('aria-pressed',String(starred));star.setAttribute('aria-label',item.name+' 즐겨찾기');star.title=starred?'즐겨찾기 해제 · 별점 초기화':'즐겨찾기 · 별점 5개';
      const edit=button('shelf-options','•••',()=>{editing=item;copy.hidden=!full(item);fill(item);prefs.showModal();});
      edit.setAttribute('aria-label',item.name+' 더보기');edit.title='이름 · 별점 · 메모 · 보관 해제';
      li.append(load,star,edit);list.append(li);
      if(full(item)){const img=node('img','');img.alt='';img.onerror=()=>img.hidden=true;art.append(img);void thumbnail(img,item);}
    }
  }
  function reset(){search.value='';favorites.checked=false;sort.value='recent';visible=6;dialog.scrollTop=0;}
  const quick=()=>run(async()=>{
    const snap=getSnapshot();
    await read();
    const now=Date.now(),names=new Set(all().map(item=>item.name));
    let serial=names.size+1;
    while(names.has('우리의 조합 '+serial))serial++;
    const name='우리의 조합 '+serial;
    await commit({put:[projectRecord({id:crypto.randomUUID(),name,rating:0,note:'',createdAt:now,updatedAt:now,...snap})]});
    reset();notify('이 기기에 새 조합을 보관했어요.');
  });
  save.onclick=quick;

  dialog.addEventListener('close',()=>list.replaceChildren());
  for(const id of ['library-search','library-favorites','library-sort'])$(id).addEventListener('input',()=>{visible=6;render();});$('library-more').onclick=()=>{visible+=6;render();};
  $('export-current').onclick=()=>download({kind:'sungso-studio-v2-project',version:1,...getSnapshot()},'sungso-studio-project.json');
  $('export-library').onclick=()=>void run(async()=>{const projects=await Promise.all(index.items.map(i=>store.get(i.id)));download({version:1,kind:'sungso-studio-v2-library',items:[...projects,...legacy.map(i=>({...i,kind:'style'}))]},'sungso-studio-v2-library.json');});
  $('import-file').onchange=event=>{const file=event.target.files[0];event.target.value='';if(!file)return;void run(async()=>{
    reset();if(file.size>PROJECT_LIBRARY_BYTES)throw Error('파일 용량이 너무 커요.');const text=await file.text(),data=JSON.parse(text);
    if(data.kind==='sungso-studio-v2-project'){await loadSnapshot(validateSnapshot(data));fill({name:cleanName(data.name),note:cleanNote(data.note),rating:cleanRating(data.rating)});dialog.close();notify('전체 조합을 파일에서 불러왔어요.');}
    else if(data.kind==='sungso-studio-v2-library'){await commit({put:parseProjectLibrary(text).map(i=>({...i,id:crypto.randomUUID()}))});notify('전체 조합 보관함을 가져왔어요. 기존 항목은 그대로예요.');}
    else{const parsed=parseImport(text);if(parsed.kind==='library'){if(all().length+parsed.items.length>LIBRARY_LIMIT)throw Error('기존 항목과 합쳐 40개까지 보관할 수 있어요.');persistLegacy([...parsed.items.map(i=>({...i,id:crypto.randomUUID()})),...legacy]);}else{await loadSnapshot({...getSnapshot(),composition:parsed.composition});fill(parsed);dialog.close();notify('이전 디자인 파일을 적용했어요. 현재 내용은 유지해요.');}}
  });};
  window.addEventListener('storage',event=>{if(event.key===LIBRARY_KEY)void run(read);});
  return {async open(){reset();switchTab(true);dialog.showModal();clearInterval(timer);timer=setInterval(sync,30000);},metadata};
}
