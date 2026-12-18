// Same-origin, local-only build checks. Browser never contacts the real API.
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const base='http://127.0.0.1:'+(process.env.STUDIO_V3_PORT||8062),editor=base+'/lab/studio-v3/';
const root=path.resolve(process.argv[2]),guest=fs.readFileSync(path.join(root,'functions/gateway.func/published.html'),'utf8');
(async()=>{
 const br=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 const errors=[];
 try{
 const p=await br.newPage({viewport:{width:1360,height:900},hasTouch:true});
 p.setDefaultTimeout(4400);
 const shot=async name=>{await p.waitForTimeout(150);await p.screenshot({path:'.local/v3-'+name+'.png'});};
 let snapshot,networkDelay=0,filmRequests=0,blockFilm=false;
 await p.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.origin==='https://sungso-homehunt-api.onrender.com'&&['OPTIONS','GET'].includes(r.request().method())){
     const headers={'access-control-allow-origin':base,'access-control-allow-methods':'GET','access-control-allow-headers':'content-type'};
     if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
     return new Promise(resolve=>setTimeout(resolve,networkDelay)).then(()=>r.fulfill({headers,json:{ok:true,sides:[],messages:[],photos:[]}})).catch(()=>{});
   }
   if(r.request().method()!=='GET')return r.abort();
   if(u.origin!==base)return r.abort();
   if(u.pathname==='/published/assets/letter-01.mp4'){
     filmRequests++;
     if(blockFilm)return r.abort();
   }
   if(u.pathname==='/')return r.fulfill({contentType:'text/html; charset=utf-8',body:guest.replace('<!--PUBLICATION-->','<script id="wedding-publication" type="application/json">'+JSON.stringify({id:'fixture',snapshot})+'</script>')});
   if(u.pathname.startsWith('/published/')||u.pathname.startsWith('/v6/')){
     const f=path.join(root,'static',u.pathname);
     if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f,...(f.endsWith('.mjs')?{contentType:'text/javascript'}:{})});
   }
   return r.continue();
 });
 p.on('pageerror',e=>{console.log(e.stack.slice(0,250));errors.push(e.message);});
 p.on('console',m=>{if(m.type()==='error'&&m.text().startsWith('Invitation ')){console.log(m.text().slice(0,220));errors.push(m.text().slice(0,90))}});
 p.on('response',r=>{if(r.status()>=400)console.log('response error',new URL(r.url()).pathname,r.status())});
 const $=s=>p.locator(s),first=id=>$('.first-choice[data-first='+id+']'),open=async id=>{const b=$('#scene-list [data-scene='+id+'] .open-row');if(await b.getAttribute('aria-expanded')!=='true')await b.click()};
 await p.goto(editor);await $('#scene-list .open-row').first().waitFor();
 let preview=await (await $('#invitation-preview').elementHandle()).contentFrame();
 const inside=s=>preview.locator(s);
 await p.waitForTimeout(650);
 await $('#open-presets').click();await $('#preset-dialog .classic-option:not(.quiet-option)').click();
 await inside('body[data-cover=aperture][data-spacing=stationery]').waitFor();
 await p.waitForTimeout(3100);await shot('arch');
 await open('wedding-day');await $('.date-option').waitFor();
 assert.equal(await $('.date-option').getAttribute('aria-pressed'),'true');
 await $('.edition-calendar .edition-replay').click();await inside('body[data-calendar-mark=original]').waitFor();
 await $('.date-option').click();await inside('body[data-calendar-mark=ring]').waitFor();
 await p.waitForTimeout(2700);await shot('calendar-editor');
 await open('opening');await first('wax').click();await inside('.mail-wax').waitFor();await shot('wax');
 assert.equal(filmRequests,0);
 await inside('.mail-wax').click();await p.waitForTimeout(1220);await shot('note');
 assert(await inside('.mail-film').evaluate(e=>e.currentTime>0&&e.muted&&e.playsInline&&!e.error));
 await inside('.first-letter').waitFor({state:'hidden'});assert(await preview.evaluate(()=>sungsoIntro.running));
 await first('scratch').click();await inside('.mail-star').first().waitFor();await shot('stars');
 await inside('.mail-star').nth(1).click();await inside('.mail-star').nth(1).click();assert.equal(await inside('.mail-star[aria-pressed=true]').count(),1);
 await inside('.mail-star').first().click();await inside('.mail-star').last().click();
 await inside('.first-letter').waitFor({state:'hidden'});assert(await preview.evaluate(()=>sungsoIntro.running));
 await $('#replay-scene').click();await inside('.mail-skip').click();await open('gallery');assert.equal(await inside('.first-letter').count(),0);
 await p.reload();await open('opening');await first('scratch').waitFor();await p.waitForTimeout(450);
 preview=await (await $('#invitation-preview').elementHandle()).contentFrame();
 assert.equal(await first('scratch').getAttribute('aria-pressed'),'true');
 const source=await p.evaluate(async()=>{const s=await import('./studio.mjs');return s.getSnapshot();});
 const {validateStudioSnapshot}=await import('../../services/invitation/server/studio.mjs');
 snapshot=validateStudioSnapshot(source);assert.equal(snapshot.content.experience.values.opening,'scratch');assert.equal(snapshot.composition.cover,'aperture');
 assert.equal(snapshot.composition.calendarMark,'ring');
 await p.setViewportSize({width:320,height:710});
 await first('wax').tap();await inside('.mail-wax').waitFor();await inside('.mail-skip').tap();
 await $('.return-edit').click();await first('none').click();
 await $('.return-edit').click();assert.equal(await inside('.mail-wax').count(),0);
 await p.setViewportSize({width:1360,height:900});
 console.log('V3 preview, interactions and drafts OK');
 for(const [width,height] of [[320,610],[390,844],[430,932],[1440,900]]){
   await p.setViewportSize({width,height});await p.goto(base+'/');await $('.mail-star').first().waitFor();
   await $('.mail-skip').click();await p.waitForTimeout(400);
   const r=await p.evaluate(()=>{
     const rect=s=>document.querySelector(s).getBoundingClientRect();
     return [document.documentElement.scrollWidth,rect('.hero-letter').bottom,rect('.hero-photo').top,rect('.hero-photo').bottom,rect('.hero-details').top,rect('.hero-venue').bottom,rect('.hero').bottom,rect('.hero').width].map(Math.round);
   });
   console.log('guest geometry',width,r.join(' '));await shot('letter'+width);
   assert(r[0]<=width+1&&r[1]<=r[2]&&r[3]<=r[4]+1&&r[5]<=r[6]&&r[7]<=480);
   for(const id of ['invitation','wedding-day','gallery','location']){
     const sec=$('#'+id);await sec.evaluate(n=>n.scrollIntoView({behavior:'instant'}));
     await p.waitForTimeout(800);
     await sec.screenshot({path:'.local/v3-'+id+width+'.png',animations:'disabled'});
     if(id==='wedding-day'){
       const m=await sec.evaluate(n=>{
         const rect=s=>n.querySelector(s).getBoundingClientRect();
         return [rect('.calendar').width,rect('td').height,rect('.countdown').top-rect('.calendar').bottom,rect('.save-date-action').top-rect('.countdown').bottom,n.scrollWidth-n.clientWidth];
       });
       console.log('calendar',width,m);
       assert(m[0]>=width*.8||m[0]>=330);assert(m[1]>=35&&Math.abs(m[2])<2&&m[3]>0&&m[4]<=1);
     }
   }
 }
 await p.setViewportSize({width:390,height:844});
 snapshot.content.experience.values.opening='wax';
 networkDelay=3400;
 await p.goto(base+'/');await $('.mail-wax').waitFor({timeout:1850});await shot('guestwax');
 await $('.mail-wax').press('Enter');
 await p.waitForFunction(()=>document.querySelector('.mail-film')?.currentTime>1.95);
 assert.equal(await $('.mail-wax').evaluate(n=>getComputedStyle(n).opacity),'1');
 await shot('guestnote');
 await $('.first-letter').waitFor({state:'hidden'});
 assert(await p.evaluate(()=>sungsoIntro.running));
 networkDelay=0;
 await p.waitForTimeout(2450);await shot('guestarch');
 assert.equal(await $('.first-letter').count(),0);
 assert.equal(await $('body').innerText().then(s=>s.includes('일부 기능을 준비하지 못했어요')),false);
 await $('#wedding-day .save-date-action').click();await $('#calendar-dialog[open]').waitFor();await p.keyboard.press('Escape');
 blockFilm=true;
 await p.goto(base+'/');await $('.mail-wax').click();await $('.first-letter.print-only').waitFor();
 await $('.first-letter').waitFor({state:'hidden'});blockFilm=false;
 const requests=filmRequests;
 const changed=structuredClone(snapshot);
 changed.content.experience.values.weddingDate='2027-05-22';
 const original=snapshot;snapshot=changed;
 await p.goto(base+'/');await $('.mail-wax').click();await $('.first-letter.print-only').waitFor();
 assert.equal(filmRequests,requests);await $('.mail-skip').click();
 assert.equal(await $('.calendar .wedding-day span').textContent(),'22');
 assert.equal(await $('.calendar>.sr-only').textContent(),'2027년 5월');
 assert.equal(await $('.calendar').getAttribute('data-month'),'5월');
 assert.match(await $('.edition-date').innerText(),/^2027년 5월 22일 토요일/);
 assert(!await $('.date-copy').isVisible());
 assert.equal(await $('.calendar tbody tr').count(),6);
 snapshot=original;
 await p.goto(base+'/?test=deep#location');await $('body.upper-scenes-ready').waitFor();assert.equal(await $('.first-letter').count(),0);
 await p.waitForFunction(()=>{const r=document.querySelector('#location').getBoundingClientRect();return r.top<innerHeight&&r.bottom>0});
 await p.emulateMedia({reducedMotion:'reduce'});await p.goto(base+'/');await $('body.upper-scenes-ready').waitFor();assert.equal(await $('.first-letter').count(),0);
 await p.emulateMedia({reducedMotion:'no-preference'});
 snapshot.content.experience.values.opening='scratch';
 await p.goto(base+'/');await $('.mail-star').first().waitFor();
 await shot('gueststars');
 for(const i of [2,0,1])await $('.mail-star').nth(i).tap();
 assert.equal(await $('.mail-star[aria-pressed=true]').count(),3);
 await $('.first-letter').waitFor({state:'hidden'});
 await p.goto(base+'/');await $('.mail-star').first().waitFor();
 const pts=await $('.mail-star').evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}));
 await p.mouse.move(...pts[0]);await p.mouse.down();for(const [x,y]of pts.slice(1))await p.mouse.move(x,y,{steps:10});
 await p.mouse.up();assert.equal(await $('.mail-star[aria-pressed=true]').count(),3);
 await $('.first-letter').waitFor({state:'hidden'});
 await p.goto(base+'/');await $('.mail-star').first().waitFor();await p.keyboard.press('Escape');await $('.first-letter').waitFor({state:'hidden'});
 snapshot.composition.motion='still';
 await p.goto(base+'/');await $('body.upper-scenes-ready').waitFor();assert.equal(await $('.first-letter').count(),0);
 snapshot.composition.motion='signature';
 snapshot.content.experience.values.opening='none';snapshot.composition.cover='cinema';
 snapshot.composition.calendarMark='original';
 await p.goto(base+'/');await $('body.upper-scenes-ready').waitFor();assert.equal(await $('.first-letter').count(),0);
 assert(!await $('.edition-date').isVisible());assert(await $('.date-copy').isVisible());
 snapshot.composition.navigation='compact';
 snapshot.composition.motion='still';
 for(const cover of ['magazine','film','type','diptych']){
   snapshot.composition.cover=cover;
   await p.goto(base+'/');await $('body.upper-scenes-ready .hero[data-spread='+cover+']').waitFor();
   await p.waitForFunction(()=>!window.sungsoIntro?.running);
   await p.evaluate(()=>document.fonts.ready);
   assert.equal(await $('.hero.with-pair').count(),['film','diptych'].includes(cover)?1:0);
   await p.evaluate(()=>scrollTo({top:1200,behavior:'instant'}));
   await p.waitForFunction(()=>document.querySelector('.experience-dock').classList.contains('reading-down'));
   await p.evaluate(()=>scrollBy({top:-110,behavior:'instant'}));
   await p.waitForFunction(()=>!document.querySelector('.experience-dock').classList.contains('reading-down'));
 }
 snapshot.content.albumOrder=[];
 await p.goto(base+'/');await $('body.upper-scenes-ready .hero[data-spread=diptych]').waitFor();
 assert.equal(await $('.hero.with-pair').count(),0);
 assert.equal(errors.length,0);console.log('guest keyboard, direct path, reduced motion, previous cover OK');
 }finally{await br.close();}
})().catch(e=>{console.error(e);process.exitCode=1})
