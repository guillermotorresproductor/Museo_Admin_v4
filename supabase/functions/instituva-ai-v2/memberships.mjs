// Fixed aggregate operation. No table, record, name, ID, tenant or payment parameter.
const ROLES=new Set(["administrador_general","director_ejecutivo","gerente_administrativo","gerente_museografica"]);
const KEYS=["active","expired","pendingReview","pendingApproval","decisionReview","inactive","requiresReview","expiring"];
const CODES=new Set(["pequenos-melomanos","comunidad-especial","individual","familiar","amigo-musica","colaborador-cultural","socio-ejecutivo","socio-fundador","fundador-distinguido","fundador-patron","patrocinador","corporativo","benefactor","mecenas-musical","cortesia-anual"]);
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const count=x=>Number.isSafeInteger(x)&&x>=0;
export const MEMBERSHIP_TOOL={type:"function",name:"consultar_resumen_membresias",strict:true,description:"Consulta únicamente estadísticas de expedientes de membresías de la institución autenticada, vigentes, vencidos, pendientes y próximos a vencer. Sin nombres, recibos, datos personales ni ingresos. Indica el alcance y fecha de corte.",parameters:{type:"object",additionalProperties:false,properties:{days:{type:"integer",minimum:1,maximum:90}},required:["days"]}};
export function projectMembershipSummary(raw,days){
 if(!object(raw)||raw.scope!=="governed_membership_applications"||raw.readOnly!==true||raw.financialTotalsIncluded!==false||raw.days!==days||typeof raw.asOf!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(raw.asOf)||!Number.isFinite(Date.parse(raw.asOf))||!count(raw.total)||!object(raw.counts)||!Array.isArray(raw.byPlan)||raw.byPlan.length>CODES.size)throw Error("QUERY_FAILED");
 const counts=Object.fromEntries(KEYS.map(k=>{if(!count(raw.counts[k]))throw Error("QUERY_FAILED");return [k,raw.counts[k]];}));
 if(KEYS.filter(k=>k!=="expiring").reduce((n,k)=>n+counts[k],0)!==raw.total||counts.expiring>counts.active)throw Error("QUERY_FAILED");
 const seen=new Set();
 const byPlan=raw.byPlan.map(p=>{
  if(!object(p)||!CODES.has(p.planCode)||seen.has(p.planCode)||!count(p.total)||!count(p.active)||!count(p.expired)||p.active+p.expired>p.total)throw Error("QUERY_FAILED");
  seen.add(p.planCode);return {planCode:p.planCode,total:p.total,active:p.active,expired:p.expired};
 });
 for(const [field,expected] of [["total",raw.total],["active",counts.active],["expired",counts.expired]])if(byPlan.reduce((n,p)=>n+p[field],0)!==expected)throw Error("QUERY_FAILED");
 return {status:"ok",source:"instituva:membership_summary",scope:raw.scope,asOf:raw.asOf,days,total:raw.total,counts,byPlan,financialTotalsIncluded:false,readOnly:true};
}
export async function readMembershipSummary(arg,actor,client,enabled=false){
 if(!enabled||!ROLES.has(actor?.role))throw Error("FORBIDDEN");
 if(!object(arg)||Object.keys(arg).length!==1||!Number.isInteger(arg.days)||arg.days<1||arg.days>90)throw Error("INVALID_QUERY");
 // This caller is the existing authenticated client. No service credential in AI.
 const {data,error}=await client.functions.invoke("institutional-data-bridge",{body:{kind:"membership_ai_summary",payload:{days:arg.days}}});
 if(error)throw Error("FORBIDDEN");
 return projectMembershipSummary(data,arg.days);
}
