// Isolated, local-only view of the connected build. Never copied into the release.
import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {readFile,stat} from 'node:fs/promises';
import {join,resolve,sep,extname} from 'node:path';
import {pathToFileURL} from 'node:url';

const port=Number(process.env.STUDIO_V3_PORT||8061);
const host='127.0.0.1',origin='http://'+host+':'+port;
const liveOrigin=process.env.STUDIO_V3_LIVE_ORIGIN||'https://sungso-wedding.vercel.app';
const output=resolve(process.argv[2]||'.local/studio-v3/.vercel/output');
const gateway=join(output,'functions/gateway.func');
const {publicationCover,publicationMetadata}=await import(pathToFileURL(join(gateway,'gateway.mjs')).href);
const allow=new Set(JSON.parse(await readFile(join(gateway,'private-manifest.json'),'utf8')));
const prefix='/lab/studio-v3/';
if(!allow.has(prefix+'index.html'))throw Error('Build the connected Studio V3 output first.');
const mime={'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.woff2':'font/woff2','.ttf':'font/ttf','.json':'application/json','.mp3':'audio/mpeg','.ics':'text/calendar'};
mime['.mp4']='video/mp4';
const escapeJSON=value=>JSON.stringify(value).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');

// Read-only cache of the public live snapshot + locally rendered published.html for 1:1 comparison (never written to disk or Git).
let liveCache=null;
let previewBatchCache={json:'{}',expires:0};
const apiCache = new Map();
const inflight = new Map();
const photoQueue = [];
let activePhotoFetches = 0;
async function fetchUpstreamWithRetry(url, headers) {
  let last = null;
  for (const wait of [0, 2000]) {
    if (wait) await new Promise(r => setTimeout(r, wait));
    last = await fetch(url, { headers, redirect: 'follow', signal: AbortSignal.timeout(15000) });
    if (![502, 503, 504].includes(last.status)) return last;
  }
  return last;
}
function pacedPhotoFetch(url, headers) {
  return new Promise((resolve, reject) => {
    const run = () => {
      activePhotoFetches++;
      fetchUpstreamWithRetry(url, headers).then(resolve, reject).finally(() => {
        activePhotoFetches--;
        if (photoQueue.length) setTimeout(photoQueue.shift(), 120);
      });
    };
    if (activePhotoFetches < 2) run();
    else photoQueue.push(run);
  });
}
async function fetchCachedUpstream(reqUrl, isPhoto) {
  const hit = apiCache.get(reqUrl);
  if (hit && hit.expires > Date.now()) return hit;
  let pending = inflight.get(reqUrl);
  if (!pending) {
    pending = (async () => {
      const target = 'https://sungso-homehunt-api.onrender.com' + reqUrl;
      const upstream = isPhoto ? await pacedPhotoFetch(target, { Origin: liveOrigin }) : await fetchUpstreamWithRetry(target, { Origin: liveOrigin });
      if (!upstream.ok) {
        const err = { errorStatus: upstream.status, expires: Date.now() + (upstream.status === 429 ? 20000 : 4000) };
        apiCache.set(reqUrl, err);
        return err;
      }
      const ct = upstream.headers.get('content-type') || 'application/octet-stream';
      const buf = Buffer.from(await upstream.arrayBuffer());
      const entry = { ct, buf, expires: Date.now() + (isPhoto ? 3600000 : 60000) };
      apiCache.set(reqUrl, entry);
      return entry;
    })().finally(() => inflight.delete(reqUrl));
    inflight.set(reqUrl, pending);
  }
  return pending;
}
async function loadLivePreviews(){
  if(previewBatchCache.expires>Date.now())return previewBatchCache.json;
  try{
    const url = new URL('/api/studio/album-previews', liveOrigin);
    if (liveCache?.releaseId) url.searchParams.set('release', liveCache.releaseId);
    const res=await fetch(url,{signal:AbortSignal.timeout(4000)});
    if(res.ok){
      const txt=await res.text();
      if(txt&&txt!=='{}'){previewBatchCache={json:txt,expires:Date.now()+600000};return txt;}
    }
  }catch{}
  previewBatchCache={json:'{}',expires:Date.now()+20000};
  return '{}';
}
async function loadLivePublic(){
  if(liveCache)return liveCache;
  try{
    const res=await fetchUpstreamWithRetry(liveOrigin+'/',{});
    if(!res.ok)return null;
    const raw=await res.text();
    const m=/<script id="wedding-publication" type="application\/json">([\s\S]*?)<\/script>/.exec(raw);
    const pub=m?JSON.parse(m[1]):null;
    const proxyHook='<script>(()=>{const f=window.fetch.bind(window),p="https://sungso-homehunt-api.onrender.com/api/invitation/";window.fetch=(u,o)=>{const s=typeof u==="string"?u:u?.url;if(s&&s.startsWith(p)&&(!o?.method||o.method==="GET"))return f("/api/invitation/"+s.slice(p.length),o);return f(u,o);};})();<\/script>';
    let html;
    if(pub){
      const template=await readFile(join(gateway,'published.html'),'utf8');
      const builtIn=await readFile(join(gateway,'cover-photos.json'),'utf8').then(JSON.parse,()=>[]);
      const heroMatch=/<div class="hero-photo"><img src="(data:image\/webp;base64,[^"]+)"[^>]*data-published-src="https:\/\/[^/]+(\/api\/invitation\/studio\/photo\/[a-f0-9]{64})"/.exec(raw);
      const preparedCover=heroMatch?{path:heroMatch[2],image:heroMatch[1]}:{};
      html=publicationCover(publicationMetadata(template,pub),pub,builtIn,preparedCover)
        .replace('<!--PUBLICATION-->',`<script id="wedding-publication" type="application/json">${escapeJSON(pub)}</script>`)
        .replace('<head>','<head>'+proxyHook);
    }else{
      html=raw.replace('<head>','<head>'+proxyHook);
    }
    liveCache={html,snapshot:pub?.snapshot||null,releaseId:pub?.id||null};
    return liveCache;
  }catch{return null;}
}
const localSession=`
let liveSnapshotPromise;
function getLiveSnapshot(){
  liveSnapshotPromise||=fetch('/__local/live-snapshot.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null);
  return liveSnapshotPromise;
}
export function registerStudioCleanup(){}
export function logout(){}
export async function studioRequest(name,options){
 if(name==='accounts'&&(!options?.method||options.method==='GET')){
   const {emptyAccounts}=await import('/lab/studio-v3/account-core.mjs');
   return {revision:0,accounts:emptyAccounts()};
 }
 if(!options?.method||options.method==='GET'){
   const snap=await getLiveSnapshot();
   if(snap&&name==='manage'){
     return {revision:1,published:'live-pub',drafts:[{id:'live-pub',name:'현재 운영 공개본',updatedAt:Date.now(),note:'[V3:quiet] 운영 공개본 (읽기 전용)',rating:0}],releases:[{id:'live-pub',name:'현재 운영 공개본',createdAt:Date.now(),editor:'sungwoo'}]};
   }
   if(snap&&name==='draft/live-pub'){
     return {draft:{id:'live-pub',name:'현재 운영 공개본',note:'[V3:quiet] 운영 공개본 (읽기 전용)',snapshot:snap}};
   }
 }
 throw Error('이 기기 전용 미리보기에서는 서버에 연결하지 않아요.');
}
window.addEventListener('load',()=>{
 const hint=document.querySelector('.cloud-work-status');
 if(!hint)return;
 hint.after(Object.assign(document.createElement('p'),{className:'cloud-work-status',textContent:'로컬 체험 · 운영 공개본 비교 가능(/live/) · 공동 저장/공개 꺼짐'}));
 hint.hidden=true;
 const button=document.querySelector('.cloud-trigger');
 button.disabled=true;
 button.title='운영 서버에서는 로그인 후 이용할 수 있어요.';
 const explain='기기 전용 미리보기에서는 사용할 수 없어요.';
 for(const node of document.querySelectorAll('.accounts-review,.accounts-save,.accounts-reload,.v1-link,.from-v2,#import-v1-content')){
   node.hidden=true;
 }
 const accountHelp=document.querySelector('.studio-accounts .accounts-help');
 if(accountHelp)accountHelp.textContent='계좌 화면 체험용이에요. 실제 계좌를 조회하거나 저장하지 않아요.';
 for(const b of document.querySelectorAll('button')){
   if(['축하 편지 답장','계좌 반영','계좌 반영하기'].includes(b.textContent)){b.disabled=true;b.title=explain;}
 }
});`;
createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Content-Security-Policy',"frame-ancestors 'self'; connect-src 'self'; object-src 'none'");
 const stop=(status=404)=>{res.writeHead(status);res.end();};
 if(req.headers.host!==host+':'+port||!['GET','HEAD'].includes(req.method))return stop(403);
 try{
   let path=decodeURIComponent(new URL(req.url,origin).pathname);
   if(path==='/'||path===prefix.slice(0,-1)){res.setHeader('Location',prefix);return stop(302);}
   if(path==='/live'||path==='/live/'){
     const live=await loadLivePublic();
     if(!live)return stop(502);
     const albumOverride=new URL(req.url,origin).searchParams.get('album');
     let html=live.html;
     if(albumOverride&&/^(grid|masonry|stack|print|contact|film|film-compact)$/.test(albumOverride)){
       html=html.replace(/"album":"[^"]+"/,`"album":"${albumOverride}"`);
     }
     res.setHeader('Content-Type','text/html; charset=utf-8');
     res.end(html);return;
   }
   if(path==='\/__local\/live-snapshot.json'){
     const live=await loadLivePublic();
     if(!live?.snapshot)return stop(404);
     res.setHeader('Content-Type','application/json');
     res.end(JSON.stringify(live.snapshot));return;
   }
   if(path==='/api/studio/album-previews'){
     const json=await loadLivePreviews();
     res.setHeader('Content-Type','application/json; charset=utf-8');
     res.end(json);return;
   }
   const edgePhotoMatch=/^\/api\/studio\/photo\/([a-f0-9]{64})$/.exec(path);
   if(edgePhotoMatch){
     const q=new URL(req.url,origin).searchParams.get('size');
     const suffix=q==='display'||q==='preview'?'?size='+q:'';
     const result=await fetchCachedUpstream('/api/invitation/studio/photo/'+edgePhotoMatch[1]+suffix,true);
     if(result.errorStatus)return stop(result.errorStatus);
     res.setHeader('Cache-Control','public, max-age=3600');
     res.setHeader('Content-Type',result.ct);
     res.end(result.buf);return;
   }
   if(path.startsWith('/api/invitation/studio/photo/')||path==='/api/invitation/v5/accounts'||path==='/api/invitation/v3/guestbook'||path==='/api/invitation/studio/engagement'){
     const isPhoto=path.startsWith('/api/invitation/studio/photo/');
     const result=await fetchCachedUpstream(req.url,isPhoto);
     if(result.errorStatus)return stop(result.errorStatus);
     if(isPhoto)res.setHeader('Cache-Control','public, max-age=3600');
     res.setHeader('Content-Type',result.ct);
     res.end(result.buf);return;
   }
   if(path==='/studio-login/session.mjs'){res.setHeader('Content-Type','text/javascript');res.end(localSession);return;}
   if(path.endsWith('/'))path+='index.html';
   if(path.includes('..')||path.includes('\\'))return stop();
   const editor=path.startsWith(prefix)&&allow.has(path);
   if(path==='/v6/map.html'||path==='/published/map.html')res.setHeader('Content-Security-Policy',"frame-ancestors 'self'; object-src 'none'");
   else if(!editor&&!path.startsWith('/shared/theme/')&&!path.startsWith('/v6/assets/')&&!path.startsWith('/published/')&&path!=='/v6/wedding.ics'&&path!=='/published/wedding.ics')return stop();
   const dir=editor?join(gateway,'private'):join(output,'static');
   const f=join(dir,path),type=mime[extname(f)];
   if(!type||!f.startsWith(dir+sep))return stop();
   const file=await stat(f);if(!file.isFile())return stop();
   res.setHeader('Content-Type',type);
   const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
   const start=range?Number(range[1]):0,end=Math.min(file.size-1,range?.[2]?Number(range[2]):file.size-1);
   if(start>end)return stop(416);
   if(range){res.statusCode=206;res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+file.size);}
   res.setHeader('Content-Length',end-start+1);res.setHeader('Accept-Ranges','bytes');
   if(req.method==='HEAD')return res.end();
   createReadStream(f,{start,end}).on('error',()=>res.destroy()).pipe(res);
 }catch{return stop();}
}).listen(port,host,()=>console.log(origin+prefix));
