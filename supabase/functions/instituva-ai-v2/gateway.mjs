import {CATALOG,assertCatalogAccess,ROLE_SENSITIVE} from "./catalog.mjs";
const FIELD=/^[a-z_][a-z_0-9]{0,63}$/;
const OPS=new Set(["eq","gte","gt","lte","lt","ilike"]);
const MAX_QUERY_ROWS=100;
const MAX_AGGREGATE_ROWS=3000;
const allowedObject=x=>x&&typeof x==="object"&&!Array.isArray(x);
export function parseQueries(arg,actor){
  if(!allowedObject(arg)||!Array.isArray(arg.queries)||arg.queries.length<1||arg.queries.length>3)throw Error("INVALID_QUERY");
  return arg.queries.map(raw=>{
    if(!allowedObject(raw)||typeof raw.table!=="string")throw Error("INVALID_QUERY");
    const spec=assertCatalogAccess(raw.table,actor);
    const op=raw.operation;
    if(!["list","count","sum","count_distinct"].includes(op))throw Error("INVALID_QUERY");
    const fields=raw.fields;
    if(!Array.isArray(fields)||fields.length<1||fields.length>8||
       fields.some(f=>typeof f!=="string"||!spec.columns.includes(f)))throw Error("INVALID_QUERY");
    const metric=raw.metric||"";
    if(metric && (!spec.columns.includes(metric)||!FIELD.test(metric)))throw Error("INVALID_QUERY");
    if((op==="sum"&&!["amount","total","quantity","hourly_rate","salary_amount"].includes(metric))||
       (op==="count_distinct"&&!metric))throw Error("INVALID_QUERY");
    const filters=raw.filters||[];
    if(!Array.isArray(filters)||filters.length>6)throw Error("INVALID_QUERY");
    for(const f of filters){
      if(!allowedObject(f)||typeof f.column!=="string"||!spec.columns.includes(f.column)||
         !OPS.has(f.operator)||typeof f.value!=="string"||f.value.length>120||
         !f.value.trim())throw Error("INVALID_QUERY");
      if(f.column==="museum_id")throw Error("INVALID_QUERY");
    }
    const limit=raw.limit??40;
    if(!Number.isSafeInteger(limit)||limit<1||limit>MAX_QUERY_ROWS)throw Error("INVALID_QUERY");
    return {table:raw.table,operation:op,fields,metric,filters,limit,spec};
  });
}
const build=(client,query,museumId,columns,head=false)=>{
  // Scoped with the authenticated tenant, never with user/model supplied tenant IDs.
  let request=client.from(query.table).select(columns,{count:head?"exact":undefined,head})
    .eq("museum_id",museumId);
  for(const f of query.filters)request=request[f.operator](f.column,f.value);
  return request;
};
export async function readRecords(arg,actor,client,reader=client){
  const queries=parseQueries(arg,actor);
  const results=[];
  for(const q of queries){
    if(q.operation==="count"){
      const r=await build(reader,q,actor.museumId,"id",true);
      if(r.error?.code==="42501")throw Error("FORBIDDEN");
      if(r.error||!Number.isInteger(r.count))throw Error("QUERY_FAILED");
      results.push({table:q.table,operation:q.operation,count:r.count,source:"supabase:"+q.table});
      continue;
    }
    const columns=[...new Set([...q.fields,...(q.metric?[q.metric]:[]),"museum_id"])];
    const cap=q.operation==="list"?q.limit:MAX_AGGREGATE_ROWS;
    const rows=[];
    let complete=false;
    for(let start=0;start<cap;start+=100){
      const end=Math.min(cap-1,start+99);
      const response=await build(reader,q,actor.museumId,columns.join(",")).order("id",{ascending:true}).range(start,end);
      if(response.error?.code==="42501")throw Error("FORBIDDEN");
      if(response.error||!Array.isArray(response.data))throw Error("QUERY_FAILED");
      if(response.data.some(x=>x.museum_id!==actor.museumId))throw Error("FORBIDDEN");
      rows.push(...response.data);
      if(response.data.length<end-start+1){complete=true;break;}
    }
    if(q.operation!=="list"&&!complete)throw Error("INCOMPLETE_AGGREGATE");
    if(q.operation==="list"){
      results.push({table:q.table,operation:"list",rows:rows.map(r=>Object.fromEntries(
        q.fields.map(k=>[k,r[k]]))),truncated:!complete,source:"supabase:"+q.table});
    } else if(q.operation==="count_distinct"){
      results.push({table:q.table,operation:q.operation,metric:q.metric,
        count:new Set(rows.map(r=>r[q.metric]).filter(x=>x!==null&&x!==undefined)).size,
        source:"supabase:"+q.table});
    } else {
      if(rows.some(r=>r[q.metric]!==null&&r[q.metric]!==undefined&&
        (typeof r[q.metric]!=="number"||!Number.isFinite(r[q.metric]))))throw Error("NON_NUMERIC_AGGREGATE");
      const value=rows.reduce((n,r)=>n+(r[q.metric]??0),0);
      results.push({table:q.table,operation:q.operation,metric:q.metric,
        sum:value,source:"supabase:"+q.table});
    }
  }
  return {status:"ok",results};
}

