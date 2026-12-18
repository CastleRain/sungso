import {validateSnapshot} from './model.mjs';
import {cleanName,cleanNote,cleanRating,normalizeSaved,LIBRARY_LIMIT} from './js/saved-library.mjs';
import {CONTENT_FILE_BYTES} from './js/content-draft.mjs';

export const PROJECT_LIBRARY_BYTES=CONTENT_FILE_BYTES*LIBRARY_LIMIT;
export function projectRecord(value){
  if(!value||typeof value.id!=='string'||!value.id||value.id.length>80)throw Error('조합 정보를 확인해 주세요.');
  const time=n=>Number.isFinite(n)&&n>=0?Math.floor(n):0;
  const metadata={id:value.id,name:cleanName(value.name)||'우리의 조합',note:cleanNote(value.note),rating:cleanRating(value.rating),createdAt:time(value.createdAt),updatedAt:time(value.updatedAt)};
  if(value.kind==='style')return {...normalizeSaved({...value,...metadata}),kind:'style'};
  const result={...metadata,kind:'project',...validateSnapshot(value)};
  if(JSON.stringify(result).length>CONTENT_FILE_BYTES)throw Error('한 조합의 파일 용량이 너무 커요.');
  return result;
}
export function parseProjectLibrary(text){
  if(typeof text!=='string'||text.length>PROJECT_LIBRARY_BYTES)throw Error('보관함 파일 용량이 너무 커요.');
  const data=JSON.parse(text);
  if(data?.kind!=='sungso-studio-v2-library'||data.version!==1||!Array.isArray(data.items)||data.items.length>LIBRARY_LIMIT)throw Error('V2 보관함 파일 형식을 확인해 주세요.');
  const items=data.items.map(projectRecord);
  if(new Set(items.map(i=>i.id)).size!==items.length)throw Error('중복된 조합이 있어요.');
  return items;
}
const metadata=({content,...record})=>record;
/** A separate IndexedDB keeps complete projects out of the V1 localStorage library.
 * The small index is read for browsing; photos/media are fetched only on load/export.
 * Index revision and project writes commit in one transaction across browser tabs. */
export function createProjectLibrary(indexedDB=globalThis.indexedDB){
  let opening;
  const open=()=>opening??=new Promise((resolve,reject)=>{
    if(!indexedDB){reject(Error('이 기기에 조합을 저장할 수 없어요. 파일 보관을 이용해 주세요.'));return;}
    const request=indexedDB.open('sungso-invitation-studio-v2-library',1);
    request.onupgradeneeded=()=>{request.result.createObjectStore('projects',{keyPath:'id'});request.result.createObjectStore('meta');};
    request.onerror=()=>reject(request.error);request.onblocked=()=>reject(Error('다른 스튜디오 창을 닫고 다시 열어 주세요.'));
    request.onsuccess=()=>{request.result.onversionchange=()=>request.result.close();resolve(request.result);};
  });
  async function read(){const db=await open();return new Promise((resolve,reject)=>{const tx=db.transaction('meta'),r=tx.objectStore('meta').get('index');r.onsuccess=()=>resolve(r.result||{revision:0,items:[]});r.onerror=()=>reject(r.error);});}
  async function get(id){const db=await open();return new Promise((resolve,reject)=>{const tx=db.transaction('projects'),r=tx.objectStore('projects').get(id);r.onsuccess=()=>{try{if(!r.result)throw Error('다른 창에서 보관 해제된 조합이에요. 목록을 새로 확인해 주세요.');resolve(projectRecord(r.result));}catch(e){reject(e);}};r.onerror=()=>reject(r.error);});}
  async function commit(expectedRevision,{put=[],remove=[],patch=null,legacyCount=0}={}){
    const clean=put.map(projectRecord),db=await open();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(['projects','meta'],'readwrite'),projects=tx.objectStore('projects'),meta=tx.objectStore('meta');let result,error;
      const fail=e=>{error=e;tx.abort();};
      const request=meta.get('index');
      request.onsuccess=()=>{
        const old=request.result||{revision:0,items:[]};
        if(old.revision!==expectedRevision){fail(Error('다른 창의 보관함이 바뀌었어요. 목록을 확인한 뒤 다시 저장해 주세요.'));return;}
        let items=old.items.filter(i=>!remove.includes(i.id));
        for(const id of remove)projects.delete(id);
        for(const record of clean){items=items.filter(i=>i.id!==record.id);items.push(metadata(record));projects.put(record);}
        const finish=()=>{
          if(items.length+legacyCount>LIBRARY_LIMIT){fail(Error('기존 디자인을 포함해 40개까지 보관할 수 있어요.'));return;}
          result={revision:old.revision+1,items};meta.put(result,'index');
        };
        if(patch){const r=projects.get(patch.id);r.onsuccess=()=>{try{if(!r.result){fail(Error('조합을 찾지 못했어요.'));return;}const next=projectRecord({...r.result,name:patch.name,note:patch.note,rating:patch.rating,updatedAt:Date.now()});projects.put(next);items=items.map(i=>i.id===next.id?metadata(next):i);finish();}catch(e){fail(e);}};}
        else finish();
      };
      tx.oncomplete=()=>resolve(result);tx.onabort=tx.onerror=()=>reject(error||tx.error||Error('조합을 저장하지 못했어요. 현재 작업은 남아 있어요.'));
    });
  }
  return {read,get,commit,async close(){(await opening)?.close();}};
}
