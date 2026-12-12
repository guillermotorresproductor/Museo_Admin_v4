import {readFileSync,writeFileSync} from 'node:fs';
function commercialGuard(expected){
 const object=x=>!!x&&typeof x==="object"&&!Array.isArray(x);
 const known=new Set(expected.plans.map(p=>p.code));
 const states=new Set(["active","pending","past_due","canceled","legacy_access","unsubscribed"]);
 function match(version,plans,currency,perPlanCurrency){
  if(version!==expected.version||currency!==expected.currency||!Array.isArray(plans)||plans.length!==expected.plans.length||plans.some(p=>!object(p)||!known.has(p.code))||new Set(plans.map(p=>p.code)).size!==expected.plans.length)return false;
  return expected.plans.every(w=>{
   const p=plans.find(x=>x.code===w.code);
   return p&&p.monthly_amount_cents===w.monthly_amount_cents&&p.employee_limit===w.employee_limit&&(!perPlanCurrency||p.currency===expected.currency)&&
    Array.isArray(p.modules)&&p.modules.length===w.modules.length&&new Set(p.modules).size===w.modules.length&&w.modules.every(m=>p.modules.includes(m));
  });
 }
 function accountMatches(raw){return object(raw)&&match(raw.catalog_version,raw.catalog,expected.currency,true);}
 function normalizeAi(raw){
  if(!object(raw)||raw.read_only!==true)return null;
  const language=raw.language==="en"?"en":"es";
  if(!match(raw.catalog_version,raw.plans,raw.currency,false))return {read_only:true,language,catalog_version:null,currency:null,plans:[],commercial_disclosed:false,museum_plan_code:null,museum_status:null};
  const disclosed=raw.commercial_disclosed===true&&(raw.museum_plan_code===null||known.has(raw.museum_plan_code))&&states.has(raw.museum_status);
  return {read_only:true,language,language_explicit:raw.language_explicit===true,catalog_version:expected.version,currency:expected.currency,
   plans:expected.plans.map(p=>({...p,modules:[...p.modules]})),commercial_disclosed:disclosed,
   museum_plan_code:disclosed?raw.museum_plan_code:null,museum_status:disclosed?raw.museum_status:null};
 }
 return Object.freeze({accountMatches,normalizeAi});
}
const raw=readFileSync('js/subscription-catalog.js','utf8');
const source=JSON.parse(raw.slice(raw.indexOf(' = ')+3).trim().slice(0,-1));
if(source.version!=='2026-12-11.1'||source.currency!=='USD')throw Error('UNAPPROVED_EFFECTIVE_RELEASE');
const expected={version:source.version,currency:source.currency,plans:source.plans.map(p=>({code:p.code,monthly_amount_cents:p.monthlyCents,employee_limit:p.employeeLimit,modules:p.modules}))};
const core="// Generated from the effective legacy manifest. Candidate releases remain blocked. Do not edit.\n"+'const instituvaCommercialContext = ('+commercialGuard.toString()+')('+JSON.stringify(expected,null,2)+');\n';
for(const [path,content] of [['js/commercial-context-guard.js',core],['supabase/functions/_shared/commercial-context-guard.mjs',core+'export {instituvaCommercialContext};\n']]){if(process.argv.includes('--check')){if(readFileSync(path,'utf8')!==content)throw Error('COMMERCIAL_CONTEXT_DRIFT: '+path);}else writeFileSync(path,content);}
console.log('Effective commercial context guard matches '+source.version);
