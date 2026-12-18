// Run with the connected build's .vercel/output as argument. All requests are local fixtures.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=path.resolve(process.argv[2]),source=path.join(root,'static');
const guest=fs.readFileSync(path.join(root,'functions/gateway.func/published.html'),'utf8');
const base='http://127.0.0.1:8177';
const photos=['date','forest','bouquet'].map((name,i)=>({id:'photo'+i,width:640,height:960,
  src:'/api/invitation/studio/photo/'+String(i+1).repeat(64),
  file:path.join(source,'v6/assets/photos/'+name+'-640.webp')}));
(async()=>{
 const {normalizeComposition}=await import(pathToFileURL(path.join(source,'published/js/composition.mjs')));
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 try {
 for(const [width,height,album] of [[390,844,'grid'],[320,610,'masonry'],[430,932,'film'],[1440,900,'contact']]){
  const mobile=width<600, errors=[], originals=[], letters=[];
  const p=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,locale:'ko-KR',reducedMotion:width===320?'reduce':'no-preference'});
  p.setDefaultTimeout(5000);
  const snapshot={composition:normalizeComposition({album}),content:{photos:photos.map(({file,...other})=>other),albumOrder:photos.map(photo=>photo.id),text:{}}};
  p.on('pageerror',e=>{console.log(e.message.slice(0,120));errors.push(e.name)});
  p.on('download',()=>errors.push('download'));
  await p.route('**/*',r=>{
    const u=new URL(r.request().url()),headers={'access-control-allow-origin':base,'access-control-allow-headers':'content-type'};
    if(r.request().method()==='OPTIONS')return r.fulfill({headers,status:204});
    if(r.request().method()==='POST'&&u.pathname==='/api/invitation/v3/guestbook'){
      const {name,text,requestId}=r.request().postDataJSON();
      letters.push({name,text});
      return r.fulfill({headers,json:{ok:true,message:{name,text,id:requestId,createdAt:Date.now()}}});
    }
    if(r.request().method()!=='GET')return r.abort();
    if(u.origin===base){
      if(u.pathname==='/')return r.fulfill({contentType:'text/html; charset=utf-8',body:guest.replace('<!--PUBLICATION-->','<script id="wedding-publication" type="application/json">'+JSON.stringify({id:'sample',snapshot})+'</script>')});
      if(u.pathname==='/api/studio/album-previews')return r.fulfill({json:Object.fromEntries(photos.slice(0,2).map(photo=>[photo.src,'data:image/webp;base64,'+fs.readFileSync(photo.file).toString('base64')]))});
      const file=path.join(source,u.pathname);
      if(file.startsWith(source+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile())return r.fulfill({path:file,...(file.endsWith('.mjs')?{contentType:'text/javascript'}:{})});
    }
    if(u.hostname==='sungso-homehunt-api.onrender.com'){
      const photo=photos.find(photo=>photo.src===u.pathname);
      if(photo){
        if(u.search!=='?size=display')originals.push(photo.id);
        return r.fulfill({headers,path:photo.file,contentType:'image/webp'});
      }
      return r.fulfill({headers,json:{ok:true,messages:[],sides:[]}});
    }
    return r.abort();
  });
  await p.goto(base+'/#gallery',{waitUntil:'domcontentloaded'});
  const $=s=>p.locator(s),click=s=>mobile?$(s).tap():$(s).click();
  await p.waitForFunction(()=>document.querySelector('#album-count').textContent==='3');
  const focus=['grid','masonry'].includes(album)?'#gallery-grid button:first-child':'.album-feature';
  await $(focus).waitFor({state:'visible'});
  const input='#guestbook-form textarea';
  assert(await $('#guestbook-form').evaluate(form=>{
    const fields=[form.querySelector('#guest-name'),form.querySelector('#guest-message')];
    return form.autocomplete==='off'&&fields.every(field=>!field.value&&!field.placeholder&&field.autocomplete==='off')
      &&form.querySelector('#guest-website').getClientRects().length===0;
  }));
  const send=()=>$('#guestbook-form').evaluate(form=>form.requestSubmit());
  await p.evaluate(()=>{window.invalidEvents=0;document.addEventListener('invalid',()=>window.invalidEvents++,true)});
  await send();
  assert(await $('#guest-name').evaluate(field=>field.matches(':focus[aria-invalid=true]')));
  assert(await $('#guest-name-hint').textContent());
  await $('#guest-name').fill('테스트');
  assert.equal(await $('#guest-name-hint').textContent(),'');
  await $(input).fill('  ');
  await send();
  assert(await $(input).evaluate(field=>field.matches(':focus[aria-invalid=true]')));
  assert.equal(await p.evaluate(()=>window.invalidEvents),0);
  assert.deepEqual(letters,[]);
  await $(input).fill('축하해요');
  assert.equal(await $('#guest-message-hint').textContent(),'');
  assert.equal(await $('#message-count').textContent(),'4');
  assert(await p.evaluate(()=>[...document.querySelectorAll('main img,#photo-full,#album-dialog img,#story-dialog img')].every(img=>getComputedStyle(img).pointerEvents==='none')));
  const guard=await p.evaluate(({focus,input})=>{
    const blocked=(sel,type,data={})=>!document.querySelector(sel).dispatchEvent(new (type==='keydown'?KeyboardEvent:MouseEvent)(type,{cancelable:true,bubbles:true,...data}));
    return [blocked(focus,'keydown',{key:'F12'}),blocked('main','keydown',{key:'I',ctrlKey:true,shiftKey:true}),
      blocked(focus,'contextmenu'),blocked('.hero-photo img','contextmenu'),blocked(focus+' img','dragstart'),
      !blocked(input,'contextmenu'),!blocked(input,'keydown',{key:'v',ctrlKey:true}),!blocked('main','keydown',{key:'c',ctrlKey:true})];
  },{focus,input});
  assert(guard.every(Boolean));
  const check=async n=>{
    await p.waitForFunction(n=>{
      const full=document.querySelector('#photo-full');
      return document.querySelector('#photo-dialog').open&&document.querySelector('#photo-counter').textContent===n+' / 3'&&full.complete&&full.naturalWidth>0&&getComputedStyle(full).visibility==='visible';
    },n);
    assert.equal(await $('#photo-save,#photo-dialog a[download]').count(),0);
    assert(await $('#photo-full').evaluate(i=>{
      const b=i.getBoundingClientRect(),next=document.querySelector('#photo-next').getBoundingClientRect();
      return b.width>=innerWidth*.63&&b.y>=0&&b.bottom<=innerHeight&&next.bottom<=innerHeight&&!i.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    }));
  };
  await click(focus);await check(1);
  if(mobile){
    await $('.photo-stage').evaluate(node=>{
      const point=clientX=>new Touch({identifier:0,target:node,clientX,clientY:220});
      node.dispatchEvent(new TouchEvent('touchstart',{touches:[point(250)]}));
      node.dispatchEvent(new TouchEvent('touchend',{changedTouches:[point(80)]}));
    });
  } else await p.keyboard.press('ArrowRight');
  await check(2);
  await click('#photo-next');await check(3);
  await click('#photo-dialog [data-close]');await p.waitForURL('**/#gallery');
  await click('#album-open');await click('#album-full-grid button:nth-child(3)');await check(3);
  await click('#photo-prev');await check(2);
  await p.keyboard.press('Escape');await p.waitForURL('**/#album');
  assert(await $('#album-dialog').isVisible());
  await p.keyboard.press('Escape');await p.waitForURL('**/#gallery');
  assert.equal(await $('#guest-name').inputValue(),'테스트');
  assert.equal(await $(input).inputValue(),'축하해요');
  await send();
  await $('#guestbook-list [data-just-sent]').waitFor({state:'attached'});
  assert.deepEqual(letters,[{name:'테스트',text:'축하해요'}]);
  assert.equal(await $('#guest-name').inputValue(),'');
  assert.equal(await $(input).inputValue(),'');
  assert.equal(await $('#message-count').textContent(),'0');
  assert.deepEqual(errors,[]);assert.deepEqual(originals,[]);
  console.log(width,album,'guard, click, move, display-only, reopen, close OK');await p.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,670));process.exitCode=1});