const KB_OWNER="guillermotorresproductor";
const KB_REPO="Museo_Admin_v4";
// Production consumes reviewed content on main; staging keeps its isolated branch.
const KB_REF=globalThis.Deno?.env?.get("SUPABASE_URL")==="https://kfokfjngozgcwjpzxcsu.supabase.co"
  ?"main":"feat/instituva-ai-agent-v2-readonly-20261203";
const KB_DOCS=["VOLUMEN_1_FUNDAMENTOS_Y_PERSONAL.md","VOLUMEN_2_OPERACION_FINANZAS_Y_PATRIMONIO.md","VOLUMEN_3_GOBERNANZA_Y_LECCIONES.md"];
// Operator procedure verified against the Cheques interface. Bundled with the
// function so the model can retrieve it even when GitHub is unavailable.
const CHECKS_PROCEDURE = {
  title: "Cheques: abrir, crear, emitir, imprimir, reimprimir y sacar un listado",
  content: [
    "Ubicación: Finanzas → Cheques.",
    "Si el cheque ya existe, localízalo en el listado y pulsa Imprimir en su fila. También puedes pulsar Ver y usar Imprimir desde el detalle.",
    "La aplicación abre una vista previa en una ventana aparte. La vista previa abre el diálogo de impresión del navegador. Selecciona la impresora y confirma. Si no se abre, revisa si el navegador bloqueó la ventana emergente.",
    "Para sacar otra copia de un cheque existente, vuelve a abrir su vista de impresión. Imprimir por sí solo no emite, anula, registra un pago ni cambia el estado.",
    "Si aún no existe y tu acceso al módulo lo permite, pulsa Nuevo cheque y elige Nómina o Gasto. Para Gasto, elige gasto directo o pago de factura. Completa el formulario y utiliza Guardar borrador o Emitir según corresponda. Emitir es una acción distinta de imprimir.",
    "Para un listado, usa Imprimir listado de cheques emitidos, aplica los filtros de fecha, tipo o número que necesites y pulsa Imprimir listado. El listado excluye borradores y anulados."
  ].join("\n"),
  source: "github:Museo_Admin_v4:js/finance-checks.js"
};
export const KNOWLEDGE_TOC=Object.freeze([
"0: cómo interpretar, fuentes y evidencia",
"1: visión, identidad del producto, entornos",
"2: gobernanza y seguridad de INSTITUVA AI",
"3: jerarquía, perfiles, permisos, empleados y ejecutivos",
"4: recursos humanos y Mi Espacio",
"5: horarios y programación",
"6: asistencia, ponches y correcciones",
"7: finanzas y contabilidad",
"8: nómina, compensación y aprobaciones",
"9: colecciones y préstamos",
"10: inventario administrativo",
"11: calendarios, mantenimiento y ujieres",
"12: rentas, membresías y Municipio",
"13: Dirección Ejecutiva",
"14: documentos, notificaciones y reportes",
"15: auditoría e incidencias aprendidas",
"16: orden de investigación del chatbot",
"17: incertidumbre, confidencialidad",
"18: estado de los componentes",
"19: errores y decisiones que no deben repetirse",
"20: índice de referencias verificables",
"21: actualización supervisada del conocimiento",
"22: "+CHECKS_PROCEDURE.title
]);
export async function readKnowledge(input,actor,fetcher=fetch){
  if(!allowedObject(input)||!Number.isSafeInteger(input.section)||
     input.section<0||input.section>=KNOWLEDGE_TOC.length)throw Error("INVALID_QUERY");
  const n=input.section;
  if(n===22)return {status:"ok",section:n,...CHECKS_PROCEDURE,complete:true,
    reviewed_state:"operator_procedure"};

  const volume=n<=5?KB_DOCS[0]:n<=11?KB_DOCS[1]:KB_DOCS[2];
  const url="https://api.github.com/repos/"+KB_OWNER+"/"+KB_REPO+
    "/contents/docs/instituva-ai/knowledge/"+encodeURIComponent(volume)+
    "?ref="+encodeURIComponent(KB_REF);
  const resp=await fetcher(url,{headers:{Accept:"application/vnd.github+json"},
    signal:AbortSignal.timeout(12000)});
  if(!resp.ok)throw Error("KNOWLEDGE_UNAVAILABLE");
  const obj=await resp.json();
  if(obj?.type!=="file"||obj?.size>35000||obj?.encoding!=="base64"||
     typeof obj?.content!=="string")throw Error("KNOWLEDGE_UNAVAILABLE");
  const raw=atob(obj.content.replace(/\s/g,""));
  const content=new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(raw,x=>x.charCodeAt(0)));
  const pattern=new RegExp("^# "+n+"\\. ", "m");
  const found=pattern.exec(content);
  if(!found)throw Error("KNOWLEDGE_UNAVAILABLE");
  const remaining=content.slice(found.index);
  const next=/^# [0-9]{1,2}\. /m.exec(remaining.slice(found[0].length));
  const excerpt=next?remaining.slice(0,found[0].length+next.index):remaining;
  return {status:"ok",section:n,title:KNOWLEDGE_TOC[n],content:excerpt.slice(0,12000),
    complete:excerpt.length<=12000,source:"github:"+KB_REPO+":knowledge:"+n,
    version:"v1.0",reviewed_state:"historical_and_architectural_not_live_data"};
}

