// Establish the cover grid before the ink starts, even on slow connections.
(()=>{
  const {composition,content}=JSON.parse(document.getElementById('wedding-publication').textContent).snapshot;
  const values=content.experience?.values||{};
  const edition=values.personalized&&new URLSearchParams(location.search).get('for');
  const kind=(['parents','friends'].includes(edition)&&content.experience?.editions?.[edition]?.cover)||composition.cover;
  if(!['magazine','film','type','diptych'].includes(kind))return;
  function prepare(){
    const hero=document.querySelector('.hero');
    if(!hero||hero.dataset.spread)return;
    hero.dataset.spread=kind;
    const date=new Date((values.weddingDate||'2027-03-06')+'T12:00:00');
    for(const [cls,text]of [
      ['issue-line',date.toLocaleString('en-US',{month:'long'}).toUpperCase()+'   /   '+date.getFullYear()],
      ['issue-title',kind==='magazine'?'The Wedding':kind==='film'?'OUR WEDDING FILM':'THE WEDDING OF']
    ]){
      const n=document.createElement('div');n.className=cls;n.textContent=text;n.setAttribute('aria-hidden','true');hero.append(n);
    }
    if(['film','diptych'].includes(kind)&&(content.albumOrder?.length??2)>1)hero.classList.add('with-pair');
  }
  if(document.readyState==='loading')document.addEventListener('readystatechange',prepare,{once:true});
  else prepare();
})();
