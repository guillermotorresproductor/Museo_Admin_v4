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
const raw=read('docs/architecture/commercial-catalog-candidate.json'),c=JSON.parse(raw),digest=createHash('sha256').update(raw).digest('hex');
const lab=read('scripts/catalog-version-lab.sql').replace("current_database()<>'account_incremental_synthetic'","current_database()<>'postgres' OR to_regclass('auth.sessions') IS NULL");
const entries=c.plans.flatMap(p=>p.moduleCodes.map(m=>'('+[c.version,p.code,m].map(q).join(',')+')')).join(',');
sql(lab+"\nINSERT INTO catalog_lab.releases VALUES ("+[c.version,'candidate',raw,digest].map(q).join(',')+"); INSERT INTO catalog_lab.plan_modules VALUES "+entries+"; INSERT INTO catalog_lab.capability_evidence SELECT DISTINCT version,module_code,false FROM catalog_lab.plan_modules; COMMIT;");
sql(read('scripts/lab/contract-binding-auth.sql'));
const actor=await user('operator'),reviewer=await user('reviewer'),other=await user('other');
sql("INSERT INTO public.profiles(id,museum_id) VALUES "+[[actor.id,A],[reviewer.id,A],[other.id,B]].map(a=>'('+a.map(q).join(',')+')').join(',')+"; INSERT INTO public.account_test_configure VALUES "+[actor,reviewer,other].map(u=>'('+q(u.id)+')').join(',')+"; UPDATE public.museum_subscriptions SET plan_code='profesional',status='active',enforcement=true,monthly_amount_cents=160000 WHERE museum_id="+q(A)+"; NOTIFY pgrst,'reload schema';");
for(let i=0;i<25;i++){const r=await rpc('lab_contract_workspace',actor.token);if(r.status===403)break;if(i===24)throw Error('Schema cache not ready: '+r.status);await new Promise(r=>setTimeout(r,500));}
forbidden(await rpc('lab_contract_workspace',actor.token));const at=await elevate(actor),bt=await elevate(other);pass('real Supabase password and TOTP; AAL1 rejected');
const initial=ok(await rpc('lab_contract_workspace',at));assert.equal(initial.account.catalog_version,'2026-12-11.1');assert.equal(initial.ticket,false);assert.equal(initial.ai_entitled,false);denied(await rpc('subscription_assert_module',at,{p_module:'ticket_reconciliation'}));pass('unbound historical contract preserved, new rights disabled in original RPC');
const makeApproval=()=>{const id=randomUUID();sql("INSERT INTO catalog_lab.binding_approvals(id,museum_id,actor_id,approved_by,expected_updated_at,expected_plan,expected_version,target_version,target_plan,reason,valid_until,compatibility_verified,contract_verified,billing_verified) SELECT "+q(id)+",s.museum_id,"+q(actor.id)+","+q(reviewer.id)+",s.updated_at,s.plan_code,b.version,"+q(c.version)+",'profesional','Synthetic authorized contract',now()+interval '10 minutes',true,true,true FROM public.museum_subscriptions s LEFT JOIN catalog_lab.contract_release b USING(museum_id) WHERE s.museum_id="+q(A)+";");return id;};
const approval=makeApproval(),request=randomUUID(),body={p_approval:approval,p_request:request};
denied(await rpc('lab_commit_binding',at,body));assert.equal(sql('SELECT count(*) FROM catalog_lab.binding_receipts'),'0');pass('unapproved catalog cannot create rights or receipts');
sql("UPDATE catalog_lab.capability_evidence SET verified=true; UPDATE catalog_lab.releases SET state='approved';"); // Synthetic evidence only, never release approval.
forbidden(await rpc('lab_commit_binding',bt,body));pass('another museum cannot consume approval');
const concurrent=(await Promise.all([rpc('lab_commit_binding',at,body),rpc('lab_commit_binding',at,body)])).map(ok);
assert.deepEqual(concurrent.map(r=>r.replayed).sort(),[false,true]);assert.equal(sql('SELECT count(*) FROM catalog_lab.binding_receipts'),'1');assert.equal(sql("SELECT count(*) FROM public.audit_logs WHERE action='subscription_contract_binding'"),'1');pass('concurrent contract binding exactly once with original plan RPC and audit');
const bound=ok(await rpc('lab_contract_workspace',at));assert.equal(bound.account.catalog_version,c.version);assert.equal(bound.ai.catalog_version,c.version);assert.equal(bound.ticket,true);assert.equal(bound.ai_entitled,true);
assert.deepEqual(bound.account.catalog.map(({display_name,currency,...p})=>p),bound.ai.plans);assert.equal(bound.ai.invoices,undefined);ok(await rpc('subscription_assert_module',at,{p_module:'ticket_reconciliation'}));pass('account and AI share bound release, original module RPC and minimized AI data');
const foreign=ok(await rpc('lab_contract_workspace',bt));assert.equal(foreign.account.catalog_version,'2026-12-11.1');assert.equal(foreign.ticket,false);pass('other museum unchanged');
denied(await rpc('lab_commit_binding',at,{p_approval:approval,p_request:randomUUID()}));pass('approval cannot be reused with new request');
denied(await rpc('subscription_change_plan',at,{p_plan_code:'empresarial',p_custom_employee_limit:30,p_custom_monthly_cents:250000,p_reason:'synthetic bypass attempt'}));assert.equal(sql("SELECT plan_code FROM public.museum_subscriptions WHERE museum_id="+q(A)),'profesional');sql("UPDATE public.museum_subscriptions SET status='past_due' WHERE museum_id="+q(A));
forbidden(await rpc('subscription_change_plan',at,{p_plan_code:'profesional',p_custom_employee_limit:null,p_custom_monthly_cents:null,p_reason:'synthetic same-plan reactivation'}));
assert.equal(sql("SELECT status FROM public.museum_subscriptions WHERE museum_id="+q(A)),'past_due');
sql("UPDATE public.museum_subscriptions SET status='active' WHERE museum_id="+q(A));
pass('old direct plan RPC cannot bypass bound version or reactivate same-plan contract');
sql("UPDATE catalog_lab.capability_evidence SET verified=false WHERE module_code='ticket_reconciliation';");assert.equal(ok(await rpc('lab_contract_workspace',at)).ticket,false);denied(await rpc('subscription_assert_module',at,{p_module:'ticket_reconciliation'}));pass('revoked capability closes original module RPC while contract persists');
sql("DELETE FROM public.account_test_configure WHERE user_id="+q(actor.id));forbidden(await rpc('lab_commit_binding',at,body));const limited=ok(await rpc('lab_contract_workspace',at));assert.equal(limited.ai.commercial_disclosed,false);assert.equal(limited.ai.museum_plan_code,null);pass('permission revocation blocks replay and private AI terms');
sql("DELETE FROM auth.sessions WHERE id="+q(claims(at).session_id));forbidden(await rpc('lab_contract_workspace',at));forbidden(await rpc('lab_commit_binding',at,body));pass('revoked actual Auth session blocks reads and replay even with unexpired JWT');
assert.equal(sql('SELECT count(*) FROM catalog_lab.transition_permits'),'0');assert.equal(sql('SELECT count(*) FROM public.employees'),'21');pass('no dangling transition permit or change to employee records');
console.log('PASS: '+checks+' focused real Auth/contract checks');
