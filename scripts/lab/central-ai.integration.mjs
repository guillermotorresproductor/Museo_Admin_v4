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

sql(read('scripts/lab/central-authorization-upstream.sql'));
sql(read('scripts/lab/central-binding-bridge.sql'));
sql(read('scripts/lab/ai-reader-fixture.sql'));
sql(read('scripts/lab/ai-reader-observed.sql'));
sql(read('scripts/lab/ai-geofence-observed.sql'));
sql(read('scripts/lab/ai-multiinstitution-gate.sql'));
const ceo=await user('central-ceo'),review=await user('central-review'),fin=await user('central-finance'),staffA=await user('museum-a'),staffB=await user('museum-b');
sql("INSERT INTO public.profiles(id,museum_id) VALUES "+[[staffA.id,A],[staffB.id,B]].map(x=>'('+x.map(q).join(',')+')').join(',')+"; INSERT INTO central_private.staff(user_id,active) VALUES "+[ceo,review,fin].map(u=>'('+q(u.id)+',true)').join(',')+"; INSERT INTO central_private.institution_grants VALUES "+[[ceo.id,A,'ceo'],[review.id,A,'ceo'],[fin.id,A,'finance']].map(x=>'('+x.map(q).join(',')+',true)').join(',')+"; INSERT INTO central_private.binding_grants VALUES "+[[ceo.id,A],[review.id,A],[fin.id,A]].map(x=>'('+x.map(q).join(',')+',true)').join(',')+"; UPDATE public.museum_subscriptions SET plan_code='profesional',status='active',enforcement=true,monthly_amount_cents=160000; UPDATE public.employees SET profile_id="+q(staffA.id)+",access_profile='director_ejecutivo' WHERE id=(SELECT id FROM public.employees WHERE museum_id="+q(A)+" ORDER BY id LIMIT 1); INSERT INTO public.employees(museum_id,status,profile_id,access_profile) VALUES ("+q(B)+",'activo',"+q(staffB.id)+",'director_ejecutivo'); INSERT INTO ai_rollout_private.institutions VALUES ("+q(A)+",'pilot',true),("+q(B)+",'contract',true); NOTIFY pgrst,'reload schema';");
for(let i=0;i<25;i++){const r=await rpc('instituva_ai_access',staffA.token);if(r.ok)break;if(i===24)throw Error('AI access/schema unavailable: '+r.status+' '+JSON.stringify(r.data));await new Promise(r=>setTimeout(r,500));}
const ct=await elevate(ceo),ft=await elevate(fin);
const ar=staffA.token,br=staffB.token;
const request=(table='finance_records',fields=['id','museum_id','concept'],filters=[])=>({p_request:{table,operation:'list',fields,filters,limit:10,offset:0}});
const readAI=(token,req=request())=>rpc('instituva_ai_read',token,req);
const makeApproval=(m,plan='profesional')=>{const id=randomUUID();sql("INSERT INTO catalog_lab.binding_approvals(id,museum_id,actor_id,approved_by,expected_updated_at,expected_plan,expected_version,target_version,target_plan,reason,valid_until,compatibility_verified,contract_verified,billing_verified,central_authority) SELECT "+q(id)+",s.museum_id,"+q(ceo.id)+","+q(review.id)+",s.updated_at,s.plan_code,b.version,"+q(c.version)+","+q(plan)+",'Synthetic CENTRAL approved contract',now()+interval '10 minutes',true,true,true,true FROM public.museum_subscriptions s LEFT JOIN catalog_lab.contract_release b USING(museum_id) WHERE s.museum_id="+q(m)+";");return id;};
const a=makeApproval(A),b=makeApproval(B),ka=randomUUID(),kb=randomUUID();
const commit=(token,m,ap,key)=>rpc('lab_central_commit',token,{p_institution:m,p_approval:ap,p_request:key});
forbidden(await commit(ceo.token,A,a,ka));forbidden(await commit(ft,A,a,ka));forbidden(await commit(ct,B,b,kb));forbidden(await commit(ar,A,a,ka));forbidden(await rpc('subscription_change_plan',ct,{p_plan_code:'profesional',p_custom_employee_limit:null,p_custom_monthly_cents:null,p_reason:'direct bypass'}));pass('CENTRAL requires AAL2, CEO, explicit institution grant and separate write authorization; metadata spoof fails');
denied(await commit(ct,A,a,ka));assert.equal(sql('SELECT count(*) FROM catalog_lab.binding_receipts'),'0');pass('CENTRAL cannot activate unapproved release');
assert.equal(ok(await rpc('instituva_ai_access',ar)).mode,'pilot');forbidden(await readAI(br));forbidden(await rpc('instituva_ai_access',ct));pass('AI preserves authorized pilot; unbound new museum and CENTRAL identity cannot read private data');
sql("UPDATE catalog_lab.capability_evidence SET verified=true; UPDATE catalog_lab.releases SET state='approved';");
const duplicate=(await Promise.all([commit(ct,A,a,ka),commit(ct,A,a,ka)])).map(ok);assert.deepEqual(duplicate.map(x=>x.replayed).sort(),[false,true]);assert.equal(sql("SELECT count(*) FROM public.profiles WHERE id="+q(ceo.id)),'0');
assert.equal(sql("SELECT count(*) FROM public.subscription_events WHERE central_actor_id="+q(ceo.id)+" AND actor_id IS NULL"),'1');assert.equal(sql("SELECT count(*) FROM public.audit_logs WHERE central_actor_id="+q(ceo.id)+" AND user_id IS NULL"),'2');assert.equal(sql('SELECT count(*) FROM catalog_lab.binding_receipts'),'1');pass('CENTRAL concurrent approval applies original core exactly once; true central actor in audit, no museum impersonation');
forbidden(await commit(ct,B,b,kb));sql("INSERT INTO central_private.institution_grants VALUES ("+q(ceo.id)+","+q(B)+",'ceo',true),("+q(review.id)+","+q(B)+",'ceo',true); INSERT INTO central_private.binding_grants VALUES ("+q(ceo.id)+","+q(B)+",true),("+q(review.id)+","+q(B)+",true);");ok(await commit(ct,B,b,kb));assert.equal(sql('SELECT count(*) FROM catalog_lab.binding_receipts'),'2');pass('second institution independently authorized and version-bound');
const aa=ok(await readAI(ar)),bb=ok(await readAI(br));assert.equal(aa.rows.length,1);assert.equal(bb.rows.length,1);assert.equal(aa.rows[0].museum_id,A);assert.equal(bb.rows[0].museum_id,B);assert.equal(aa.rows[0].concept,'Synthetic A finance');assert.equal(bb.rows[0].concept,'Synthetic B finance');denied(await readAI(ar,request('finance_records',['id'],[{column:'museum_id',operator:'eq',value:B}])));denied(await readAI(br,request('profiles',['id'])));pass('actual SQL reader returns only own museum; crafted tenant filter and unlisted resource rejected');
const fingerprint=ok(await rpc('instituva_ai_access',ar)).scope_fingerprint;assert.match(fingerprint,/^[0-9a-f]{64}$/);
sql("INSERT INTO public.calendar_events(museum_id,calendar_type) VALUES ("+q(A)+",'general'),("+q(A)+",'ujieres'); INSERT INTO public.attendance_attempts(museum_id,employee_id,occurred_at,requested_event,result,presence_evidence) SELECT museum_id,id,'2026-12-01T12:00:00Z','entrada','accepted','{\"geofence_decision\":\"direct_geofence\"}'::jsonb FROM public.employees WHERE profile_id="+q(staffA.id));
forbidden(await readAI(ar,request('calendar_events',['id','calendar_type'])));
assert.equal(ok(await readAI(ar,request('calendar_events',['id','calendar_type'],[{column:'calendar_type',operator:'eq',value:'general'}]))).rows.length,1);
forbidden(await readAI(ar,request('app_records',['id','module'])));
const emp=sql("SELECT id FROM public.employees WHERE profile_id="+q(staffA.id));
const geoBody={p_employee_id:emp,p_from:'2026-12-01T00:00:00Z',p_until:'2026-12-02T00:00:00Z'};
const geo=ok(await rpc('instituva_ai_geofence',ar,geoBody));assert.equal(geo.events.length,1);assert.equal(geo.events[0].geofence_status,'dentro');assert.equal(geo.events[0].latitude,undefined);
forbidden(await rpc('instituva_ai_geofence',br,geoBody));pass('mixed resource requires exact partition; original geofence returns only own verdict and no coordinates');
assert.equal(sql("SELECT pg_get_userbyid(proowner) FROM pg_proc WHERE oid='public.instituva_ai_read(jsonb)'::regprocedure"),'instituva_ai_reader');assert.equal(sql("SELECT has_table_privilege('instituva_ai_reader','public.finance_records','INSERT') OR has_table_privilege('instituva_ai_reader','public.finance_records','UPDATE') OR has_table_privilege('instituva_ai_reader','public.finance_records','DELETE')"),'f');pass('AI reader remains dedicated NOLOGIN read-only role');
sql("UPDATE catalog_lab.capability_evidence SET verified=false WHERE module_code='finance';");forbidden(await readAI(ar));assert.equal(ok(await readAI(ar,request('collection_items',['id','museum_id','title']))).rows[0].museum_id,A);assert.notEqual(ok(await rpc('instituva_ai_access',ar)).scope_fingerprint,fingerprint);
sql("UPDATE catalog_lab.capability_evidence SET verified=false WHERE module_code='digital_clock';");forbidden(await rpc('instituva_ai_geofence',ar,geoBody));
pass('contract revocation blocks finance and direct geofence, changes memory scope, leaves permitted collections available');
sql("UPDATE ai_rollout_private.institutions SET enabled=false WHERE museum_id="+q(B));forbidden(await readAI(br));forbidden(await rpc('instituva_ai_access',br));pass('rollout revocation blocks direct RPC as well as Edge preflight');
sql("UPDATE public.employees SET status='inactivo' WHERE profile_id="+q(staffA.id));forbidden(await rpc('instituva_ai_access',ar));sql("UPDATE public.employees SET status='activo' WHERE profile_id="+q(staffA.id));sql("DELETE FROM auth.sessions WHERE id="+q(claims(ar).session_id));forbidden(await rpc('instituva_ai_access',ar));forbidden(await readAI(ar));pass('inactive staff and revoked Auth session blocked');
sql("UPDATE central_private.binding_grants SET active=false WHERE user_id="+q(ceo.id)+" AND institution_id="+q(A));forbidden(await commit(ct,A,a,ka));assert.equal(sql('SELECT count(*) FROM catalog_lab.transition_permits'),'0');pass('CENTRAL revocation blocks replay, no dangling permit');
console.log('PASS: '+checks+' focused CENTRAL/AI real Auth checks');
