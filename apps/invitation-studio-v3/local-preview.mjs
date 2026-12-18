// Isolated, local-only view of the connected build. Never copied into the release.
import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {readFile,stat} from 'node:fs/promises';
import {join,resolve,sep,extname} from 'node:path';

const port=Number(process.env.STUDIO_V3_PORT||8061);
const host='127.0.0.1',origin='http://'+host+':'+port;
const output=resolve(process.argv[2]||'.local/studio-v3/.vercel/output');
const gateway=join(output,'functions/gateway.func');
const allow=new Set(JSON.parse(await readFile(join(gateway,'private-manifest.json'),'utf8')));
const prefix='/lab/studio-v3/';
if(!allow.has(prefix+'index.html'))throw Error('Build the connected Studio V3 output first.');
const mime={'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.woff2':'font/woff2','.ttf':'font/ttf','.json':'application/json','.mp3':'audio/mpeg','.ics':'text/calendar'};
mime['.mp4']='video/mp4';
const localSession=`
export function registerStudioCleanup(){}
export function logout(){}
export async function studioRequest(name,options){
 if(name==='accounts'&&(!options?.method||options.method==='GET')){
   const {emptyAccounts}=await import('/lab/studio-v3/account-core.mjs');
   return {revision:0,accounts:emptyAccounts()};
 }
 throw Error('이 기기 전용 미리보기에서는 서버에 연결하지 않아요.');
}
window.addEventListener('load',()=>{
 const hint=document.querySelector('.cloud-work-status');
 if(!hint)return;
 hint.after(Object.assign(document.createElement('p'),{className:'cloud-work-status',textContent:'로컬 체험 · 공동 저장과 하객 공개는 꺼져 있어요.'}));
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
   if(path==='/studio-login/session.mjs'){res.setHeader('Content-Type','text/javascript');res.end(localSession);return;}
   if(path.endsWith('/'))path+='index.html';
   if(path.includes('..')||path.includes('\\'))return stop();
   const editor=path.startsWith(prefix)&&allow.has(path);
   if(path==='/v6/map.html')res.setHeader('Content-Security-Policy',"frame-ancestors 'self'; object-src 'none'");
   else if(!editor&&!path.startsWith('/shared/theme/')&&!path.startsWith('/v6/assets/')&&path!=='/v6/wedding.ics'&&!/^\/published\/assets\/letter-01\.(webp|mp4)$/.test(path))return stop();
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
