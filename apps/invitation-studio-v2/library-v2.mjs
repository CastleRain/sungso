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
  function render(){
    const found=selectSaved(all(),{search:$('library-search').value,favorites:$('library-favorites').checked,sort:$('library-sort').value});$('library-list').replaceChildren();$('library-more').hidden=found.length<=visible;
    if(lastError)$('library-status').textContent=lastError;else if(!readFailed)$('library-status').textContent=`이 기기에 ${all().length} / ${LIBRARY_LIMIT}개 · 전체 조합 ${index.items.length}개 · 이전 디자인 ${legacy.length}개`;
    for(const item of found.slice(0,visible)){
      const li=document.createElement('li'),name=document.createElement('strong'),note=document.createElement('p'),scope=document.createElement('small');name.textContent=item.name;note.textContent=`${'★'.repeat(item.rating)} ${item.note}`;scope.textContent=item.source==='project'&&item.kind==='project'?'전체 조합 · 문구·사진·꽃잎·모션 포함':'이전 디자인 · 현재 사진과 확장 기능 유지';
      const load=document.createElement('button');load.textContent=item.source==='project'&&item.kind==='project'?'이 조합으로 불러오기':'현재 내용에 디자인 적용';load.onclick=()=>void run(async()=>{const record=item.source==='project'?await store.get(item.id):item;await loadSnapshot(record.kind==='project'?record:{...getSnapshot(),composition:record.composition,content:{...getSnapshot().content,text:{...getSnapshot().content.text,...record.text}}});fill(item);dialog.close();notify(record.kind==='project'?'문구·사진·확장 기능까지 같은 조합으로 불러왔어요.':'이전 디자인을 적용했어요. 현재 사진과 확장 기능은 유지했어요.');});
      const edit=document.createElement('button');edit.textContent='이름·별점 수정';edit.onclick=()=>{editing=item;fill(item);$('save-combination').textContent='이름·별점·메모 저장';$('combination-name').focus();};
      const remove=document.createElement('button');remove.textContent='보관 해제';remove.onclick=()=>{if(confirm(`‘${item.name}’을 이 기기 보관함에서 삭제할까요?`))void run(async()=>{if(item.source==='legacy')persistLegacy(legacy.filter(r=>r.id!==item.id));else await commit({remove:[item.id]});if(editing?.id===item.id){editing=null;$('save-combination').textContent='전체 조합 새로 보관 ＋';}});};li.append(name,scope,note,load,edit,remove);$('library-list').append(li);
    }
  }
  $('save-combination').onclick=()=>void run(async()=>{
    if(editing){if(editing.source==='legacy')persistLegacy(updateSaved(legacy,editing.id,metadata()));else await commit({patch:{id:editing.id,...metadata()}});editing=null;$('save-combination').textContent='전체 조합 새로 보관 ＋';notify('이름과 메모를 저장했어요.');return;}
    const now=Date.now();await commit({put:[projectRecord({id:crypto.randomUUID(),...metadata(),createdAt:now,updatedAt:now,...getSnapshot()})]});notify('문구·사진·꽃잎·모션까지 이 기기에 보관했어요. 공동 저장과 공개는 별도예요.');
  });
  for(const id of ['library-search','library-favorites','library-sort'])$(id).addEventListener('input',()=>{visible=6;render();});$('library-more').onclick=()=>{visible+=6;render();};
  $('export-current').onclick=()=>download({kind:'sungso-studio-v2-project',version:1,...metadata(),...getSnapshot()},'sungso-studio-project.json');
  $('export-library').onclick=()=>void run(async()=>{const projects=await Promise.all(index.items.map(i=>store.get(i.id)));download({version:1,kind:'sungso-studio-v2-library',items:[...projects,...legacy.map(i=>({...i,kind:'style'}))]},'sungso-studio-v2-library.json');});
  $('import-file').onchange=event=>{const file=event.target.files[0];event.target.value='';if(!file)return;void run(async()=>{
    if(file.size>PROJECT_LIBRARY_BYTES)throw Error('파일 용량이 너무 커요.');const text=await file.text(),data=JSON.parse(text);
    if(data.kind==='sungso-studio-v2-project'){await loadSnapshot(validateSnapshot(data));fill({name:cleanName(data.name),note:cleanNote(data.note),rating:cleanRating(data.rating)});dialog.close();notify('전체 조합을 파일에서 불러왔어요.');}
    else if(data.kind==='sungso-studio-v2-library'){await commit({put:parseProjectLibrary(text).map(i=>({...i,id:crypto.randomUUID()}))});notify('전체 조합 보관함을 가져왔어요. 기존 항목은 그대로예요.');}
    else{const parsed=parseImport(text);if(parsed.kind==='library'){if(all().length+parsed.items.length>LIBRARY_LIMIT)throw Error('기존 항목과 합쳐 40개까지 보관할 수 있어요.');persistLegacy([...parsed.items.map(i=>({...i,id:crypto.randomUUID()})),...legacy]);}else{await loadSnapshot({...getSnapshot(),composition:parsed.composition});fill(parsed);dialog.close();notify('이전 디자인 파일을 적용했어요. 현재 내용은 유지해요.');}}
  });};
  window.addEventListener('storage',event=>{if(event.key===LIBRARY_KEY)void run(read);});
  return {async open(){dialog.showModal();await run(read);},metadata};
}
