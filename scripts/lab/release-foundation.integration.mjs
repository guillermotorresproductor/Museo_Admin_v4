// Disposable local Supabase only. Reuse original migrations and candidate catalog.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync,execFileSync} from 'node:child_process';
import {randomBytes,randomUUID,createHash,createHmac} from 'node:crypto';
const cfg=JSON.parse(readFileSync(process.argv[2],'utf8'));
const api=new URL(cfg.API_URL),db=new URL(cfg.DB_URL);
assert(api.protocol==='http:'&&api.hostname==='127.0.0.1'&&api.port==='54321'&&api.pathname==='/'&&!api.username&&!api.password&&!api.search);
assert(db.protocol==='postgresql:'&&db.hostname==='127.0.0.1'&&db.port==='54322'&&db.pathname==='/postgres'&&db.username==='postgres'&&!db.search);
const anon=cfg.ANON_KEY??cfg.PUBLISHABLE_KEY,admin=cfg.SERVICE_ROLE_KEY??cfg.SECRET_KEY;
assert(anon&&admin);
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
const q=x=>"'"+String(x).replaceAll("'","''")+"'";
function sql(input){const r=spawnSync('psql',['-X','-qAt','-v','ON_ERROR_STOP=1','-h','127.0.0.1','-p','54322','-U','postgres','-d','postgres'],{input,encoding:'utf8',timeout:40000,env:{PATH:process.env.PATH,PGPASSWORD:decodeURIComponent(db.password),PGCONNECT_TIMEOUT:'5'}});if(r.status!==0)throw Error('Fixture SQL: '+r.stderr.slice(0,700));return r.stdout.trim();}
async function call(path,{token,privileged=false,body,method='POST'}={}){assert(path.startsWith('/auth/v1/')||path.startsWith('/rest/v1/rpc/'));const key=privileged?admin:anon;const r=await fetch(api.origin+path,{method,redirect:'error',signal:AbortSignal.timeout(15000),headers:{apikey:key,Authorization:'Bearer '+(token??key),'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});let data=null;try{data=await r.json();}catch{}return {status:r.status,ok:r.ok,data};}
const ok=r=>{assert(r.ok,JSON.stringify({status:r.status,code:r.data?.code??r.data?.error_code,message:r.data?.message}));return r.data;};
const rpc=(name,token,body={})=>call('/rest/v1/rpc/'+name,{token,body});
const claims=t=>JSON.parse(Buffer.from(t.split('.')[1],'base64url').toString());
async function user(label){const email=label+'-'+randomBytes(5).toString('hex')+'@example.test',password=randomBytes(30).toString('base64url')+'!aA0';const u=ok(await call('/auth/v1/admin/users',{privileged:true,body:{email,password,email_confirm:true,user_metadata:{role:'ceo'}}}));const login=ok(await call('/auth/v1/token?grant_type=password',{body:{email,password}}));assert.equal(claims(login.access_token).sub,u.id);return {id:u.id,token:login.access_token};}
function totp(secret){let bits=0,v=0;const bytes=[];for(const ch of secret.toUpperCase().replace(/=+$/,'')){const n='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(ch);assert(n>=0);v=(v<<5)|n;bits+=5;if(bits>=8){bits-=8;bytes.push((v>>bits)&255);}}const ctr=Buffer.alloc(8);ctr.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));const h=createHmac('sha1',Buffer.from(bytes)).update(ctr).digest(),off=h[h.length-1]&15;return String((h.readUInt32BE(off)&0x7fffffff)%1000000).padStart(6,'0');}
async function elevate(u){const f=ok(await call('/auth/v1/factors',{token:u.token,body:{factor_type:'totp',friendly_name:'Synthetic test'}}));const ch=ok(await call('/auth/v1/factors/'+f.id+'/challenge',{token:u.token,body:{}}));if(Date.now()%30000>28000)await new Promise(r=>setTimeout(r,2100));const t=ok(await call('/auth/v1/factors/'+f.id+'/verify',{token:u.token,body:{challenge_id:ch.id,code:totp(f.totp.secret)}})).access_token;assert.equal(claims(t).aal,'aal2');return t;}
let checks=0;function pass(label){checks++;console.log('PASS: '+label);}
const forbidden=r=>assert([401,403].includes(r.status),JSON.stringify(r));
const denied=r=>assert(!r.ok,JSON.stringify(r));
const bootstrap=execFileSync(process.execPath,['scripts/test-account-incremental.mjs','--real-auth-bootstrap'],{encoding:'utf8'});
sql(bootstrap);
sql("CREATE TABLE public.account_test_configure(user_id uuid PRIMARY KEY REFERENCES public.profiles(id)); REVOKE ALL ON public.account_test_configure FROM PUBLIC,anon,authenticated; ALTER TABLE public.account_test_configure ENABLE ROW LEVEL SECURITY; CREATE OR REPLACE FUNCTION public.has_permission(requested_permission text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT requested_permission='system.configure' AND EXISTS(SELECT 1 FROM public.account_test_configure WHERE user_id=auth.uid()) $$;");

const up=read('docs/release-candidate/01-foundation.up.sql'),down=read('docs/release-candidate/01-foundation.down.sql');
const baseline=()=>sql("SELECT jsonb_build_array((SELECT jsonb_agg(to_jsonb(s) ORDER BY museum_id) FROM public.museum_subscriptions s),(SELECT count(*) FROM public.employees),(SELECT count(*) FROM public.audit_logs),(SELECT pg_get_functiondef('public.subscription_change_plan(text,integer,integer,text)'::regprocedure)))::text;");
const before=baseline();
sql(up);
assert.equal(baseline(),before);assert.equal(sql("SELECT count(*) FROM instituva_contract_private.plan_modules"),'44');
assert.equal(sql("SELECT count(*) FROM instituva_contract_private.capability_evidence WHERE verified"),'0');assert.equal(sql("SELECT count(*) FROM central_private.staff"),'0');assert.equal(sql("SELECT count(*) FROM instituva_contract_private.contract_release"),'0');pass('transactional install does not modify original subscription data, RPC, employees or audit; no grants or approved capabilities');
assert.equal(sql("SELECT count(*) FROM instituva_collective_private.releases WHERE state='candidate' AND approved_by IS NULL"),'1');
assert.equal(sql("SELECT has_table_privilege('authenticated','instituva_collective_private.releases','SELECT') OR has_table_privilege('anon','instituva_collective_private.releases','SELECT') OR has_function_privilege('anon','public.instituva_collective_release()','EXECUTE')"),'f');
const u=await user('release-test');sql("NOTIFY pgrst,'reload schema'");
let result;for(let i=0;i<20;i++){result=await rpc('instituva_collective_release',u.token);if(result.ok)break;await new Promise(r=>setTimeout(r,500));}
assert.equal(ok(result),null);pass('authenticated session cannot receive candidate knowledge, and no anonymous/direct table access');
const raw=read('supabase/functions/instituva-ai-v2/collective-knowledge.mjs');const content=JSON.parse(raw.slice(raw.indexOf('= {')+2,raw.indexOf('\n};')+2));
const digest=createHash('sha256').update(JSON.stringify(content)).digest('hex');assert.equal(sql("SELECT sha256 FROM instituva_collective_private.releases"),digest);pass('bundled knowledge matches persisted candidate byte-for-byte');
const removal=down.replace(/^BEGIN;\s*/m,'').replace(/^COMMIT;\s*$/m,'');
assert.throws(()=>sql("BEGIN; UPDATE instituva_collective_private.releases SET state='approved',approved_by="+q(u.id)+",approved_at=now();\n"+removal),/ROLLBACK_REFUSED_PRESERVE_HISTORY/);
assert.equal(sql("SELECT state FROM instituva_collective_private.releases"),'candidate');
assert.throws(()=>sql("BEGIN; INSERT INTO central_private.staff VALUES ("+q(u.id)+",true);\n"+removal),/ROLLBACK_REFUSED_PRESERVE_HISTORY/);pass('reversal rejects approval history and assigned authority; failed rollback leaves original candidate intact');
sql(down);
assert.equal(baseline(),before);assert.equal(sql("SELECT to_regnamespace('central_private') IS NULL AND to_regnamespace('instituva_contract_private') IS NULL AND to_regnamespace('instituva_collective_private') IS NULL AND to_regprocedure('public.instituva_collective_release()') IS NULL"),'t');pass('unused foundation reverses without dropping preexisting structures or changing existing rows');
console.log('PASS: '+checks+' focused reversible foundation checks');
