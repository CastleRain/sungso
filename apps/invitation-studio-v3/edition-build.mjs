import {copyFile,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

// V3 and the guest build share the same first scene. V2 and the server keep
// their existing wire values and file formats. No extra guest startup requests.
export async function installEdition(root,{guest=false}={}){
  const source=async name=>readFile(new URL(name,import.meta.url),'utf8');
  const media=join(root,'js/expanded-media.mjs'),css=join(root,'css/portrait-layout.css');
  const original=await readFile(media,'utf8');
  const begin=original.indexOf('  function opening(kind){'),end=original.indexOf('  function updateBridge(kind){');
  if(begin<0||end<=begin||!original.includes('destroy(){heroCleanup()')||!original.includes('update(e){const v=e.values'))throw Error('Opening lifecycle changed');
  const wire='  const scene=firstScene({doc,win,motion,getOpening,guest:'+guest+'});\n  function opening(kind){scene.set(kind);}\n';
  const code=(original.slice(0,begin)+wire+original.slice(end))
    .replace('update(e){const v=e.values','update(e){updateCalendarTitle(doc);const v=e.values')
    .replace("if(!motion())doc.querySelector('.expanded-opening')?.remove();","if(!motion())scene.cancel();")
    .replace('destroy(){heroCleanup()','destroy(){scene.destroy();heroCleanup()');
  await writeFile(media,code+'\n'+await source('first-scene.mjs'));
  const upper=join(root,'js/upper-scenes.mjs'),scenes=join(root,'js/expanded-scenes.mjs');
  const upperSource=await readFile(upper,'utf8'),expanded=await readFile(scenes,'utf8');
  const oldChoices="cover: ['cinema', 'curtain', 'aperture']";
  if(!upperSource.includes(oldChoices)||!expanded.includes('function applyComposition(){')||
    !expanded.includes('setWedding();practical();')||!expanded.includes('disposed=true;weatherGeneration++'))
    throw Error('Cover layout lifecycle changed');
  await writeFile(upper,upperSource.replace(oldChoices,"cover: ['cinema', 'curtain', 'aperture', 'magazine', 'film', 'type', 'diptych']"));
  await writeFile(scenes,expanded
    .replace('function applyComposition(){',`const spread=mountSpread(doc,win);
  const paintSpread=()=>{
    const album=config.publication?.snapshot.content.albumOrder;
    spread.update(selected,current.values,config.wedding,album?album.map(photo).filter(Boolean):gallery.photos);
  };
  if(config.mode!=='published')paintSpread();
  function applyComposition(){paintSpread();`)
    .replace('setWedding();practical();','setWedding();practical();paintSpread();')
    .replace('disposed=true;weatherGeneration++','disposed=true;spread.destroy();weatherGeneration++')
    +'\n'+await source('spread.mjs'));
  await writeFile(css,(await readFile(css,'utf8'))+'\n'+await source('edition.css')+'\n'+await source('calendar.css')+'\n'+await source('spread.css')+'\n'+await source('reading.css')+'\n'+await source('quiet.css'));
  const main=join(root,'js/app.mjs'),mainCode=await readFile(main,'utf8');
  const clock="  $('#dday-text').textContent = count.calendarDaysLeft";
  if(!mainCode.includes(clock))throw Error('Countdown lifecycle changed');
  await writeFile(main,mainCode.replace(clock,"  $('#dday-text').classList.toggle('future-days',count.calendarDaysLeft>0);\n"+clock));
  if(guest){
    for(const name of ['letter-01.mp4','letter-01.webp']){
      await copyFile(new URL('film/'+name,import.meta.url),join(root,'assets',name));
    }
    // The two live panels have their own loading and retry states. A delayed
    // response must not let a modal suddenly cover a guest already scrolling.
    const app=join(root,'js/app.mjs'),client=await readFile(app,'utf8');
    const start=client.indexOf('const featureResults = await Promise.allSettled(');
    const end=client.indexOf('expanded = mountExpandedScenes(',start);
    if(start<0||end<0)throw Error('Guest panel lifecycle changed');
    const startup=`async function preparePanels(){
${client.slice(start,end)}
}
const panels=preparePanels();
const firstMode=config.publication.snapshot.content?.experience?.values?.opening;
const printCover=composition.layout==='quiet'||composition.spacing==='quiet'||(composition.cover==='aperture'&&composition.spacing==='stationery')||['magazine','film','type','diptych'].includes(composition.cover);
if(!printCover&&!['wax','scratch'].includes(firstMode))await Promise.race([panels,new Promise(resolve=>setTimeout(resolve,250))]);
`;
    await writeFile(app,client.slice(0,start)+startup+client.slice(end));
    const boot=join(root,'js/intro-boot.js'),js=await readFile(boot,'utf8');
    if(!js.includes('if (restored ||'))throw Error('Guest intro lifecycle changed');
    const condition="const extra = JSON.parse(document.getElementById('wedding-publication').textContent).snapshot.content?.experience?.values?.opening;\n  if (['wax','scratch'].includes(extra) || restored ||";
    await writeFile(boot,await source('spread-boot.js')+'\n'+js.replace('if (restored ||',condition));
  }
}
