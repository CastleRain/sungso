import {studioRequest} from '/studio-login/session.mjs';
import {CHOICES} from './js/composition.mjs';

// Only this reserved slot can be replaced by quick saves. Published versions
// have their own immutable snapshots, independent of this working draft.
const slot='27360306-2027-4030-8100-030615302027';
const marker='Studio V3 · 빠른 저장 전용';
const clock=new Intl.DateTimeFormat('ko-KR',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Seoul'});
const post=body=>studioRequest('manage',{method:'POST',body:JSON.stringify(body)});
const id=()=>crypto.randomUUID();
function titleOf({composition:c,content},version){
  const kind=content.experience?.values?.petals;
  const cover=c.cover==='aperture'?(c.spacing==='stationery'?'아치':'열리는 창'):c.cover==='curtain'?'커튼':c.cover==='cinema'?'시네마':CHOICES.cover.find(p=>p.id===c.cover)?.label||'표지';
  const accent=kind==='rose'?'장미':kind==='ivory'?'아이보리':CHOICES.palette.find(p=>p.id===c.palette)?.label;
  return ('#'+version+'  '+cover+' · '+(accent||'기본')).slice(0,32);
}
const button=(text,cls)=>Object.assign(document.createElement('button'),{type:'button',textContent:text,className:cls});

// The server accepts separate save and publish operations. Retain each exact
// operation on transport failures. A retry must never publish a newer draft.
export function quickWriter({getState,accept,request=post,readBack=()=>studioRequest('draft/'+slot)}){
  let pending;
  return async function publish(snapshot,progress){
    const state=getState(),existing=state.drafts.find(d=>d.id===slot);
    if(existing&&existing.note!==marker)throw Error('빠른 저장용 초안이 변경됐어요. 공개 기록에서 확인해 주세요.');
    if(!existing&&state.drafts.length>=40)throw Error('공동 초안이 40개예요. 공개 기록에서 기존 초안을 선택해 저장해 주세요.');
    const key=JSON.stringify(snapshot);
    if(!pending||pending.key!==key||pending.revision!==state.revision){
      const save={action:'save',operationId:id(),expectedRevision:state.revision,id:slot,expectedDraftRevision:existing?.revision||0,
        name:titleOf(snapshot,(existing?.revision||0)+1),note:marker,rating:0,snapshot};
      pending={save,key,revision:state.revision};
    }
    if(!pending.publish){
      progress('저장 중…');
      const data=await request(pending.save);
      const d=data.drafts.find(x=>x.id===slot);
      if(!d||d.revision!==pending.save.expectedDraftRevision+1||data.revision!==pending.revision+1){
        pending=null;throw Error('다른 저장이 있어 공개를 멈췄어요. 공개 기록을 확인해 주세요.');
      }
      pending.revision=data.revision;
      pending.publish={action:'publish',id:slot,operationId:id(),expectedRevision:data.revision,expectedDraftRevision:d.revision};
      accept(data);
    }
    // Older deployments can silently normalize a new cover to 'cinema'.
    // Check the saved revision before allowing that snapshot to go live.
    const requested=pending.save.snapshot.composition.cover;
    if(['magazine','film','type','diptych'].includes(requested)&&!pending.checked){
      progress('표지 확인 중…');
      const {draft}=await readBack();
      if(draft?.revision!==pending.publish.expectedDraftRevision||draft.snapshot?.composition?.cover!==requested){
        pending=null;
        throw Error('저장된 표지가 달라 공개를 멈췄어요. 편집 화면을 유지한 채 다시 저장해 주세요.');
      }
      pending.checked=true;
    }
    progress('공개 중…');
    const data=await request(pending.publish),sent=pending.publish.operationId;
    pending=null;
    accept(data);
    if(data.published!==sent)throw Error('다른 공개본이 있어요. 공개 기록에서 최신 내용을 확인해 주세요.');
    return sent;
  };
}

export function mountPublishing({dialog,trigger,ready,review,snapshot,loadDraft,run,refreshList,workStatus,status,
    getState,getSelected,isBusy,accept,onRefresh,refresh,actions,drafts,releases,members,heading,current,update,publish,share}){
  const quick=button('저장하고 공개','publish-now');
  quick.title='디자인·문구·사진을 두 사람의 공동 초안에 저장하고 하객 화면에 바로 반영해요. 계좌는 별도로 반영해요.';
  quick.disabled=true;trigger.after(quick);
  const footer=document.createElement('div');
  footer.className='publish-feedback';footer.setAttribute('role','status');footer.hidden=true;
  document.querySelector('.editor-save').before(footer);
  const display=(message,error=false)=>{
    footer.hidden=!message;footer.classList.toggle('failed',error);footer.textContent=message;
  };
  const historyLabel=releases.previousElementSibling;
  historyLabel.textContent='최근 공개본 20개까지 보관해요';
  const draftLabel=refresh.previousElementSibling;
  const privateBox=document.createElement('details'),summary=document.createElement('summary');
  summary.textContent='이름 붙여 비공개로 보관';privateBox.append(summary,...dialog.querySelectorAll(':scope > label'),actions);
  heading.textContent='공개 기록';
  members.textContent='최근 20개를 보관해요. 복원하면 하객 화면만 바뀌고, 편집 중인 내용은 그대로 남아요.';
  const tabRow=document.createElement('div');tabRow.className='release-tabs';
  const historyTab=button('공개 기록',''),privateTab=button('공동 초안','');
  tabRow.append(historyTab,privateTab,refresh);status.after(tabRow);
  tabRow.after(historyLabel,releases,privateBox,draftLabel,drafts);
  const tab=history=>{
    historyTab.setAttribute('aria-pressed',String(history));privateTab.setAttribute('aria-pressed',String(!history));
    historyLabel.hidden=releases.hidden=!history;
    privateBox.hidden=draftLabel.hidden=drafts.hidden=history;
    heading.textContent=history?'공개 기록':'공동 초안';
    members.textContent=history?'복원하면 하객 화면이 바뀌어요. 편집 중인 작업은 그대로 남아요.':'두 사람만 볼 수 있어요. 하객에게 보여줄 때는 편집 화면에서 ‘저장하고 공개’를 눌러 주세요.';
  };
  historyTab.onclick=()=>tab(true);privateTab.onclick=()=>tab(false);
  tab(!dialog.open);
  const quickEdit=button('마지막 빠른 저장 불러오기','load-quick');
  const resume=button('최근 작업 열기','resume-latest');
  workStatus.after(resume);
  resume.onclick=()=>quickEdit.click();
  tabRow.before(quickEdit);
  quickEdit.onclick=()=>void run(async()=>{
    if(!confirm('현재 편집 작업을 마지막 빠른 저장으로 바꿀까요? 하객 화면은 그대로예요.'))return;
    await loadDraft(slot);needsRefresh=false;
    dialog.close();display('마지막 빠른 저장으로 편집을 이어갑니다.');
  });
  function paintStatus(){
    const s=getState(),selected=getSelected(),active=s?.releases.find(r=>r.id===s.published);
    const source=selected&&selected.id!==slot?'편집 중  '+selected.name:'이 기기에 자동 저장';
    workStatus.textContent=source+(s?'  /  공개 중  '+(active?.name||'기존 VER5.6'):'  /  공개 기록 확인 중');
  }
  function paint(){
    const s=getState(),d=s?.drafts.find(entry=>entry.id===slot&&entry.note===marker);
    quickEdit.hidden=resume.hidden=!d;
    resume.disabled=isBusy();paintStatus();
    if(d)quickEdit.textContent='마지막 빠른 저장 불러오기 · '+clock.format(d.updatedAt);
    const active=s?.releases.find(r=>r.id===s.published);
    if(active)current.textContent='공개 중  ·  '+active.name+'  ·  '+(active.editor==='sohee'?'소희':'성우');
    for(const [i,row] of [...releases.querySelectorAll('li')].entries()){
      const r=s?.releases[i];if(!r)continue;
      row.querySelector('small').textContent=(r.editor==='sohee'?'소희':'성우')+' · '+clock.format(r.createdAt);
      const current=r.id===s.published;
      row.classList.toggle('is-live',current);row.querySelector('button').disabled=current||isBusy();
    }
    // The fast slot stays separate from the pair's named drafts.
    [...drafts.children].forEach((li,i)=>li.hidden=s?.drafts[i]?.id===slot&&Boolean(d));
    if(getSelected()?.id===slot)update.disabled=publish.disabled=share.disabled=true;
    quick.disabled=isBusy()||!s;
    if(!s&&!isBusy())workStatus.textContent='연결 대기 중 · 공개 기록에서 다시 연결할 수 있어요.';
  }
  document.addEventListener('pair:state',({detail})=>{
    if(!isBusy()&&(!getState()||detail.revision>getState().revision)){onRefresh();accept(detail);}
  });
  const observer=new MutationObserver(paint);
  observer.observe(dialog,{attributes:true,attributeFilter:['aria-busy']});
  observer.observe(drafts,{childList:true});
  paint();
  const save=quickWriter({getState,accept});
  let generation=0,lastPublished='',needsRefresh=false;
  document.addEventListener('studio-v2:change',()=>{
    generation++;
    if(!isBusy()&&!needsRefresh)display('');
  });
  refresh.addEventListener('click',()=>{needsRefresh=false;display('');});
  trigger.addEventListener('click',()=>{
    tab(true);dialog.scrollTop=0;
    if(!isBusy()&&getState())void run(async()=>{
      const before=getState().revision;await refreshList();
      if(getState().revision!==before){
        needsRefresh=true;status.textContent='다른 저장이 있어요. 최신 내용을 확인하고 목록 새로고침을 눌러 주세요.';
      }
    });
  });
  quick.addEventListener('click',async()=>{
    if(isBusy())return;
    if(needsRefresh){trigger.click();return;}
    if(document.body.dataset.compare==='true'){display('비교를 종료하고 현재 작업을 확인해 주세요.',true);return;}
    const issue=review?.()[0];
    if(issue){display(issue.text,true);document.querySelector('.audit-open')?.click();return;}
    const value=snapshot(),now=generation,s=getState();
    if(lastPublished===s.published&&lastPublished&&lastPublishedGeneration===now){
      display('이미 하객에게 공개한 내용이에요.');return;
    }
    await run(async()=>{
      try{
        onRefresh();
        lastPublished=await save(value,label=>quick.textContent=label);
        lastPublishedGeneration=now;
        status.textContent='공개했어요. 이전 버전도 아래에서 확인할 수 있어요.';
        display(now===generation?'공개했어요. 하객 화면을 새로 열면 반영돼요.':'저장할 때의 내용을 공개했어요. 이후 수정은 아직 기기에 있어요.');
      }catch(e){
        const message=e.message||'저장 결과를 확인하지 못했어요. 공개 기록을 확인해 주세요.';
        needsRefresh=e.status===409||e.code==='CONFLICT';
        display(message,true);status.textContent=message;
      }finally{quick.textContent='저장하고 공개';}
    });
  });
  let lastPublishedGeneration=-1;
  ready.then(()=>{
    if(!isBusy()&&!getState())void run(refreshList);
  }).catch(()=>display('기기 초안을 확인하지 못했어요. 다시 열어 주세요.',true));
  return {paintStatus};
}
