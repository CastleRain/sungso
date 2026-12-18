const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const assert=require('node:assert/strict');
const origin='http://127.0.0.1:'+Number(process.env.STUDIO_V3_PORT||8075);
const url=origin+'/lab/studio-v3/';
(async()=>{
 const {validateStudioSnapshot}=await import('../../services/invitation/server/studio.mjs');
 const br=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 try{
 const p=await br.newPage({viewport:{width:1440,height:940}}),errors=[];
 await p.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'?r.continue():r.abort());
 p.on('pageerror',e=>{errors.push(e.message);console.log('error',e.message)});
 const snap=()=>p.evaluate(async()=> (await import('./studio.mjs')).getSnapshot());
 p.setDefaultTimeout(5000);
 await p.goto(url);await p.waitForSelector('.style-chip');await p.waitForTimeout(750);
 const frame=await (await p.locator('iframe').elementHandle()).contentFrame();
 await p.locator('[data-scene=top] .open-row').click();
 const choices=['magazine','film','type','diptych'];
 for(const name of choices){
  await p.locator('[data-layout='+name+']').click();
  await frame.locator('.hero[data-spread='+name+']').waitFor();
  const s=validateStudioSnapshot(await snap());
  assert.equal(s.composition.cover,name);
  assert.equal(await frame.evaluate(()=>new Set([...document.querySelectorAll('.hero-photo img,.with-pair .paired-photo img')].map(n=>n.src.replace(/-\d+\.webp$/,'.webp'))).size),['film','diptych'].includes(name)?2:1);
  await p.waitForTimeout(1700);
  await frame.locator('.hero').screenshot({path:'.local/v3-layout-'+name+'.png'});
  if(name==='film')await p.screenshot({path:'.local/v3-layout-editor.png'});
 }
 await p.locator('#add-scene').click();
 const before=await snap(),samples=p.locator('#add-dialog .sample-choice details');
 assert.equal(await samples.count(),15);
 for(const d of await samples.all()){
  await d.locator('summary').click();
  assert((await d.locator('p').count())>0);
  await d.locator('summary').click();
 }
 assert.deepEqual(await snap(),before);await p.keyboard.press('Escape');
 for(const w of [320,390,430,1100,1440]){
  await p.setViewportSize({width:w,height:w===320?620:844});
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 const g=await br.newPage({reducedMotion:'reduce'});
 g.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
 g.setDefaultTimeout(4600);
 await g.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'?r.continue():r.abort());
 for(const name of choices){
  await g.goto(url+'preview/?version=1&cover='+name+'&spacing=stationery&motion=still');
  await g.waitForSelector('.hero[data-spread='+name+']');
  await g.evaluate(()=>document.fonts.ready);
  await g.waitForTimeout(350);
  for(const width of [320,390,430,1100,1440]){
   await g.setViewportSize({width,height:width===320?600:844});
   await g.waitForTimeout(90);
   const state=await g.evaluate(()=>{
    const h=document.querySelector('.hero'),rect=n=>n.getBoundingClientRect();
    const paired=h.classList.contains('with-pair'),pics=[h.querySelector('.hero-photo img')];
    if(paired)pics.push(h.querySelector('.paired-photo img'));
    const bad=[...h.querySelectorAll('.issue-title,.hero-letter,.hero-details,.hero-date,.hero-photo,.paired-photo,.hero-names')].filter(n=>n.offsetWidth&&(rect(n).left<rect(h).left-1||rect(n).right>rect(h).right+1||n.scrollWidth>n.clientWidth+3||rect(n).bottom>rect(h).bottom+2)).map(n=>n.className);
    return {width:document.documentElement.scrollWidth,paired,bad,loaded:pics.every(n=>n.naturalWidth>0&&n.width>60&&n.height>60),height:h.offsetHeight};
   });
   if(width===390)await g.screenshot({path:'.local/v3-page-'+name+'.png'});
   assert(state.width<=width&&state.bad.length===0&&state.loaded&&state.paired===['film','diptych'].includes(name),name+' '+width+' '+JSON.stringify(state));
  }
 }
 assert.deepEqual(errors,[]);
 console.log('Four distinct layouts validated in studio, snapshot and preview at 5 widths. 15 previews left the draft unchanged.');
 }finally{await br.close();}
})().catch(e=>{console.error(e);process.exitCode=1})
