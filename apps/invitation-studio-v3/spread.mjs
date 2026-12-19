// A layout changes only the cover grid. The original signature, primary media,
// names, location link, and the controls remain mounted while changing styles.
function mountSpread(doc,win){
  const routes=doc.querySelector('#location .journey');
  const toggle=doc.createElement('button'),routeId=routes?.id;
  if(routes){
    toggle.type='button';
    toggle.className='quiet-route';
    routes.id||='quiet-directions';
    toggle.setAttribute('aria-controls',routes.id);
    const paint=open=>{
      toggle.setAttribute('aria-expanded',String(open));
      toggle.textContent=open?'지하철 · 자가용 안내':'지하철 · 자가용 안내 보기';
    };
    paint(true);
    toggle.onclick=()=>paint(toggle.getAttribute('aria-expanded')!=='true');
    routes.before(toggle);
  }
  const hero=doc.getElementById('top')?.matches('.hero')?doc.getElementById('top'):doc.querySelector('.hero');
  const dock=doc.querySelector('.experience-dock');
  const piece=(name,tag='div')=>{
    const early=hero.querySelector('.'+name);
    if(early)return early;
    const node=doc.createElement(tag);
    node.className=name;node.setAttribute('aria-hidden','true');hero.append(node);
    return node;
  };
  const issue=piece('issue-line'),head=piece('issue-title'),second=piece('paired-photo');
  const img=doc.createElement('img');img.alt='';img.draggable=false;img.decoding='async';second.append(img);
  const partial=()=>{hero.classList.remove('with-pair');};
  img.onerror=partial;
  let last=win.scrollY;
  // Fold away on the way down. A small upward swipe, focus, or reaching
  // the footer brings the menu back without moving the reading position.
  function scroll(){
    const y=win.scrollY,nearEnd=y+win.innerHeight>=doc.documentElement.scrollHeight-75;
    if(!dock||Math.abs(y-last)<8&&!nearEnd&&y>100)return;
    dock.classList.toggle('reading-down',y>last&&y>100&&!nearEnd);
    last=y;
  }
  win.addEventListener('scroll',scroll,{passive:true});
  function update(c,v,wedding,photos){
    const kind=c.cover,active=['magazine','film','type','diptych'].includes(kind);
    if(!active){
      delete hero.dataset.spread;partial();img.removeAttribute('src');return;
    }
    hero.dataset.spread=kind;
    const date=new Date(wedding.startsAt),fmt=options=>new Intl.DateTimeFormat('en-US',{...options,timeZone:'Asia/Seoul'}).format(date).toUpperCase();
    issue.textContent=fmt({month:'long'})+'   /   '+fmt({year:'numeric'});
    head.textContent=kind==='magazine'?'The Wedding':kind==='film'?'OUR WEDDING FILM':'THE WEDDING OF';
    const main=hero.querySelector('.hero-photo img');
    const assetKey=src=>src?.includes('/assets/photos/')?src.split('/assets/photos/').pop().replace(/-\d+\.webp$/,'.webp'):src;
    const firstSrc=assetKey(main.dataset.publishedSrc||main.getAttribute('src'));
    const next=(kind==='diptych'||kind==='film')&&photos.find(p=>p.id!==v.coverPhoto&&p.src&&assetKey(p.src)!==firstSrc&&p.src!==main.src);
    if(next){
      const nextSrc=next.thumb||next.fullDisplay||next.display||next.src;
      if(img.getAttribute('src')!==nextSrc)img.src=nextSrc;
      hero.classList.toggle('with-pair',!img.complete||img.naturalWidth>0);
    }else{partial();img.removeAttribute('src');}
  }
  return {update,destroy(){
    win.removeEventListener('scroll',scroll);dock?.classList.remove('reading-down');
    toggle.remove();if(routes&&!routeId)routes.removeAttribute("id");
    issue.remove();head.remove();second.remove();partial();delete hero.dataset.spread;
  }};
}
