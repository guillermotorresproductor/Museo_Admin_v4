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

const foundation=read('docs/release-candidate/01-foundation.up.sql'),up=read('docs/release-candidate/02-contract-bridge.up.sql'),down=read('docs/release-candidate/02-contract-bridge.down.sql');
const version=JSON.parse(read('docs/architecture/commercial-catalog-candidate.json')).version;
const museum=await user('museum-staff'),actor=await user('central-executor'),reviewer=await user('central-reviewer');
sql("INSERT INTO public.profiles(id,museum_id) VALUES ("+q(museum.id)+","+q(A)+"); INSERT INTO public.account_test_configure VALUES ("+q(museum.id)+"); UPDATE public.museum_subscriptions SET plan_code='profesional',status='active',enforcement=true,monthly_amount_cents=160000 WHERE museum_id="+q(A));
const baseline=()=>sql("SELECT jsonb_build_array((SELECT jsonb_agg(to_jsonb(s) ORDER BY museum_id) FROM public.museum_subscriptions s),(SELECT count(*) FROM public.employees),(SELECT count(*) FROM public.audit_logs),(SELECT jsonb_agg(replace(pg_get_functiondef(p.oid),chr(13),'') ORDER BY p.proname) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('subscription_change_plan','subscription_snapshot','subscription_module_decision','instituva_ai_account_context')))::text;");
const before=baseline(),accountBefore=ok(await rpc('subscription_snapshot',museum.token)),aiBefore=ok(await rpc('instituva_ai_account_context',museum.token));
sql(foundation);sql(up);sql("NOTIFY pgrst,'reload schema';");
assert.deepEqual(ok(await rpc('subscription_snapshot',museum.token)),accountBefore);assert.deepEqual(ok(await rpc('instituva_ai_account_context',museum.token)),aiBefore);
assert.equal(sql("SELECT enabled FROM instituva_contract_private.activation_control"),'f');assert.equal(sql("SELECT count(*) FROM instituva_contract_private.binding_approvals"),'0');pass('inactive bridge preserves original historical Account and AI projection, no approvals');
sql(down);assert.equal(baseline(),before);pass('reversal restores original functions and business rows');
sql(up);sql("INSERT INTO central_private.staff VALUES ("+q(actor.id)+",true),("+q(reviewer.id)+",true); INSERT INTO central_private.institution_grants VALUES ("+q(actor.id)+","+q(A)+",'ceo',true),("+q(reviewer.id)+","+q(A)+",'ceo',true); INSERT INTO central_private.binding_grants VALUES ("+q(actor.id)+","+q(A)+",true),("+q(reviewer.id)+","+q(A)+",true); NOTIFY pgrst,'reload schema';");
const at=await elevate(actor),rt=await elevate(reviewer);
const authorize=(token,inst=A,plan='profesional')=>rpc('instituva_central_contract_authorization',token,{p_institution:inst,p_plan:plan});
const commit=(token,approval,request,inst=A)=>rpc('instituva_central_commit_contract',token,{p_institution:inst,p_approval:approval,p_request:request});
for(let i=0;i<20;i++){const r=await authorize(at);if(r.ok)break;if(i===19)throw Error('Schema unavailable '+r.status);await new Promise(r=>setTimeout(r,500));}
forbidden(await authorize(actor.token));forbidden(await authorize(at,B));forbidden(await authorize(museum.token));
assert.equal(ok(await authorize(at)).activation_enabled,false);forbidden(await commit(at,randomUUID(),randomUUID()));pass('live AAL2 and institution grants required; installed bridge is disabled');
const request=randomUUID(),digest='a'.repeat(64);
sql("UPDATE instituva_contract_private.activation_control SET ceo_user_id="+q(actor.id)+";");
assert.equal(ok(await authorize(rt)).activation_enabled,false);forbidden(await commit(rt,randomUUID(),request));
const prepare=(plan='profesional',modules="ARRAY['collections']::text[]",sha=digest,expected="updated_at")=>"SELECT instituva_contract_private.prepare_binding(museum_id,"+q(version)+","+q(plan)+",NULL,NULL,"+expected+",plan_code,NULL,"+modules+","+q(sha)+","+q(digest)+","+q(digest)+",'Synthetic verified evidence',now()-interval '1 minute',now()+interval '10 minutes') FROM public.museum_subscriptions WHERE museum_id="+q(A);
assert.throws(()=>sql(prepare()),/RELEASE_NOT_READY/);
sql("UPDATE instituva_contract_private.activation_control SET enabled=true;");
assert.equal(ok(await authorize(at)).activation_enabled,false);denied(await commit(at,randomUUID(),request));forbidden(await rpc('subscription_change_plan',museum.token,{p_plan_code:'profesional',p_custom_employee_limit:null,p_custom_monthly_cents:null,p_reason:'Bypass before binding'}));pass('enabled bridge refuses unapproved release and local approval bypass');
sql("UPDATE instituva_contract_private.capability_evidence SET verified=true; UPDATE instituva_contract_private.releases SET state='approved';");
assert.throws(()=>sql(prepare('profesional',"ARRAY['nonexistent_module']::text[]")),/REQUIRED_MODULES_NOT_INCLUDED/);
assert.throws(()=>sql(prepare('profesional',"ARRAY['collections']::text[]",'invalid')),/INVALID_VERIFIED_EVIDENCE/);
assert.throws(()=>sql(prepare('profesional',"ARRAY['collections']::text[]",digest,"updated_at-interval '1 second'")),/STALE_SUBSCRIPTION/);
assert.throws(()=>sql("SET ROLE authenticated; "+prepare()),/permission denied/);
assert.equal(sql("SELECT has_function_privilege('service_role','instituva_contract_private.prepare_binding(uuid,text,text,integer,integer,timestamptz,text,text,text[],text,text,text,text,timestamptz,timestamptz)','EXECUTE')"),'f');
const beforePrepare=baseline();
const approval=sql(prepare());assert.match(approval,/^[0-9a-f-]{36}$/);assert.equal(baseline(),beforePrepare);assert.throws(()=>sql(prepare()),/EXISTING_PREPARATION/);pass('private evidence preparation requires exact snapshot, approved release, valid hashes and modules; no business records written');
assert.equal(ok(await authorize(rt)).activation_enabled,false);forbidden(await commit(rt,approval,request));forbidden(await commit(actor.token,approval,request));pass('only designated CEO with MFA can execute prepared contract, even another CEO-role holder is denied');
const ready=ok(await authorize(at));assert.equal(ready.activation_enabled,true);assert.equal(ready.approval_id,approval);assert.equal(ready.catalog_version,version);assert.equal(ready.monthly_cents,160000);assert.equal(ready.employee_limit,25);
const receipts=(await Promise.all([commit(at,approval,request),commit(at,approval,request)])).map(ok);assert.deepEqual(receipts.map(x=>x.replayed).sort(),[false,true]);assert.equal(sql("SELECT count(*) FROM instituva_contract_private.binding_receipts"),'1');assert.equal(sql("SELECT count(*) FROM public.subscription_events WHERE central_actor_id="+q(actor.id)+" AND actor_id IS NULL"),'1');assert.equal(sql("SELECT count(*) FROM public.audit_logs WHERE central_actor_id="+q(actor.id)+" AND user_id IS NULL"),'2');assert.equal(sql("SELECT count(*) FROM public.profiles WHERE id="+q(actor.id)),'0');assert.equal(sql("SELECT count(*) FROM public.audit_logs WHERE central_actor_id="+q(actor.id)+" AND new_value->>'confirmation'='explicit_contract_commit' AND new_value->>'confirmation_session_id'="+q(claims(at).session_id)),'1');pass('CEO explicit transaction commits once with corporate identity, confirmation and session audit');
const bound=ok(await rpc('subscription_snapshot',museum.token)),ai=ok(await rpc('instituva_ai_account_context',museum.token));assert.equal(bound.catalog_version,version);assert.equal(ai.catalog_version,version);assert.equal(ai.invoices,undefined);assert.deepEqual(bound.catalog.map(({display_name,currency,...p})=>p),ai.plans);
forbidden(await rpc('subscription_change_plan',museum.token,{p_plan_code:'profesional',p_custom_employee_limit:null,p_custom_monthly_cents:null,p_reason:'Bypass'}));denied(await commit(at,approval,randomUUID()));assert.throws(()=>sql(down),/ROLLBACK_REFUSED_PRESERVE_CONTRACT_HISTORY/);pass('bound projections agree, old plan bypass denied and used bridge cannot be destructively reversed');
sql("DELETE FROM auth.sessions WHERE id="+q(claims(at).session_id));forbidden(await commit(at,approval,request));pass('revoked CENTRAL session cannot replay');
console.log('PASS: '+checks+' focused release bridge checks');
