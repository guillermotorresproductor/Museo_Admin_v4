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
async function permitted(client,spec){
  const p=await client.rpc("has_permission",{requested_permission:spec.permission});
  if(p.error||p.data!==true)return false;
  if(!spec.module)return true;
  const m=await client.rpc("module_profile_allows",{module_code:spec.module});
  return !m.error&&m.data===true;
}
export async function readRecords(arg,actor,client,reader=client){
  const queries=parseQueries(arg,actor);
  const results=[];
  for(const q of queries){
    if(!await permitted(client,q.spec))throw Error("FORBIDDEN");
    if(q.operation==="count"){
      const r=await build(reader,q,actor.museumId,"id",true);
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
