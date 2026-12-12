import {readFileSync,writeFileSync} from 'node:fs';
function commercialGuard(releases){
 const object=x=>!!x&&typeof x==="object"&&!Array.isArray(x);
 const states=new Set(["active","pending","past_due","canceled","legacy_access","unsubscribed"]);
 function resolve(raw){if(!object(raw))return null;const e=releases.find(r=>r.version===raw.catalog_version);return e&&(!e.bindingRequired||raw.catalog_binding_verified===true)?e:null;}
 function match(expected,plans,currency,perPlanCurrency){
  if(!expected||currency!==expected.currency||!Array.isArray(plans)||plans.length!==expected.plans.length||plans.some(p=>!object(p))||new Set(plans.map(p=>p.code)).size!==expected.plans.length)return false;
  return expected.plans.every(w=>{const p=plans.find(x=>x.code===w.code);return p&&p.monthly_amount_cents===w.monthly_amount_cents&&p.employee_limit===w.employee_limit&&(!perPlanCurrency||p.currency===expected.currency)&&Array.isArray(p.modules)&&p.modules.length===w.modules.length&&new Set(p.modules).size===w.modules.length&&w.modules.every(m=>p.modules.includes(m));});
 }
 function accountMatches(raw){const e=resolve(raw);return !!e&&match(e,raw.catalog,e.currency,true);}
 function normalizeAi(raw){
  if(!object(raw)||raw.read_only!==true)return null;
  const language=raw.language==="en"?"en":"es",e=resolve(raw);
  if(!match(e,raw.plans,raw.currency,false))return {read_only:true,language,catalog_version:null,currency:null,plans:[],commercial_disclosed:false,museum_plan_code:null,museum_status:null};
  const disclosed=raw.commercial_disclosed===true&&(raw.museum_plan_code===null||e.plans.some(p=>p.code===raw.museum_plan_code))&&states.has(raw.museum_status);
  return {read_only:true,language,language_explicit:raw.language_explicit===true,catalog_version:e.version,currency:e.currency,plans:e.plans.map(p=>({...p,modules:[...p.modules]})),commercial_disclosed:disclosed,museum_plan_code:disclosed?raw.museum_plan_code:null,museum_status:disclosed?raw.museum_status:null};
 }
 function moduleLabel(version,code,language){const e=releases.find(r=>r.version===version);return e?.labels[code]?.[language==="en"?"en":"es"]??code;}
 return Object.freeze({accountMatches,normalizeAi,moduleLabel});
}
const raw=readFileSync('js/subscription-catalog.js','utf8');
const legacy=JSON.parse(raw.slice(raw.indexOf(' = ')+3).trim().slice(0,-1));
const candidate=JSON.parse(readFileSync('docs/architecture/commercial-catalog-candidate.json','utf8'));
if(legacy.version!=='2026-12-11.1'||candidate.version!=='2026-12-12.candidate.1'||legacy.currency!=='USD'||candidate.currency!=='USD')throw Error('UNKNOWN_MANIFEST');
const expected=[{version:legacy.version,currency:legacy.currency,bindingRequired:false,plans:legacy.plans.map(p=>({code:p.code,monthly_amount_cents:p.monthlyCents,employee_limit:p.employeeLimit,modules:p.modules})),labels:legacy.modules},{version:candidate.version,currency:candidate.currency,bindingRequired:true,plans:candidate.plans.map(p=>({code:p.code,monthly_amount_cents:p.monthlyCents,employee_limit:p.employeeLimit,modules:p.moduleCodes})),labels:Object.fromEntries(candidate.offerings.map(o=>[o.code,{es:o.es,en:o.en}]))}];
const core="// Generated from historical and candidate manifests. New release requires server binding attestation. Do not edit.\n"+'const instituvaCommercialContext = ('+commercialGuard.toString()+')('+JSON.stringify(expected,null,2)+');\n';
for(const [path,content] of [['js/commercial-context-guard.js',core],['supabase/functions/_shared/commercial-context-guard.mjs',core+'export {instituvaCommercialContext};\n']]){if(process.argv.includes('--check')){if(readFileSync(path,'utf8')!==content)throw Error('COMMERCIAL_CONTEXT_DRIFT: '+path);}else writeFileSync(path,content);}
console.log('Historical and bound commercial manifests verified');
