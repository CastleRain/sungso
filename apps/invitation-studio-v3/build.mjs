import {cp,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {buildStudioV2} from '../invitation-studio-v2/build.mjs';
import {installEdition} from './edition-build.mjs';

// Adapt an unbundled staging tree, never the shipping V2 source or its working store.
function insert(source, marker, replacement) {
  if(source.split(marker).length!==2) throw Error('Unexpected V2 contract: '+marker);
  return source.replace(marker,()=>replacement);
}
export async function buildStudioV3({outDir,connectedSource}){
  if(!outDir||!resolve(outDir).endsWith('studio-v3'))throw Error('Choose an isolated studio-v3 output');
  if(connectedSource) await cp(connectedSource,outDir,{recursive:true,errorOnExist:true,force:false});
  else await buildStudioV2({outDir});
  await installEdition(outDir);
  const backup=connectedSource&&process.env.STUDIO_PAIR_BACKUP;
  if(backup){
    const file=JSON.parse(await readFile(backup,'utf8'));
    if(file.items?.length!==1||file.items[0].content.photos.length!==28||!file.items[0].content.experience.values.hiddenScenes.includes('our-story'))throw Error('Unexpected March backup');
    const {composition,content}=file.items[0];
    await writeFile(join(outDir,'march-recovery.json'),JSON.stringify({items:[{composition,content}]}));
  }
  await writeFile(join(outDir,'together.mjs'),(await readFile(new URL('together.mjs',import.meta.url),'utf8')).replace('__PAIR_BACKUP__',String(Boolean(backup))));
  const transform=async(file,fn)=>{
    const target=join(outDir,file);
    const source=(await readFile(target,'utf8')).replaceAll('/lab/studio-v2/','/lab/studio-v3/');
    await writeFile(target,fn?fn(source):source);
  };
  for(const file of ['library.mjs','workspace.mjs','workspace.css','photos.mjs','crop.mjs','desk.mjs','desk.css','editions.mjs']) await cp(new URL(file,import.meta.url),join(outDir,file));
  for(const file of ['atelier.css','content-packs.mjs']) await cp(new URL(file,import.meta.url),join(outDir,file));
  if(connectedSource){
    await transform('cloud-panel.mjs',source=>{
      source="import {restoreLayout} from './together.mjs';\n"+insert(source,"await loadSnapshot(data.draft.snapshot);","restoreLayout(data.draft); await loadSnapshot(data.draft.snapshot);");
      source=insert(source,"savedFingerprint = fingerprint(data.draft.snapshot);","savedFingerprint = fingerprint(snapshot());");
      const code=insert(source,'  const workStatus=', '  let publishing;\n  const workStatus=');
      const panel=insert(code,'function updateWorkStatus(){','function updateWorkStatus(){if(publishing){publishing.paintStatus();return;}');
      return insert(panel,'  return { open: () => trigger.click() };',`
  publishing=mountPublishing({dialog,trigger,ready,review,snapshot,loadDraft,run,refreshList,workStatus,status,
    getState:()=>state,getSelected:()=>selected,isBusy:()=>busy,accept:data=>{state=data;showState();},
    onRefresh:()=>{pendingWrite=null;},refresh,actions,drafts,releases,members,heading,current,update,publish,share});
  return { open: () => trigger.click() };`)+"\nimport {mountPublishing} from './publishing.mjs';\n";
    });
    await cp(new URL('publishing.mjs',import.meta.url),join(outDir,'publishing.mjs'));
  }
  await transform('runtime.mjs');
  await transform('js/scene-picker.mjs',js=>js.replace('왼쪽에서 ', '편집 패널에서 '));
  await transform('js/scene-demo.mjs',js=>insert(js,'const choice = CHOICES[request.key]',`
    if (['date','calendarMark'].includes(request.key)&&composition?.date==='compact'&&composition.calendarMark==='ring')return '예식 일정 · 달력과 디데이';
    const choice = CHOICES[request.key]`));
  await transform('preview/index.html');
  await transform('index.html',html=>insert(html,'</head>','<link rel="stylesheet" href="./workspace.css"><link rel="stylesheet" href="./desk.css"><link rel="stylesheet" href="./atelier.css"></head>')
    .replace('Our wedding studio · V2','Wedding Studio · V3')
    .replace('두 사람의 초대를 다듬는 곳','이 기기에 자동 저장')
    .replace('href="../studio/">기존 스튜디오 ↗','href="../studio-v2/">Studio V2 ↗')
    .replace('Our wedding studio <small>02</small>','Wedding Studio <small>V3</small>'));
  await transform('studio.mjs',source=>{
    let code=source.replaceAll('sungso_studio_v2_','sungso_studio_v3_')
      .replaceAll('sungso-invitation-studio-v2-content','sungso-invitation-studio-v3-content')
      .replaceAll('V2 작업 초안','V3 작업 초안').replaceAll('현재 V2 내용','현재 V3 내용')
      .replace('디자인 탭에서 표현을 고를 수 있어요.', '아래에서 표현을 고를 수 있어요.')
      .replace('내용 탭에서 바로 고칠 수 있어요.', '이어서 문구를 다듬어 주세요.')
      .replace('V1 내용을 V2로','V1 내용을 V3로');
    code=insert(code,'const panelLayout=mountPanelLayout();','let workspace;');
    code=insert(code,"let extraCategory='전체',extraLimit=6;",`
import {mountPacks,withPreview} from './content-packs.mjs';
const refreshPacks=mountPacks({getSnapshot,loadSnapshot,selectScene,notify,photos:runtime.photos});
let extraCategory='전체',extraLimit=12;`);
    code=insert(code,'function paintExtras(){','function paintExtras(){refreshPacks(extraCategory);');
    code=insert(code,"$('extra-options').append(button);","$('extra-options').append(withPreview(button,section.id,recipe));");
    code=code.replaceAll('extraLimit=6;', 'extraLimit=12;');
    code=insert(code,'function renderRail(){','function renderRail(){if(workspace)return workspace.render();');
    code=insert(code,'renderRail();renderInspector();updateURL();',`
import {mountWorkspace} from './workspace.mjs';
workspace=mountWorkspace({
  read:()=>({composition,currentContent,activeScene,selectedKey,comparing}),
  selectScene,selectGlobal,visibleScenes,toggleScene,reorder,loadSnapshot,notify,contentReady,
  stopDemo,reviewCurrent,apply,previewFirst(){exitComparison();preview(getSnapshot(),{preserve:false});request.firstScene=true;},
  setDrag:value=>{pointerDrag=value;},
  ensureScene(){if(!visibleScenes().some(s=>s.id===activeScene)){activeScene='top';selectedKey='cover';}},
});
renderRail();renderInspector();updateURL();`);
    code=insert(code,'preserve:queued.preserve}:{});','preserve:queued.preserve}:{});if(queued?.firstScene)request.firstScene=true;');
    return insert(code,'request.sent=true;if(request.preserve)',"request.sent=true;if(request.firstScene)post({type:'studio-v3:show-opening'});if(request.preserve)");
  });
  return {outDir,editorVersion:3,schemaVersion:1};
}
