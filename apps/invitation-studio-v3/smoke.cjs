const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const assert=require('node:assert/strict');
 const url='http://127.0.0.1:'+Number(process.env.STUDIO_V3_PORT||8061)+'/lab/studio-v3/';
(async()=>{
 const br=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH});
 try{
 const p=await br.newPage({viewport:{width:1360,height:900}}),errs=[];
 await p.route('**/*',r=>r.request().url().startsWith(new URL(url).origin)&&r.request().method()==='GET'?r.continue():r.abort());
 p.on('pageerror',e=>{errs.push(e.message);console.error(e.message,e.stack?.slice(0,180));});
 p.on('response',r=>{if(r.status()>=400)errs.push(r.status()+' '+new URL(r.url()).pathname.slice(0,90))});
 p.setDefaultTimeout(3000);
 const shot=async name=>{await p.waitForTimeout(240);await p.screenshot({path:'.local/v3-'+name+'.png'});};
 const $=sel=>p.locator(sel), scene=id=>'#scene-list [data-scene="'+id+'"] ', go=async id=>{
   const b=$(scene(id)+'.open-row,[data-style-key="'+id+'"]');
   if(await b.getAttribute('aria-expanded')!=='true')await b.click();
   await p.waitForTimeout(125);
 };
 await p.goto(url);await p.waitForSelector('.style-chip');await p.waitForTimeout(750);
 const frame=await $('#invitation-preview').elementHandle(),original=await frame.contentFrame();
 assert.equal(await $('.inspector').isVisible(),false);
 await p.waitForTimeout(2300);await shot('pc');console.log('rows',await $('.open-row strong').allTextContents(),await $('.style-chip strong').allTextContents());
 await $('.full-preview').click();assert(!await $('.scene-rail').isVisible());await p.keyboard.press('Escape');assert(await $('.scene-rail').isVisible());
 assert(await $('.cloud-trigger').isDisabled());
 await original.locator('#wedding-day').hover({position:{x:60,y:64}});
 await original.locator('[data-scene-picker-button=wedding-day]').click();
 
 await $('.inspector[data-key=date]').waitFor();
 await go('accounts');await $('.studio-accounts').waitFor();await $('[name=studio-account-bank]').waitFor();
 await go('guestbook');await p.getByRole('button',{name:'축하 편지 답장'}).waitFor();
 await $('.collapse').click();
 const beforeTone=p.url();
 await $('.desk-colors summary').click();await $('.color-menu [data-tone=paper-rose]').click();
 assert.equal(beforeTone,p.url());
 await $('.desk-colors summary').click();await $('.color-menu [data-tone=paper-sage]').click();
 await $('.swatches [data-tone=rose]').click();assert.equal(new URL(p.url()).searchParams.get('palette'),'rose');
 await $('#undo').click();
 const orderBefore=await $('.open-row strong').allTextContents();
 await $('#open-presets').click();await shot('looks');await $('.mood-sets button').nth(1).click();
 assert.equal(new URL(p.url()).searchParams.get('photoTone'),'mono');assert.deepEqual(orderBefore,await $('.open-row strong').allTextContents());await $('#undo').click();
 await $('.audit-open').click();assert.equal(await $('.summary-checks button').count(),5);await shot('audit');await $('#review-dialog .close-dialog').click();
 await p.keyboard.press('Control+k');await $('.finder input').fill('주차');await p.keyboard.press('Enter');
 await $('[data-field=parking] textarea').waitFor();assert(await $('[data-field=parking] textarea').evaluate(n=>n===document.activeElement));
 await $('.open-find').click();await $('.finder input').fill('꽃잎');await p.keyboard.press('Enter');
 await $('[data-field=petals] select').waitFor();
 await go('invitation');await $('.word-list').first().locator('summary').click();
 p.once('dialog',d=>d.accept());
 await $('.word-list').first().locator('button').first().click();
 await p.waitForFunction(()=>document.querySelector('[name=invitation]').value.includes('커피'));
 await $('#undo').click();await $('.collapse').click();
 console.log('workspace colors, looks, preflight, search, copy OK');
 const checkWidth=async(tag)=>{
 const dims=await p.evaluate(()=>['html','.app-header','.scene-rail','.edit-scroll','.inspector','#editor-content','.editor-save','.preview-tools'].map(k=>[k,document.querySelector(k)]).filter(([k,n])=>n?.clientWidth&&n.scrollWidth-n.clientWidth>2).map(([k,n])=>[k,n.scrollWidth-n.clientWidth]));
 if(dims.length){console.log('OVER',tag,JSON.stringify(dims));errs.push('overflow '+tag)}
 };
 for(const width of [320,390,430,768,1100,1440]){
 await p.setViewportSize({width,height:width<700?790:870});await checkWidth(width);
 if([320,390].includes(width))await shot('mobile'+width);
 if(width<700){await $('.mobile-view').click();await $('.return-edit').waitFor();await checkWidth('view'+width);if(width===320)await shot('view');await $('.return-edit').click()}
 }
 await $(scene('top')+'.open-row').click();await shot('cover');
 await $('.cover-link').click();await $('[data-crop-preview]').scrollIntoViewIfNeeded();await shot('crop');
 console.log('crop',await $('[data-crop-preview]').isVisible());
 const crop=await $('[data-crop-preview]').boundingBox();await p.mouse.move(crop.x+40,crop.y+60);await p.mouse.down();await p.mouse.move(crop.x+60,crop.y+80);await p.mouse.up();await p.waitForTimeout(300);
 await go('invitation');await go('top');
 for(const k of ['coverX','coverY'])assert(Number(await $('[data-field='+k+'] input').inputValue())<50);
 if(await $('.cover-link').getAttribute('aria-expanded')==='true')await $('.cover-link').click();
 await go('gallery');await shot('album');
 await $('.gallery-tools button').last().click();await shot('gallery');
 await $('.edit-crop').last().click();await $('.crop-dialog [data-save]:enabled').waitFor();
 await p.setViewportSize({width:320,height:710});await $('.crop-dialog [data-ratio="0.5625"]').click();
 assert(await $('.crop-dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 await $('.crop-dialog [data-close]').click();await p.setViewportSize({width:1440,height:870});
 await $('.edit-crop').nth(1).click();await $('.crop-dialog [data-save]:enabled').waitFor();await $('.crop-dialog [data-turn]').click();await $('.crop-dialog [data-ratio="1"]').click();
 await $('.crop-dialog input').press('ArrowRight');await shot('cropper');
 await $('.crop-dialog [data-save]').click();await p.waitForTimeout(550);
 if(await $('.crop-dialog').isVisible())console.log('crop status',await $('.crop-dialog p').textContent());
 await $('.crop-dialog').waitFor({state:'hidden'});
 assert((await $('.content-photo-item').nth(1).getAttribute('data-pid')).startsWith('local_'));
 await $('#undo').click();await p.waitForFunction(()=>!document.querySelectorAll('.content-photo-item')[1]?.dataset.pid.startsWith('local_'));
 await $('#redo').click();await p.waitForFunction(()=>document.querySelectorAll('.content-photo-item')[1]?.dataset.pid.startsWith('local_'));
 console.log('crop OK');
 const total=await $('.make-cover').count();
 await $('.make-cover').nth(2).click();await p.waitForFunction(()=>document.querySelectorAll('.make-cover')[2]?.disabled);
 await $('#undo').click();await p.waitForFunction(()=>!document.querySelectorAll('.make-cover')[2]?.disabled);
 await $('#redo').click();await p.waitForFunction(()=>document.querySelectorAll('.make-cover')[2]?.disabled);
 await $('.content-photo-add input').setInputFiles({name:'test.webp',mimeType:'image/webp',buffer:await (await p.request.get(new URL('/v6/assets/photos/date-640.webp',url).href)).body()});
 await p.waitForFunction(n=>document.querySelectorAll('.make-cover').length===n+1,total);
 console.log('gallery '+total+' -> '+(total+1));
 await $('.gallery-tools button').last().click();const imgs=$('.content-photo-item img');
 const photoID=await $('.content-photo-item').first().getAttribute('data-pid');
 await imgs.first().dragTo(imgs.nth(1),{targetPosition:{x:14,y:60}});
 await p.waitForTimeout(350);assert.equal(await $('.content-photo-item').nth(1).getAttribute('data-pid'),photoID);
 await go('closing');await shot('share');await $('[data-mode=url]').click();assert.equal(await $('.share-buttons span').count(),0);await $('[data-mode=kakao]').click();assert.equal(await $('.share-buttons span').count(),2);
 await $('.share-picker summary').click();await $('.share-photos button').nth(1).click();
 await p.waitForFunction(()=>document.querySelector('.card-view img').src.includes('bouquet-1440'));await shot('share-picker');await $('.reset-share').click();
 await p.waitForFunction(()=>!document.querySelector('.card-view img').src.includes('bouquet-1440'));
 await $('.collapse').click();
 await $(scene('location')+'.switch').click();await $('[data-restore=location]').waitFor();
 await $('[data-restore=location]').click();await $(scene('location')+'.switch').waitFor();
 const order=await $('.open-row strong').allTextContents();
 await $(scene('location')+'.grip').press('ArrowDown');assert.notDeepEqual(order,await $('.open-row strong').allTextContents());
 await go('invitation');await $('input[name=groom]').fill('시험용');await $('input[name=groom]').blur();await p.waitForTimeout(500);
 await go('palette');await $('[data-choice=palette][aria-pressed=false]').first().click();await p.waitForTimeout(500);
 const pal=new URL(p.url()).searchParams.get('palette');
 await $('#open-library').click();await $('.pair-tabs button').last().click();await $('#library-dialog:not([aria-busy]) #save-combination').click();
 await $('#library-list li').first().waitFor();await $('#library-dialog .close-dialog').click();
 await $('#add-scene').click();await $('#extra-options button:not([disabled])').first().click();await $('#add-dialog').waitFor({state:'hidden'});
 assert.equal(await $('.open-row').count(),order.length+1);
 assert.equal(original,await (await $('#invitation-preview').elementHandle()).contentFrame());
 await p.waitForTimeout(600);
 await p.goto(url);await p.waitForTimeout(600);await go('invitation');assert.equal(await $('input[name=groom]').inputValue(),'시험용');assert.equal(new URL(p.url()).searchParams.get('palette'),pal);assert.equal(await $('.make-cover').count(),total+1);
 console.log('draft, visibility, undo/redo, reorder, extra, library, stable preview OK');
 for(const width of [320,390,430,1100,1440]){
 await p.setViewportSize({width,height:850});
 for(const id of await $('.jump option').evaluateAll(a=>a.map(n=>n.value).filter(Boolean))){
 await go(id);await checkWidth(width+' '+id);
 assert(await $('.inspector').isVisible(),id);
 if(width===320&&['top','gallery','location'].includes(id))await shot(id+width);
 }
 }
 console.log('finished all widths',errs);assert.equal(errs.length,0);
 }finally{await br.close();}
})().catch(e=>{console.error(e);process.exitCode=1;})
