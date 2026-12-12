import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {instituvaCommercialContext as guard} from '../supabase/functions/_shared/commercial-context-guard.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const source=read('js/subscription-catalog.js');
const c=JSON.parse(source.slice(source.indexOf(' = ')+3).trim().slice(0,-1));
const account=()=>({catalog_version:c.version,catalog:c.plans.map(p=>({code:p.code,monthly_amount_cents:p.monthlyCents,employee_limit:p.employeeLimit,modules:[...p.modules],currency:'USD'}))});
const ai=()=>({read_only:true,language:'en',language_explicit:true,catalog_version:c.version,currency:'USD',plans:account().catalog.map(({currency,...p})=>p),commercial_disclosed:true,museum_plan_code:'esencial',museum_status:'active'});
test('Account and AI consume identical effective catalogue and terms',()=>{const a=account(),b=guard.normalizeAi(ai());assert(guard.accountMatches(a));assert.equal(b.catalog_version,a.catalog_version);assert.deepEqual(b.plans,a.catalog.map(({currency,...p})=>p));});
test('unapproved candidate or absent version cannot become operational',()=>{for(const v of [undefined,null,'2026-12-12.candidate.1','unknown']){assert(!guard.accountMatches({...account(),catalog_version:v}));const r=guard.normalizeAi({...ai(),catalog_version:v});assert.equal(r.catalog_version,null);assert.equal(r.language,'en');assert.deepEqual(r.plans,[]);assert.equal(r.museum_plan_code,null);}});
test('missing or duplicate plans, modules, price or capacity changes reject whole release',()=>{const bad=[a=>a.slice(1),a=>[a[0],a[0],a[2]],a=>a.map((p,i)=>i? p:{...p,modules:undefined}),a=>a.map((p,i)=>i?p:{...p,modules:[...p.modules.slice(1),p.modules[1]]}),a=>a.map((p,i)=>i?p:{...p,monthly_amount_cents:80000}),a=>a.map((p,i)=>i?p:{...p,employee_limit:11})];for(const mutate of bad){assert(!guard.accountMatches({...account(),catalog:mutate(account().catalog)}));assert.equal(guard.normalizeAi({...ai(),plans:mutate(ai().plans)}).catalog_version,null);}});
test('AI strips private and unknown fields and requires explicit commercial disclosure',()=>{const r=guard.normalizeAi({...ai(),commercial_disclosed:false,invoices:[{secret:'no'}],stripe_customer_id:'no',museum_id:'other'});assert.equal(r.museum_plan_code,null);assert.equal(r.museum_status,null);assert(!Object.hasOwn(r,'invoices'));assert(!Object.hasOwn(r,'stripe_customer_id'));assert(!Object.hasOwn(r,'museum_id'));assert.equal(guard.normalizeAi({...ai(),museum_plan_code:'bad'}).commercial_disclosed,false);assert.equal(guard.normalizeAi({...ai(),read_only:false}),null);});
test('currency is checked from the authoritative response; no new charges or access grants',()=>{assert(!guard.accountMatches({...account(),catalog:account().catalog.map(p=>({...p,currency:'EUR'}))}));assert.equal(guard.normalizeAi({...ai(),currency:'EUR'}).catalog_version,null);assert.equal(guard.normalizeAi(ai()).read_only,true);});
test('both AI entrypoints use the same generated commercial guard',()=>{for(const p of ['supabase/functions/instituva-ai-v2/index.ts','supabase/functions/instituva-ai-assistant/index.ts']){const s=read(p);assert.match(s,/commercial-context-guard\.mjs/);assert.match(s,/instituvaCommercialContext\.normalizeAi\(/);}assert.match(read('suscripciones.html'),/commercial-context-guard\.js/);});

test('exact candidate is accepted only for server-attested binding; no private AI fields',()=>{
 const m=JSON.parse(read('docs/architecture/commercial-catalog-candidate.json'));
 const catalog=m.plans.map(p=>({code:p.code,monthly_amount_cents:p.monthlyCents,employee_limit:p.employeeLimit,modules:p.moduleCodes,currency:'USD'}));
 const raw={catalog_version:m.version,catalog};
 assert(!guard.accountMatches(raw));assert(guard.accountMatches({...raw,catalog_binding_verified:true}));
 assert(!guard.accountMatches({...raw,catalog_binding_verified:true,catalog:catalog.map(p=>p.code==='esencial'?{...p,modules:['dashboard']}:p)}));
 const projected={...ai(),catalog_version:m.version,catalog_binding_verified:true,plans:catalog.map(({currency,...p})=>p),commercial_disclosed:false,private:'not forwarded'};
 const normalized=guard.normalizeAi(projected);assert.equal(normalized.catalog_version,m.version);assert.deepEqual(normalized.plans,projected.plans);assert.equal(normalized.museum_plan_code,null);assert(!Object.hasOwn(normalized,'private'));
 assert.equal(guard.normalizeAi({...projected,catalog_binding_verified:false}).catalog_version,null);
 assert.equal(guard.moduleLabel(m.version,'digital_clock','es'),'Ponche Digital');
});
