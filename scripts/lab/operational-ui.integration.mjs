// CI-only: actual loopback PostgREST verifies signed JWTs and executes PostgreSQL RPCs.
// Synthetic identity/permission fixture, not a Supabase Auth login or production gateway.
import assert from 'node:assert/strict';
import {createHmac,randomUUID} from 'node:crypto';
import {createServer} from 'node:http';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
const mode=process.argv[2];assert(['announcements','tickets'].includes(mode));
const secret=process.env.ACCOUNT_TEST_JWT_SECRET;assert(/^[a-f0-9]{64}$/.test(secret||''));
const upstream='http://127.0.0.1:33000';
const ids={publisher:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',other:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',reader:'cccccccc-cccc-4ccc-8ccc-cccccccccccc',inactive:'dddddddd-dddd-4ddd-8ddd-dddddddddddd'};
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
function token(id,key=secret,exp=Math.floor(Date.now()/1000)+600){const part=encode({alg:'HS256',typ:'JWT'})+'.'+encode({sub:id,role:'authenticated',exp});return part+'.'+createHmac('sha256',key).update(part).digest('base64url');}
const a=token(ids.publisher),b=token(ids.other),c=token(ids.reader),d=token(ids.inactive);
const allowed=new Set(mode==='announcements'?['workspace','publish','archive','mark_read']:['workspace','approve','post']);
async function rpc(name,jwt,body={}){
 const response=await fetch(upstream+'/rpc/'+name,{method:'POST',headers:{'Content-Type':'application/json',...(jwt?{Authorization:'Bearer '+jwt}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
 return {status:response.status,data:await response.json()};
}
function ok(r){assert.equal(r.status,200,JSON.stringify(r.data));return r.data;}
const denied=r=>assert([401,403,404].includes(r.status),JSON.stringify(r));
let count=0;const pass=label=>{count++;console.log('PASS: '+label);};
denied(await rpc('workspace',null));denied(await rpc('workspace',token(ids.publisher,'0'.repeat(64))));denied(await rpc('workspace',token(ids.publisher,secret,Math.floor(Date.now()/1000)-120)));pass('signed JWT transport rejects anonymous, forged and expired credentials');
let batch,concurrentNotice;
if(mode==='announcements'){
 const request={p_title:'Concurrent synthetic notice',p_body:'Same request from independent sessions',p_request_id:randomUUID()};
 const result=(await Promise.all([rpc('publish',a,request),rpc('publish',a,request)])).map(ok);
 assert.equal(result[0].id,result[1].id);assert.deepEqual(result.map(r=>r.replayed).sort(),[false,true]);concurrentNotice=result[0].id;
 assert.equal(ok(await rpc('workspace',a)).notices.length,1);pass('two parallel HTTP publications return one durable identity');
 const outsider=ok(await rpc('workspace',b));assert.equal(outsider.notices.length,0);denied(await rpc('archive',b,{p_id:concurrentNotice}));denied(await rpc('workspace',d));denied(await rpc('publish',c,{...request,p_request_id:randomUUID()}));pass('tenant isolation, inactive staff and reader mutation denial');
}else{
 const own=ok(await rpc('workspace',a));assert.equal(own.batches.length,1);batch=own.batches[0].id;assert.equal(own.batches[0].can_post,false);
 // B is still legacy/unsubscribed in the fixture, so either authorized-empty or forbidden.
 const foreign=await rpc('workspace',b);if(foreign.status===200)assert.equal(foreign.data.batches.length,0);else denied(foreign);
 denied(await rpc('approve',b,{p_batch:batch,p_deposit_reference:'foreign',p_deposit_cents:1500,p_checked_manual_overlap:true}));
 assert.notEqual((await rpc('ingest',a,{})).status,200);pass('only authorized settlement projection; cross-tenant review and browser ingestion blocked');
}
let actor=mode==='announcements'?a:c,origin;
const files=new Map([['/announcements',['index.html','text/html']],['/tickets',['index.html','text/html']],['/operational.mjs',['operational.mjs','text/javascript']],['/operational.css',['operational.css','text/css']]]);
const server=createServer(async(req,res)=>{
 const headers={'Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
 try{
  if(req.headers.host!==origin.host){res.writeHead(403,headers).end();return;}
  const f=files.get(req.url);if(req.method==='GET'&&f){res.writeHead(200,{...headers,'Content-Type':f[1]+'; charset=utf-8'}).end(await readFile(new URL('./operational-ui/'+f[0],import.meta.url)));return;}
  if(req.method!=='POST'||req.headers.origin!==origin.origin||!req.url.startsWith('/api/'+mode+'/')){res.writeHead(403,headers).end();return;}
  const action=req.url.slice(('/api/'+mode+'/').length);if(!allowed.has(action)){res.writeHead(404,headers).end();return;}
  const chunks=[];let length=0;for await(const chunk of req){length+=chunk.length;if(length>50000){res.writeHead(413,headers).end();return;}chunks.push(chunk);}
  const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));const result=await rpc(action,actor,body);
  res.writeHead(result.status,{...headers,'Content-Type':'application/json'}).end(JSON.stringify(result.data));
 }catch{res.writeHead(500,headers).end();}
});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,label,ms=18000){const start=Date.now();while(Date.now()-start<ms){if(await fn())return;await delay(100);}throw Error('Timeout: '+label);}
let chrome,ws,profile;
try{
 server.listen(0,'127.0.0.1');await once(server,'listening');origin=new URL('http://127.0.0.1:'+server.address().port);
 profile=await mkdtemp(join(tmpdir(),'instituva-operational-ui-'));
 chrome=spawn('google-chrome',['--headless=new','--disable-gpu','--disable-dev-shm-usage','--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-sync','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
 let launchError=null;chrome.on('error',e=>{launchError=e;});let port;
 await until(async()=>{if(launchError)throw launchError;try{port=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];return !!port;}catch{return false;}},'Chrome debugger');
 const targets=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
 let sequence=0;const calls=new Map(),errors=[];
 ws.addEventListener('message',e=>{const msg=JSON.parse(e.data);if(msg.id&&calls.has(msg.id)){const p=calls.get(msg.id);calls.delete(msg.id);clearTimeout(p.timer);msg.error?p.reject(Error(msg.error.message)):p.resolve(msg.result);}if(msg.method==='Runtime.exceptionThrown')errors.push(msg.params.exceptionDetails.text);});
 function send(method,params={}){return new Promise((resolve,reject)=>{const id=++sequence;const timer=setTimeout(()=>{calls.delete(id);reject(Error('CDP timeout '+method));},20000);calls.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}));});}
 async function evalJs(expression){const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error('Browser evaluation failed');return r.result.value;}
 async function load(){await send('Page.navigate',{url:origin.origin+'/'+mode+'?r='+randomUUID()});}
 // Exact static paths only: use Page.reload or navigate via same fixed path with load event.
 async function open(){const event=new Promise((resolve,reject)=>{const t=setTimeout(()=>{ws.removeEventListener('message',listener);reject(Error('navigation timeout'));},20000);function listener(e){if(JSON.parse(e.data).method==='Page.loadEventFired'){clearTimeout(t);ws.removeEventListener('message',listener);resolve();}}ws.addEventListener('message',listener);});await Promise.all([event,send('Page.navigate',{url:origin.origin+'/'+mode})]);await until(()=>evalJs("document.querySelector('#workspace')?.getAttribute('aria-busy')==='false'"),'workspace ready');await evalJs('window.confirm=()=>true');}
 const body=()=>evalJs('document.body.innerText');
 const contains=async value=>(await body()).includes(value);
 const settled=()=>evalJs("document.querySelector('#workspace')?.getAttribute('aria-busy')==='false'");
 async function click(text){await evalJs("Array.from(document.querySelectorAll('button')).find(x=>x.textContent==="+JSON.stringify(text)+").click()");}
 await send('Runtime.enable');await send('Page.enable');await open();
 if(mode==='announcements'){
  assert(await contains('Concurrent synthetic notice'));await evalJs("document.querySelector('[name=title]').value='Browser synthetic bulletin';document.querySelector('[name=body]').value='<script>never execute</script>';document.querySelector('form').requestSubmit()");
  await until(async()=>await settled()&&await contains('Boletín publicado.'),'browser publication');
  const notice=ok(await rpc('workspace',a)).notices.find(x=>x.title==='Browser synthetic bulletin');assert(notice);assert(await contains('<script>never execute</script>'));assert.equal(await evalJs("document.querySelectorAll('.notice-body script').length"),0);pass('browser publishes through live RPC; notice text is not executable HTML');
  actor=c;await open();assert(!await contains('Nuevo boletín'));assert(await contains('Browser synthetic bulletin'));
  await evalJs("Array.from(document.querySelectorAll('article')).find(x=>x.innerText.includes('Browser synthetic bulletin')).querySelector('button').click()");
  await until(async()=>await settled()&&await contains('Lectura confirmada.'),'browser read');
  assert(ok(await rpc('workspace',c)).notices.find(x=>x.id===notice.id).read_at);pass('recipient browser confirms read without publisher controls');
  actor=a;await open();await evalJs("Array.from(document.querySelectorAll('article')).find(x=>x.innerText.includes('Browser synthetic bulletin')).querySelectorAll('button')[Array.from(Array.from(document.querySelectorAll('article')).find(x=>x.innerText.includes('Browser synthetic bulletin')).querySelectorAll('button')).findIndex(x=>x.textContent==='Archivar')].click()");
  await until(async()=>await settled()&&await contains('Boletín archivado.'),'browser archive');
  assert.equal(ok(await rpc('workspace',a)).notices.find(x=>x.id===notice.id).status,'archived');actor=c;await open();assert(!await contains('Browser synthetic bulletin'));pass('archive visible to publisher only, archived content hidden from recipient');
 }else{
  assert(await contains('UI-FIXTURE-001'));assert(await contains('Aprobar cuadre'));assert(!await contains('Contabilizar en Finanzas'));
  await evalJs("document.querySelector('[name=reference]').value='bank-ui-fixture';document.querySelector('[name=deposit]').value='15.00';document.querySelector('input[type=checkbox]').checked=true;document.querySelector('form').requestSubmit()");
  await until(async()=>await settled()&&await contains('Cuadre aprobado.'),'browser approval');
  assert.equal(ok(await rpc('workspace',c)).batches[0].status,'approved');assert(!await contains('Contabilizar en Finanzas'));pass('reviewer browser approves exact deposit; no self posting control');
  actor=a;await open();assert(await contains('Contabilizar en Finanzas'));
  const [,r]=await Promise.all([click('Contabilizar en Finanzas'),rpc('post',a,{p_batch:batch})]);ok(r);
  await until(async()=>await settled()&&await contains('Liquidación contabilizada.'),'browser posting');
  const posted=ok(await rpc('workspace',a)).batches[0];assert.equal(posted.status,'posted');assert.equal(posted.movement_count,2);assert(!await contains('Contabilizar en Finanzas'));pass('parallel browser and HTTP post yield one batch receipt and two movement IDs');
 }
 actor=null;await open();assert(await contains('Sesión o acceso no autorizado.'));assert(!await contains(mode==='tickets'?'UI-FIXTURE-001':'Concurrent synthetic notice'));assert.equal(await evalJs('localStorage.length+sessionStorage.length'),0);assert.equal(errors.length,0);pass('session denial clears operational UI; no persisted browser storage or script exception');
 console.log('PASS: '+mode+' '+count+' focused HTTP/browser acceptance checks');
}finally{ws?.close();if(chrome){chrome.kill('SIGTERM');await Promise.race([once(chrome,'exit').catch(()=>{}),delay(1500)]);if(chrome.exitCode===null)chrome.kill('SIGKILL');}if(server.listening)await new Promise(r=>server.close(r));if(profile)await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100});}
