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

const root='docs/release-candidate/';
sql(read(root+'01-foundation.up.sql'));sql(read(root+'02-contract-bridge.up.sql'));
sql(read('scripts/lab/ai-reader-fixture.sql'));
sql(`
-- Metadata-derived support and timezone fixtures; only fictitious identities and settings.
ALTER TABLE public.profiles ALTER COLUMN museum_id DROP NOT NULL,ADD COLUMN role text NOT NULL DEFAULT 'employee',ADD COLUMN full_name text NOT NULL DEFAULT 'Synthetic staff';
ALTER TABLE public.attendance_settings ADD COLUMN timezone text NOT NULL DEFAULT 'UTC';
INSERT INTO public.attendance_settings(museum_id,timezone) VALUES ('${A}','America/Puerto_Rico'),('${B}','Asia/Tokyo');
CREATE SCHEMA instituva_support;
CREATE TABLE instituva_support.assignments(museum_id uuid NOT NULL REFERENCES public.museums(id),user_id uuid NOT NULL REFERENCES public.profiles(id),assigned_at timestamptz NOT NULL DEFAULT now(),revoked_at timestamptz,PRIMARY KEY(museum_id,user_id));
REVOKE ALL ON SCHEMA instituva_support FROM PUBLIC,anon,authenticated;
CREATE FUNCTION instituva_support.has_access(target_museum uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $fixture$ SELECT coalesce(auth.jwt()->>'aal'='aal2',false) AND EXISTS(SELECT 1 FROM instituva_support.assignments a WHERE a.user_id=auth.uid() AND a.museum_id=target_museum AND a.revoked_at IS NULL) $fixture$;
CREATE FUNCTION instituva_support.assigned_museum() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $fixture$ SELECT CASE WHEN count(*)=1 THEN (array_agg(a.museum_id))[1] END FROM instituva_support.assignments a JOIN public.profiles p ON p.id=a.user_id WHERE p.role='instituva_support' AND a.user_id=auth.uid() AND instituva_support.has_access(a.museum_id) $fixture$;
CREATE OR REPLACE FUNCTION public.current_support_context() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $fixture$ SELECT jsonb_build_object('id',p.id,'full_name',p.full_name,'role',p.role,'museum_id',m.id,'status','active') FROM public.profiles p JOIN public.museums m ON m.id=instituva_support.assigned_museum() WHERE p.id=auth.uid() AND p.role='instituva_support' $fixture$;
CREATE OR REPLACE FUNCTION public.current_user_museum_id() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $fixture$ SELECT coalesce(instituva_support.assigned_museum(),(SELECT museum_id FROM public.profiles WHERE id=auth.uid())) $fixture$;
CREATE FUNCTION public.attendance_shift_timezone(p_museum uuid) RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $fixture$ DECLARE tz text; BEGIN SELECT nullif(trim(timezone),'') INTO tz FROM public.attendance_settings WHERE museum_id=p_museum; IF tz IS NULL THEN RAISE EXCEPTION 'SHIFT_TIMEZONE_NOT_CONFIGURED' USING errcode='P0001'; END IF; RETURN tz; END $fixture$;
REVOKE ALL ON FUNCTION public.attendance_shift_timezone(uuid) FROM PUBLIC,anon,authenticated;
`);
sql(read('scripts/lab/ai-reader-observed.sql'));sql(read('scripts/lab/ai-geofence-observed.sql'));
sql("REVOKE ALL ON FUNCTION public.instituva_ai_read(jsonb),public.instituva_ai_geofence(uuid,timestamptz,timestamptz) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.instituva_ai_read(jsonb),public.instituva_ai_geofence(uuid,timestamptz,timestamptz) TO authenticated; ALTER FUNCTION public.instituva_ai_read(jsonb) OWNER TO instituva_ai_reader; ALTER FUNCTION public.instituva_ai_geofence(uuid,timestamptz,timestamptz) OWNER TO instituva_ai_reader; REVOKE CREATE ON SCHEMA public FROM instituva_ai_reader;");
const a=await user('pilot-staff'),b=await user('new-museum-staff');
sql("INSERT INTO public.profiles(id,museum_id) VALUES ("+q(a.id)+","+q(A)+"),("+q(b.id)+","+q(B)+"); UPDATE public.employees SET profile_id="+q(a.id)+",access_profile='director_ejecutivo' WHERE id=(SELECT id FROM public.employees WHERE museum_id="+q(A)+" ORDER BY id LIMIT 1); INSERT INTO public.employees(museum_id,status,profile_id,access_profile) VALUES ("+q(B)+",'activo',"+q(b.id)+",'director_ejecutivo'); UPDATE public.museum_subscriptions SET plan_code='profesional',status='active',enforcement=true,monthly_amount_cents=160000; NOTIFY pgrst,'reload schema';");
const readAI=token=>rpc('instituva_ai_read',token,{p_request:{table:'finance_records',operation:'list',fields:['id','museum_id','concept'],filters:[],limit:10,offset:0}});
for(let i=0;i<20;i++){const r=await readAI(a.token);if(r.ok)break;if(i===19)throw Error('Reader unavailable '+r.status);await new Promise(r=>setTimeout(r,500));}
const baseline=()=>sql("SELECT jsonb_agg(jsonb_build_array(p.proname,replace(pg_get_functiondef(p.oid),chr(13),''),pg_get_userbyid(p.proowner),p.proacl::text) ORDER BY p.proname)::text FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('instituva_ai_read','instituva_ai_geofence');");
const before=baseline(),dataBefore=ok(await readAI(a.token));
const up=read(root+'03-ai-guard.up.sql'),down=read(root+'03-ai-guard.down.sql');sql(up);sql("NOTIFY pgrst,'reload schema';");
assert.deepEqual(ok(await readAI(a.token)),dataBefore);
for(let i=0;i<20;i++){const r=await rpc('instituva_ai_access',a.token);if(r.status===403)break;if(i===19)throw Error('Gate unavailable '+r.status);await new Promise(r=>setTimeout(r,500));}
forbidden(await rpc('instituva_ai_access',a.token));pass('prepared install preserves legacy reader and does not enable new Edge access');
sql(down);assert.equal(baseline(),before);pass('unused guard restores original SQL definitions, owner and EXECUTE ACLs');
sql(up);sql("INSERT INTO ai_rollout_private.institutions VALUES ("+q(A)+",'pilot',true),("+q(B)+",'contract',true);");
assert.throws(()=>sql("UPDATE ai_rollout_private.control SET state='enforced',pilot_museum_id="+q(B)),/PILOT_SCOPE_REQUIRED/);
sql("UPDATE ai_rollout_private.control SET state='enforced',pilot_museum_id="+q(A)+"; NOTIFY pgrst,'reload schema';");
for(let i=0;i<20;i++){const r=await rpc('instituva_ai_access',a.token);if(r.ok)break;if(i===19)throw Error('Enforced gate unavailable '+r.status);await new Promise(r=>setTimeout(r,500));}
const pilot=ok(await rpc('instituva_ai_access',a.token));assert.equal(pilot.knowledge_scope,'pilot');assert.equal(pilot.contract_bound,false);
forbidden(await readAI(b.token));forbidden(await rpc('instituva_ai_access',b.token));assert.equal(ok(await readAI(a.token)).rows[0].museum_id,A);pass('explicit pilot preserved; second institution cannot use original reader without contract');
const version=JSON.parse(read('docs/architecture/commercial-catalog-candidate.json')).version;
sql("UPDATE instituva_contract_private.capability_evidence SET verified=true; UPDATE instituva_contract_private.releases SET state='approved'; INSERT INTO instituva_contract_private.contract_release VALUES ("+q(B)+","+q(version)+",'profesional',now());");
const newMuseum=ok(await rpc('instituva_ai_access',b.token));
const {instituvaCommercialContext:guard}=await import('../../supabase/functions/_shared/commercial-context-guard.mjs');
const account=ok(await rpc('subscription_snapshot',b.token)),aiContext=ok(await rpc('instituva_ai_account_context',b.token));
assert.equal(account.catalog_binding_verified,true);assert.equal(aiContext.catalog_binding_verified,true);assert(guard.accountMatches(account));assert.equal(guard.normalizeAi(aiContext).catalog_version,version);assert.equal(newMuseum.knowledge_scope,'collective');assert.equal(newMuseum.contract_bound,true);
assert.equal(ok(await readAI(b.token)).rows[0].museum_id,B);assert.equal(ok(await rpc('instituva_collective_release',b.token)),null);pass('new contract has own data only; collective remains unavailable pending approval');
sql("UPDATE instituva_collective_private.releases SET state='approved',approved_by="+q(a.id)+",approved_at=now();"); // Disposable synthetic approval, not a real content approval.
const release=ok(await rpc('instituva_collective_release',b.token));assert.match(release.sha256,/^[0-9a-f]{64}$/);assert.equal(release.version,'collective-2026-12-12.candidate.1');
assert.equal(sql("SELECT pg_get_userbyid(proowner)='instituva_ai_reader' FROM pg_proc WHERE oid='public.instituva_ai_read(jsonb)'::regprocedure"),'t');
assert.equal(sql("SELECT has_table_privilege('instituva_ai_reader','public.finance_records','INSERT') OR has_table_privilege('instituva_ai_reader','public.finance_records','UPDATE') OR has_table_privilege('instituva_ai_reader','public.finance_records','DELETE')"),'f');pass('approved release digest visible only after live scope, original reader remains read-only');

