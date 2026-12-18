import {toast} from './ui.mjs';
const stamps={coffee:'☕',flowers:'💐',ring:'💍',cheers:'🥂',heart:'♡'};

export function weddingShareFeed(wedding, imageUrl) {
  const home = new URL(wedding.canonicalUrl || 'https://sungso-wedding.vercel.app/');
  home.hash = ''; home.search = '';
  const venueMap = new URL('/venue-map', home);
  const link = url => ({ mobileWebUrl: url.href, webUrl: url.href });
  const startsAt = new Date(wedding.startsAt);
  const date = new Intl.DateTimeFormat('ko-KR', {timeZone:'Asia/Seoul',year:'numeric',month:'long',day:'numeric',weekday:'long'}).format(startsAt);
  const timeParts = new Intl.DateTimeFormat('en-GB', {
    timeZone:'Asia/Seoul',hour:'numeric',minute:'numeric',hourCycle:'h23'
  }).formatToParts(startsAt);
  const hour = Number(timeParts.find(part => part.type === 'hour').value);
  const minute = Number(timeParts.find(part => part.type === 'minute').value);
  const time = `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}시 ${minute}분`;
  const content = {
      title:`${wedding.groom} ♡ ${wedding.bride}, 결혼합니다`,
      description:`${date} ${time}\n${[wedding.venue,wedding.room].filter(Boolean).join(' ')}`,
      imageUrl:imageUrl || 'https://sungso-wedding.vercel.app/v6/assets/photos/date-1440.webp',
      link:link(home)
  };
  const invitation = {title:'청첩장 보기',link:link(home)};
  return {objectType:'feed',content,buttons:[invitation,{title:'예식장 위치',link:link(venueMap)}]};
}
export function mountExpandedSocial({doc=document,win=window,adapter,motion=()=>true,config}) {
  let current=null,state={counts:{},replies:{}},generation=0,busy=false,disposed=false,kakaoPromise,refreshed=false;
  const el=(tag,cls,text)=>{const n=doc.createElement(tag);n.className=cls||'';if(text)n.textContent=text;return n;};
  const form=doc.getElementById('guestbook-form'),choices=el('fieldset','message-decoration');choices.append(el('legend','','편지에 마음을 더해요'));
  for(const [name,label,options]of [['stamp','스탬프',Object.entries(stamps)],['paper','편지 색',[['mist','안개 블루'],['rose','로즈'],['cream','크림']]]]){const wrap=el('label','',label),select=el('select');select.name=name;select.setAttribute('aria-label',label);for(const [value,title]of options){const option=el('option','',title);option.value=value;select.append(option);}wrap.append(select);choices.append(wrap);}form.insertBefore(choices,form.querySelector('button[type="submit"]'));choices.hidden=true;
  const celebration=el('div','celebration-area'),celebrate=el('button','expanded-action','꽃잎으로 축하하기 ♡'),count=el('p','celebration-count');celebrate.type='button';celebration.append(celebrate,count);doc.querySelector('.closing-section .section-inner').append(celebration);
  function petals(){if(!motion())return;const layer=el('div','celebration-petals');layer.setAttribute('aria-hidden','true');for(let i=0;i<16;i++){const petal=el('i');petal.style.setProperty('--x',(Math.random()*90+5)+'vw');petal.style.setProperty('--drift',(Math.random()*160-80)+'px');petal.style.animationDelay=(i%4)*.08+'s';layer.append(petal);}doc.body.append(layer);setTimeout(()=>layer.remove(),2300);}
  celebrate.onclick=async()=>{if(busy)return;busy=true;celebrate.disabled=true;try{state=await adapter.engagementVote({kind:'celebrate'});paint();petals();toast('따뜻한 축하를 전했어요.');}catch(error){toast(error.message);}finally{busy=false;celebrate.disabled=false;}};
  function paint(){if(disposed)return;count.textContent=state.counts?.celebrate?.total?`${state.counts.celebrate.total}명이 마음을 전했어요.`:'';
    for(const item of doc.querySelectorAll('[data-message-id]')){const id=item.dataset.messageId;let area=item.querySelector('.message-reactions');if(!area){area=el('div','message-reactions');item.append(area);}area.replaceChildren();
      if(current?.values.reactions){const key='heart:'+id,b=el('button','message-heart',`♡ ${state.counts?.[key]?.total||0}`);b.type='button';b.setAttribute('aria-label','이 메시지에 공감하기');b.onclick=async()=>{b.disabled=true;try{state=await adapter.engagementVote({kind:'heart',key:id});paint();}catch(error){toast(error.message);b.disabled=false;}};area.append(b);}
      if(state.replies?.[id]){const reply=el('blockquote','couple-reply');reply.append(el('small','',state.replies[id].author+'의 답장'),el('p','',state.replies[id].text));area.append(reply);}
    }
  }
  async function refresh(){const ticket=++generation;try{const result=await adapter.engagementRead?.();if(result&&!disposed&&ticket===generation){state=result;paint();}}catch{/* Guestbook remains readable independently of optional reactions. */}}
  const written=()=>void refresh();doc.addEventListener('experience:messages-rendered',written);
  const share=el('button','expanded-action','카카오톡으로 공유');share.append(el('span','share-arrow',' ↗'));share.lastElementChild.setAttribute('aria-hidden','true');share.type='button';share.id='kakao-share';doc.querySelector('.closing-actions').prepend(share);share.hidden=true;
  function loadKakao(){if(win.Kakao)return Promise.resolve(win.Kakao);if(kakaoPromise)return kakaoPromise;kakaoPromise=new Promise((resolve,reject)=>{const script=el('script');script.src='https://t1.kakaocdn.net/kakao_js_sdk/2.8.4/kakao.min.js';script.crossOrigin='anonymous';script.onload=()=>resolve(win.Kakao);script.onerror=()=>{kakaoPromise=null;script.remove();reject(Error('카카오 공유를 준비하지 못했어요. 주소 복사를 이용해 주세요.'));};doc.head.append(script);});return kakaoPromise;}
  share.onclick=async()=>{if(!current.values.kakaoKey){toast('공개 청첩장에서 카카오톡 카드를 보낼 수 있어요.');return;}share.disabled=true;try{const kakao=await loadKakao(),v=current.values;if(!kakao.isInitialized())kakao.init(v.kakaoKey);kakao.Share.sendDefault(weddingShareFeed(config.wedding,v.shareImage));}catch(error){toast(error.message||'카카오 앱의 웹 도메인 설정을 확인해 주세요.');}finally{share.disabled=false;}};
  return {update(e){current=e;choices.hidden=e.values.messageStyle==='original';choices.disabled=choices.hidden;celebration.hidden=!e.values.celebration;share.toggleAttribute('data-share-sample', !e.values.kakaoKey && config.mode==='demo');share.hidden=!e.values.kakaoKey && config.mode!=='demo';if(config.mode==='published'&&!share.hidden)void loadKakao().catch(()=>{});paint();if(!refreshed){refreshed=true;void refresh();}},destroy(){disposed=true;generation++;doc.removeEventListener('experience:messages-rendered',written);choices.remove();celebration.remove();share.remove();}};
}
