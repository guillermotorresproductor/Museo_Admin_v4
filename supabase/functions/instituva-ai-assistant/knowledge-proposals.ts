// Proposals stay out of the approved catalog until a person authorizes them.
// There is no store: enabling a flag cannot write rules, permissions, or procedures.

export type KnowledgeProposal={
  statement:string;
  source:string;
  observed_on:string;
  scope:"instituva"|"museum";
  approval_status:"proposed";
  limits:string;
  stored:false;
  store_status:"disabled_pending_approval";
};

const privateMarker=/\b(?:employee_id|museum_id|salario|tarifa|sueldo|jwt|bearer|@|\$\d|\d{3,})\b/i;
const uuid=/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

export function proposeKnowledge(input:{
  statement:unknown;source:unknown;observedOn:unknown;scope:unknown;limits:unknown;
}):KnowledgeProposal|null{
  if(typeof input.statement!=="string" || typeof input.source!=="string" ||
     typeof input.limits!=="string" || typeof input.observedOn!=="string")
    return null;
  if(input.scope!=="instituva" && input.scope!=="museum")return null;
  const statement=input.statement.replace(/\s+/g," ").trim();
  const source=input.source.replace(/\s+/g," ").trim();
  const limits=input.limits.replace(/\s+/g," ").trim();
  if(statement.length<20 || statement.length>400 || source.length<3 || source.length>180 ||
     limits.length<8 || limits.length>240)return null;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(input.observedOn))return null;
  if(privateMarker.test(statement) || uuid.test(statement) || uuid.test(source) ||
     privateMarker.test(source))
    return null;
  return {
    statement,source,observed_on:input.observedOn,scope:input.scope,
    approval_status:"proposed",limits,stored:false,
    store_status:"disabled_pending_approval"
  };
}

// Museum experience never enters the shared INSTITUVA catalog.
export function separateCatalogs(proposals:readonly KnowledgeProposal[]){
  return {
    instituva:proposals.filter(item=>item.scope==="instituva" && item.stored===false),
    museum:proposals.filter(item=>item.scope==="museum" && item.stored===false)
  };
}