// A fixed upstream host and approved paths prevent unrestricted web access / SSRF.
const OWNER="guillermotorresproductor";
const REPO="Museo_Admin_v4";
const SEGMENT=/^[A-Za-z0-9._-]{1,100}$/;
function approvedPath(path,role,action){
  if(typeof path!=="string"||path.length>240||path.includes("..")||path.includes("\\")||
     path.startsWith("/")||path.includes("?")||path.includes("#"))throw Error("FORBIDDEN");
  const pieces=path.split("/");
  if(pieces.some(p=>!SEGMENT.test(p)))throw Error("FORBIDDEN");
  const docs=path==="docs"||path.startsWith("docs/");
  const code=path==="supabase/functions/instituva-ai-assistant"||
    path.startsWith("supabase/functions/instituva-ai-assistant/");
  const top=["README.md","CODEX_RULES.md","MUSEO_ADMIN_V4_MASTER_SPEC.md"].includes(path);
  const curated=path==="docs/instituva-ai/knowledge"||path.startsWith("docs/instituva-ai/knowledge/");
  if(!(ROLE_SENSITIVE.has(role)?(docs||top||code):curated))throw Error("FORBIDDEN");
  if(action==="read"&&!path.endsWith(".md")&&!code&&path!=="CODEX_RULES.md")throw Error("FORBIDDEN");
  if(action==="read"&&code&&!/\.(?:ts|md)$/.test(path))throw Error("FORBIDDEN");
  return pieces.map(encodeURIComponent).join("/");
}
export async function readRepository(arg,actor,fetcher=fetch){
  if(!allowedObject(arg)||!["list","read"].includes(arg.operation))throw Error("INVALID_QUERY");
  const encoded=approvedPath(arg.path,actor.role,arg.operation);
  const url="https://api.github.com/repos/"+OWNER+"/"+REPO+"/contents/"+encoded+"?ref=main";
  const res=await fetcher(url,{headers:{Accept:"application/vnd.github+json"},signal:AbortSignal.timeout(9000)});
  if(!res.ok)throw Error("REPOSITORY_UNAVAILABLE");
  const payload=await res.json();
  if(arg.operation==="list"){
    if(!Array.isArray(payload))throw Error("INVALID_QUERY");
    return {status:"ok",paths:payload.filter(p=>p.type==="dir"||p.type==="file")
      .map(p=>({path:p.path,type:p.type})).filter(p=>
        p.type==="dir"||p.path.endsWith(".md")||
        (ROLE_SENSITIVE.has(actor.role)&&p.path.endsWith(".ts"))).slice(0,100),
      source:"github:"+REPO+":main"};
  }
  if(!payload||payload.type!=="file"||payload.size>32000||payload.encoding!=="base64"||
     typeof payload.content!=="string")throw Error("REPOSITORY_UNAVAILABLE");
  const text=atob(payload.content.replace(/\s/g,""));
  const bytes=Uint8Array.from(text,c=>c.charCodeAt(0));
  const content=new TextDecoder("utf-8",{fatal:true}).decode(bytes);
  return {status:"ok",path:arg.path,content:content.slice(0,18000),
    truncated:content.length>18000,commit_ref:"main",source:"github:"+REPO+":"+arg.path,
    note:"El código del repositorio debe cotejarse con el despliegue activo."};
}
