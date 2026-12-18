// Run against local-preview.mjs. Only the loopback artifact and memory store are allowed.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const origin='http://127.0.0.1:'+Number(process.env.STUDIO_V3_PORT||8073);
const session=`
export function registerStudioCleanup(){}
export function logout(){}
export async function studioRequest(name,opts){
  if(name==='accounts'){
    const {emptyAccounts}=await import('/lab/studio-v3/account-core.mjs');
    return {revision:0,accounts:emptyAccounts()};
  }
  const data=await window.memoryRequest(name,opts?.body);
  if(data.error)throw Object.assign(Error(data.error),{status:data.status});
  return data;
}`;
(async()=>{
  const {createMemoryFirestore}=await import('../homehunt/tests/helpers/firestore-memory.mjs');
  const {createStudioStore,validateStudioSnapshot}=await import('../../services/invitation/server/studio.mjs');
  const db=createMemoryFirestore();db.doc=path=>{const a=path.split('/'),id=a.pop();return db.collection(a.join('/')).doc(id);};
  const store=createStudioStore({db}),member={role:'sungwoo',uid:'demo'},errors=[],actions=[];
  let failOnce='';
  const br=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const p=await br.newPage({viewport:{width:1440,height:960}});
  p.setDefaultTimeout(4000);
  const loc=s=>p.locator(s),click=s=>loc(s).click();
  const shot=async name=>{await p.waitForTimeout(300);await p.screenshot({path:'.local/v3-atelier-'+name+'.png'});};
  const snapshot=()=>p.evaluate(async()=> (await import('./studio.mjs')).getSnapshot());
  try{
    p.on('pageerror',e=>{errors.push(e.message);console.log(e.message,e.stack?.slice(0,100));});
    await p.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.origin!==origin||r.request().method()!=='GET')return r.abort();
      if(u.pathname==='/studio-login/session.mjs')return r.fulfill({body:session,contentType:'text/javascript'});
      return r.continue();
    });
    await p.exposeFunction('memoryRequest',async(name,raw)=>{
      if(name.startsWith('draft/'))return {draft:await store.draft(name.slice(6))};
      if(name!=='manage')return {error:'Unsupported'};
      if(!raw)return store.read();
      const body=JSON.parse(raw);actions.push(body.action);
      try{
        const result=await store.change(body,member);
        if(failOnce===body.action){failOnce='';return {error:'응답 확인 실패'};}
        return result;
      }catch(e){return {status:e.status,error:e.message};}
    });
    await p.goto(origin+'/lab/studio-v3/');
    await loc('.publish-now:enabled').waitFor();
    const frame=await (await loc('iframe').elementHandle()).contentFrame();
    await frame.locator('.hero').waitFor();await p.waitForTimeout(800);
    await shot('overview');
    const top='[data-scene=top] .open-row';
    await click(top);
    assert.equal(await loc('.cover-tile').count(),6);
    const before=await snapshot();
    for(const [name,kind,petals] of [['arch','aperture'],['window','aperture'],['light','curtain'],['full','cinema'],['pink','cinema','rose'],['snow','curtain','ivory'],['arch','aperture']]){
      await click('[data-layout='+name+']');
      await loc('[data-layout='+name+'][aria-pressed=true]').waitFor();
      await frame.locator('body[data-cover='+kind+']').waitFor();
      const s=validateStudioSnapshot(await snapshot());
      assert.equal(s.composition.cover,kind);assert.equal(s.composition.spacing==='stationery',name==='arch');
      assert.equal(s.content.experience?.values?.petals||'none',petals||'none');
      for(const key of ['font','palette','album','date','order'])assert.deepEqual(s.composition[key],before.composition[key]);
    }
    await p.waitForTimeout(4400);await shot('covers');
    await click(top);assert.equal(await loc('.scene-row.selected').count(),0);
    await click('#add-scene');await shot('extras');await p.keyboard.press('Escape');
    for(const [id,key,box] of [['cafe-poll','quizzes','wedding-quiz'],['our-issue','profiles','couple-profile'],['after-walk','places','busan-guide']]){
      await click('#add-scene');await click('[data-pack='+id+']');
      await loc('[data-scene="'+box+'"].selected').waitFor();
      const s=validateStudioSnapshot(await snapshot());
      assert.equal(s.content.experience.lists[key].length,2);
      await frame.locator('#'+box).waitFor();
      if(key==='quizzes'){
        await frame.locator('.quiz-choices button').first().click();
        await frame.locator('.quiz-result p').first().waitFor();
      }
    }
    await click('#add-scene');assert(await loc('[data-pack=cafe-poll]').isDisabled());await p.keyboard.press('Escape');
    assert.equal(actions.length,0);
    const save=async()=>{await click('.publish-now');await loc('.publish-feedback:not([hidden])').waitFor();await loc('.publish-now:enabled').waitFor();};
    await save();
    assert.deepEqual(actions,['save','publish']);
    const first=(await store.published()).release;
    assert.equal(first.snapshot.content.experience.lists.quizzes.length,2);
    await save();assert.equal(actions.length,2);
    await click(top);await click('[data-layout=full]');
    failOnce='save';await save();assert.equal(actions.length,3);
    failOnce='publish';await save();await save();
    assert.deepEqual(actions.slice(2),['save','save','publish','publish']);
    const second=await store.read();
    assert.equal(second.releases.length,2);assert.equal(second.drafts.length,1);
    await click('.cloud-trigger');await loc('.cloud-history button:enabled').first().waitFor();await shot('history');
    await click('.cloud-history li:not(.is-live) button');
    await loc('.cloud-confirm button').last().click();
    await loc('.cloud-history li:nth-of-type(3)').waitFor();
    assert.deepEqual((await store.published()).release.snapshot,first.snapshot);
    await click('.cloud-close');
    const state=await store.read();
    await store.change({action:'restore',id:first.id,operationId:crypto.randomUUID(),expectedRevision:state.revision},{role:'sohee',uid:'second'});
    await click('[data-layout=light]');await save();
    assert(await loc('.publish-feedback.failed').isVisible());
    assert.equal((await store.read()).revision,state.revision+1);
    await click('.cloud-trigger');await click('.release-tabs button:nth-child(2)');
    await p.waitForTimeout(160);p.once('dialog',d=>d.accept());await click('.load-quick');await loc('[aria-labelledby=cloud-heading]').waitFor({state:'hidden'});
    assert.equal((await snapshot()).composition.cover,'cinema');
    for(const kind of ['magazine','film','type','diptych']){
      if(await loc(top).getAttribute('aria-expanded')!=='true')await click(top);
      await click('[data-layout='+kind+']');
      await loc('[data-layout='+kind+'][aria-pressed=true]').waitFor();
      await save();
      assert.equal((await store.published()).release.snapshot.composition.cover,kind);
    }
    for(const w of [1100,430,390,320]){
      await p.setViewportSize({width:w,height:810});
      if(await loc(top).getAttribute('aria-expanded')!=='true')await click(top);
      await shot(String(w));
      const bad=await p.evaluate(()=>[...document.querySelectorAll('html,.editor-save,.editor-save button,.edit-scroll,.cover-tile,.cover-tile strong,.scene-rail,.open-row')].filter(b=>b.offsetWidth&&b.scrollWidth>b.clientWidth+2).map(b=>[b.className,b.clientWidth,b.scrollWidth]));
      assert.deepEqual(bad,[],w+' overflow '+JSON.stringify(bad));
    }
    assert.deepEqual(errors,[]);
    console.log('10 covers, 3 content packs, publish, retries, history, restore, conflict, draft load and widths OK');
  }catch(e){await shot('error');throw e;}finally{await br.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
