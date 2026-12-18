// Appended to the media controller in the two opt-in builds only.
// setWedding has already set the Korean weekday and time, in Seoul time.
// Reuse that text so changing the date in the editor cannot leave stale artwork.
function updateCalendarTitle(doc){
  const face=doc.querySelector('#wedding-day .date-face');
  const calendar=doc.querySelector('#wedding-day .calendar');
  const text=face?.querySelector('.date-copy')?.textContent;
  const parts=text?.match(/^(\d{4})\.\s*(\d+)\.\s*(\d+)\s+(\S+요일)\s+(.+)$/);
  if(!parts||!calendar)return;
  const [,year,month,day,weekday,time]=parts;
  const line=face.querySelector('.edition-date')||doc.createElement('p');
  line.className='edition-date';
  const label=Number(month)+'월';
  const short=doc.createElement('span');short.textContent=time;
  line.replaceChildren(year+'년 '+label+' '+Number(day)+'일 '+weekday+' ',short);
  if(!line.parentNode)face.querySelector('.date-copy').before(line);
  calendar.dataset.month=label;
}

function firstScene({doc,win,motion,getOpening,guest}){
  let kind='none',close=null;
  const cancel=()=>close?.(false);
  const reduced=win.matchMedia('(prefers-reduced-motion: reduce)');
  const playInk=()=>{if(motion()&&!doc.hidden)win.sungsoIntro?.replay(getOpening(),{preview:!guest});};
  function start(){
    cancel();
    if(doc.hidden||doc.querySelector('dialog[open]'))return;
    if(!guest)win.scrollTo({top:0,behavior:'instant'});
    if(!motion()||reduced.matches){win.sungsoIntro?.finish();return;}
    if(!['wax','scratch'].includes(kind)){playInk();return;}
    win.sungsoIntro?.finish();
    const seal=kind==='wax',dialog=doc.createElement('dialog'),events=new AbortController();
    dialog.className='first-letter '+(seal?'folded-mail':'star-mail');
    dialog.setAttribute('aria-labelledby','mail-caption');
    const put=(tag,name,text,parent=dialog)=>{
      const n=doc.createElement(tag);n.className=name;
      if(tag==='button')n.type='button';
      if(text)n.textContent=text;
      parent.append(n);return n;
    };
    const names=doc.querySelector('.hero-names')?.textContent?.trim()||'';
    const date=doc.querySelector('.hero-date>span')?.textContent?.trim()||'';
    const stage=put('div','mail-stage');
    put('span','mail-label',date,stage);
    const title=put('p','mail-title',seal?'A letter for you':'Our little stars',stage);
    title.lang='en';title.tabIndex=-1;title.autofocus=true;title.style.outline='none';
    const area=put('div','mail-art','',stage);
    const hint=put('p','mail-hint',seal?'봉인을 눌러 초대장을 열어 주세요':'반짝이는 별 세 개를 찾아보세요',stage);
    hint.id='mail-caption';hint.setAttribute('aria-live','polite');
    const skip=put('button','mail-skip','바로 보기 ↗');
    let timer,done=false;
    const finish=(ink=true)=>{
      if(done)return;done=true;
      win.clearTimeout(timer);events.abort();close=null;
      if(dialog.open)dialog.close();dialog.remove();
      doc.documentElement.classList.remove('mail-active');
      if(ink)playInk();
    };
    close=finish;
    const reveal=delay=>{
      if(dialog.classList.contains('unsealed'))return;
      dialog.classList.add('unsealed');
      timer=win.setTimeout(()=>finish(),delay);
    };
    skip.onclick=()=>finish(false);
    dialog.oncancel=e=>{e.preventDefault();finish(false);};
    dialog.onclose=()=>finish(false);
    doc.addEventListener('visibilitychange',()=>{if(doc.hidden)cancel();},{signal:events.signal});
    win.addEventListener('hashchange',cancel,{signal:events.signal});
    win.addEventListener('pagehide',cancel,{signal:events.signal});
    reduced.addEventListener('change',cancel,{signal:events.signal});
    if(seal){
      // The printed film belongs to this couple. Never display the wrong
      // inscription in a draft with a different date or personalised names.
      const matches=/^(장)?성우(임)?소희$/.test(names.replace(/[^가-힣]/g,''))&&date.replace(/\D/g,'')==='20270306';
      const button=put('button','mail-wax','',area);
      button.setAttribute('aria-label','봉인 열기');
      const movie=put('video','mail-film','',button);
      movie.muted=true;movie.playsInline=true;movie.disablePictureInPicture=true;
      movie.setAttribute('aria-hidden','true');movie.setAttribute('disableRemotePlayback','');
      movie.poster='/published/assets/letter-01.webp';
      movie.preload='none';
      const card=put('div','mail-signature','',stage);
      put('strong','',names,card);put('span','',date,card);
      let ending=false;
      const endFilm=fallback=>{
        if(done||ending)return;
        ending=true;win.clearTimeout(timer);
        movie.pause();
        if(fallback)dialog.classList.add('print-only');
        timer=win.setTimeout(()=>{
          dialog.classList.add('closing-film');
          timer=win.setTimeout(()=>finish(),380);
        },fallback?900:220);
      };
      const once={signal:events.signal,once:true};
      events.signal.addEventListener('abort',()=>{
        movie.pause();movie.removeAttribute('src');movie.load();
      },{once:true});
      button.onclick=()=>{
        if(done||dialog.classList.contains('unsealed'))return;
        dialog.classList.add('unsealed');hint.textContent='두 사람의 결혼식에 초대합니다';
        skip.focus({preventScroll:true});button.disabled=true;
        if(!matches||!movie.canPlayType('video/mp4')){endFilm(true);return;}
        movie.addEventListener('ended',()=>endFilm(false),once);
        movie.addEventListener('error',()=>endFilm(true),once);
        movie.addEventListener('playing',()=>{
          if(done||ending)return;
          win.clearTimeout(timer);timer=win.setTimeout(()=>endFilm(false),4900);
        },once);
        timer=win.setTimeout(()=>endFilm(true),1550);
        movie.src='/published/assets/letter-01.mp4';
        movie.play().then(()=>{if(ending||done)movie.pause();},()=>endFilm(true));
      };
    }else{
      // Fixed targets work equally well with one finger, keyboard or a mouse.
      const found=new Set(),stars=[];
      const constell=doc.createElementNS('http://www.w3.org/2000/svg','svg');
      constell.setAttribute('viewBox','0 0 100 100');constell.setAttribute('aria-hidden','true');
      area.append(constell);
      const points=[[19,54],[48,26],[80,51]];
      const touch=i=>{
        if(found.has(i)||done)return;
        const last=[...found].at(-1);
        if(last!==undefined){
          const line=doc.createElementNS(constell.namespaceURI,'line');
          for(const [k,v] of Object.entries({x1:points[last][0],y1:points[last][1],x2:points[i][0],y2:points[i][1]}))line.setAttribute(k,v);
          constell.append(line);
        }
        found.add(i);stars[i].setAttribute('aria-pressed','true');
        hint.textContent='별 '+found.size+' / 3';
        if(found.size===3){hint.textContent=names;title.textContent='With love';reveal(1100);}
      };
      points.forEach(([x,y],i)=>{
        const b=put('button','mail-star','✦',area);stars.push(b);
        b.style.left=x+'%';b.style.top=y+'%';b.style.animationDelay=i*-.64+'s';
        b.setAttribute('aria-label',(i+1)+'번째 별');b.setAttribute('aria-pressed','false');
        b.onclick=()=>touch(i);
      });
      put('span','star-sign','♡',area).setAttribute('aria-hidden','true');
      let pointer=null;
      const rub=e=>{
        if(pointer!==e.pointerId)return;
        const r=area.getBoundingClientRect();
        points.forEach(([x,y],i)=>{if(Math.hypot(e.clientX-r.left-r.width*x/100,e.clientY-r.top-r.height*y/100)<35)touch(i);});
      };
      area.onpointerdown=e=>{if(!e.isPrimary||e.button!==0)return;pointer=e.pointerId;area.setPointerCapture(pointer);rub(e);};
      area.onpointermove=rub;
      area.onpointercancel=area.onlostpointercapture=()=>{pointer=null;};
    }
    doc.body.append(dialog);
    try{dialog.showModal();doc.documentElement.classList.add('mail-active');}
    catch{finish(false);}
  }
  function receive(event){
    if(win===win.parent||event.origin!==win.location.origin||event.source!==win.parent)return;
    const type=event.data?.type;
    if(type==='studio-v3:show-opening')start();
    if(type==='studio-v2:prepare'||type==='studio-v3:stop-opening')cancel();
  }
  if(!guest)win.addEventListener('message',receive);
  return {
    set(next){
      cancel();kind=next;
      if(!guest||!['wax','scratch'].includes(next))return;
      if((win.location.hash&&win.location.hash!=='#top')||win.scrollY>36||win.performance.getEntriesByType('navigation')[0]?.type==='back_forward')return;
      start();
    },
    cancel,
    destroy(){cancel();win.removeEventListener('message',receive);}
  };
}