assert.equal(pilot.institution_timezone,'America/Puerto_Rico');
assert.equal(newMuseum.institution_timezone,'Asia/Tokyo');
const fp=newMuseum.scope_fingerprint;
sql("UPDATE public.attendance_settings SET timezone='Europe/Madrid' WHERE museum_id="+q(B));
let tzContext=ok(await rpc('instituva_ai_access',b.token));assert.equal(tzContext.institution_timezone,'Europe/Madrid');assert.notEqual(tzContext.scope_fingerprint,fp);
sql("UPDATE public.attendance_settings SET timezone='Invalid/Zone' WHERE museum_id="+q(B));
assert.equal(ok(await rpc('instituva_ai_access',b.token)).institution_timezone,null);
sql("UPDATE public.attendance_settings SET timezone='' WHERE museum_id="+q(B));
assert.equal(ok(await rpc('instituva_ai_access',b.token)).institution_timezone,null);
sql("UPDATE public.attendance_settings SET timezone='Asia/Tokyo' WHERE museum_id="+q(B));
pass('same canonical settings yield distinct institutional timezones; changes invalidate scope; invalid or missing zone not guessed');
const tech=await user('assigned-support');
sql("INSERT INTO public.profiles(id,museum_id,role,status) VALUES ("+q(tech.id)+",NULL,'instituva_support','active'); INSERT INTO instituva_support.assignments(museum_id,user_id) VALUES ("+q(B)+","+q(tech.id)+");");
forbidden(await rpc('instituva_ai_access',tech.token));const mt=await elevate(tech);
const access=ok(await rpc('instituva_ai_access',mt));assert.equal(access.museum_id,B);assert.equal(access.role,'instituva_support');assert.equal(access.knowledge_scope,'collective');assert.equal(access.institution_timezone,'Asia/Tokyo');
sql("UPDATE ai_rollout_private.institutions SET enabled=false WHERE museum_id="+q(B));forbidden(await rpc('instituva_ai_access',mt));
sql("UPDATE ai_rollout_private.institutions SET enabled=true WHERE museum_id="+q(B));
sql("UPDATE public.profiles SET status='inactive' WHERE id="+q(tech.id));forbidden(await rpc('instituva_ai_access',mt));
sql("UPDATE public.profiles SET status='active' WHERE id="+q(tech.id));
sql("INSERT INTO instituva_support.assignments(museum_id,user_id) VALUES ("+q(A)+","+q(tech.id)+");");forbidden(await rpc('instituva_ai_access',mt));
sql("UPDATE instituva_support.assignments SET revoked_at=now() WHERE user_id="+q(tech.id)+" AND museum_id="+q(A));
assert.equal(ok(await rpc('instituva_ai_access',mt)).museum_id,B);
sql("UPDATE instituva_support.assignments SET revoked_at=now() WHERE user_id="+q(tech.id)+" AND museum_id="+q(B));forbidden(await rpc('instituva_ai_access',mt));
pass('assigned support requires real AAL2, active profile, one institution, enabled AI and nonrevoked assignment');
sql("UPDATE ai_rollout_private.control SET state='paused';");forbidden(await readAI(a.token));forbidden(await readAI(b.token));forbidden(await rpc('instituva_collective_release',b.token));
assert.throws(()=>sql("UPDATE ai_rollout_private.control SET state='prepared'"),/ROLLOUT_CANNOT_REOPEN_LEGACY/);
assert.throws(()=>sql(down),/ROLLBACK_REFUSED_PRESERVE_AI_SECURITY/);pass('pause fails closed and irreversible activation cannot reopen legacy reader or erase rollout history');
console.log('PASS: '+checks+' focused AI release guard checks');
