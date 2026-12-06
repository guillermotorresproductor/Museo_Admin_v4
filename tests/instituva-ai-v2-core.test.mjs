import test from "node:test";
import assert from "node:assert/strict";
import {verifyActor,assertCatalogAccess} from "../supabase/functions/instituva-ai-v2/catalog.mjs";
import {parseQueries,readRecords,readRepository} from "../supabase/functions/instituva-ai-v2/gateway.mjs";
import {readMemory,sealMemory} from "../supabase/functions/instituva-ai-v2/memory.mjs";
import {createRpcReader} from "../supabase/functions/instituva-ai-v2/reader.mjs";
import {answerQuestion} from "../supabase/functions/instituva-ai-v2/agent.mjs";

const museo="11111111-1111-4111-8111-111111111111";
const user="22222222-2222-4222-8222-222222222222";
const admin={userId:user,museumId:museo,role:"director_ejecutivo"};
const manager={...admin,role:"gerente_administrativo"};
const query=(table,operation="list",fields=["id"],filters=[],metric="",limit=40)=>({
 queries:[{table,operation,fields,filters,metric,limit}]
});
const fakeClient=(rowsByTable={},grants=true)=>{
 const log={reads:[],rpc:[],writes:[]};
 const client={
  rpc:async(name,args)=>{log.rpc.push([name,args]);return {data:grants,error:null};},
  from:table=>{
   let fieldNames=[],filters=[],head=false,requestedCount=false;
   const builder={
    select:(cols,options={})=>{fieldNames=cols.split(",");head=!!options.head;requestedCount=options.count==="exact";return builder;},
    eq:(col,val)=>{filters.push([col,"eq",val]);return builder;},
    gte:(col,val)=>{filters.push([col,"gte",val]);return builder;},
    gt:(col,val)=>{filters.push([col,"gt",val]);return builder;},
    lte:(col,val)=>{filters.push([col,"lte",val]);return builder;},
    lt:(col,val)=>{filters.push([col,"lt",val]);return builder;},
    ilike:(col,val)=>{filters.push([col,"ilike",val]);return builder;},
    order:()=>builder,
    range:async(start,end)=>{
     log.reads.push({table,fields:fieldNames,filters,start,end});
     const rows=(rowsByTable[table]||[]).filter(row=>filters.every(([key,op,value])=>
      op==="eq"?String(row[key])===value:op==="gte"?String(row[key])>=value:
      op==="lt"?String(row[key])<value:op==="gt"?String(row[key])>value:
      op==="lte"?String(row[key])<=value:String(row[key]).toLowerCase().includes(value.toLowerCase().replaceAll("%",""))));
     return {data:rows.slice(start,end+1).map(row=>Object.fromEntries(fieldNames.map(f=>[f,row[f]]))),error:null};
    },
    then:(resolve,reject)=>{
     if(!head||!requestedCount)return Promise.resolve({error:"head_only"}).then(resolve,reject);
     log.reads.push({table,fields:fieldNames,filters,head:true});
     const rows=(rowsByTable[table]||[]).filter(row=>filters.every(([k,op,v])=>op==="eq"&&String(row[k])===v));
     return Promise.resolve({count:rows.length,error:null}).then(resolve,reject);
    }
   };
   return builder;
  }
 };
 return {client,log};
};
test("validación de usuario activo y mismo museo",()=>{
 const profile={id:user,museum_id:museo,status:"activo"};
 const staff={profile_id:user,museum_id:museo,status:"activo",access_profile:"director_ejecutivo"};
 assert.equal(verifyActor(profile,staff,user).role,"director_ejecutivo");
 assert.throws(()=>verifyActor(profile,{...staff,museum_id:"otro"},user),/FORBIDDEN/);
 assert.throws(()=>verifyActor(profile,{...staff,status:"inactivo"},user),/FORBIDDEN/);
});
test("los cuatro perfiles del chat comparten el catálogo de lectura",()=>{
 for(const role of ["administrador_general","director_ejecutivo","gerente_administrativo","gerente_museografica"]){
  for(const table of ["employees","attendance_events","finance_records","finance_checks","inventory_items","employee_compensation","collection_items"]){
   assert.ok(assertCatalogAccess(table,{...admin,role}));
  }
 }
 assert.throws(()=>assertCatalogAccess("finance_checks",{...admin,role:"tecnico"}),/FORBIDDEN/);
});
test("prohíbe tablas, columnas, límites y agregados no permitidos",()=>{
 assert.throws(()=>parseQueries(query("audit_logs"),admin),/FORBIDDEN/);
 assert.throws(()=>parseQueries(query("employees","list",["medical_condition"]),admin),/INVALID_QUERY/);
 assert.throws(()=>parseQueries(query("employees","list",["id"],[],"",1000),admin),/INVALID_QUERY/);
 assert.throws(()=>parseQueries(query("employees","sum",["id"],[],"first_name"),admin),/INVALID_QUERY/);
 assert.throws(()=>parseQueries(query("finance_records","list",["amount"],
  [{column:"museum_id",operator:"eq",value:"otro"}]),admin),/INVALID_QUERY/);
});
test("consulta general por identidad y posterior asistencia, sin hardcodear nombres",async()=>{
 const records={
  employees:[{id:"emp1",first_name:"Caso",last_name:"Prueba",museum_id:museo}],
  attendance_events:[
   {id:"event1",employee_id:"emp1",event_type:"clock_in",museum_id:museo},
   {id:"event2",employee_id:"emp1",event_type:"clock_out",museum_id:museo},
   {id:"event3",employee_id:"otro",event_type:"clock_in",museum_id:"otro-museo"}]
 };
 const {client,log}=fakeClient(records);
 const persons=await readRecords(query("employees","list",["id","first_name","last_name"],
  [{column:"first_name",operator:"eq",value:"Caso"}]),admin,client);
 const events=await readRecords(query("attendance_events","list",["event_type","employee_id"],
  [{column:"employee_id",operator:"eq",value:"emp1"}]),admin,client);
 assert.equal(persons.results[0].rows.length,1);
 assert.equal(events.results[0].rows.length,2);
 assert.equal(log.reads.length,2);
 for(const read of log.reads)assert.ok(read.filters.some(([c,o,v])=>c==="museum_id"&&o==="eq"&&v===museo));
});
test("lectura directiva autorizada usa lector protegido, no la RLS limitada al empleado",async()=>{
 const {client:caller,log:callerLog}=fakeClient({attendance_events:[]},true);
 const {client:reader,log:readerLog}=fakeClient({attendance_events:[
  {id:"e1",museum_id:museo,employee_id:"p7",event_type:"clock_in"}]},true);
 const result=await readRecords(query("attendance_events","list",["id","employee_id"],
  [{column:"employee_id",operator:"eq",value:"p7"}]),admin,caller,reader);
 assert.equal(result.results[0].rows.length,1);
 assert.equal(callerLog.reads.length,0);
 assert.equal(readerLog.reads.length,1);
 assert.ok(readerLog.reads[0].filters.some(([key,op,value])=>key==="museum_id"&&value===museo));
});
test("conteo distinct con ámbito de museo, no cuenta otra institución",async()=>{
 const rows=[
  {id:"a",employee_id:"p1",museum_id:museo},
  {id:"b",employee_id:"p1",museum_id:museo},
  {id:"c",employee_id:"p2",museum_id:museo},
  {id:"d",employee_id:"x",museum_id:"otro"}
 ];
 const {client}=fakeClient({attendance_events:rows});
 const result=await readRecords(query("attendance_events","count_distinct",["id"],
  [],"employee_id"),admin,client);
 assert.equal(result.results[0].count,2);
});
test("GitHub jamás permite rutas arbitrarias ni código para gerente",async()=>{
 await assert.rejects(readRepository({operation:"read",path:"../../.env"},admin),/FORBIDDEN/);
 await assert.rejects(readRepository({operation:"read",path:".github/workflows/pages.yml"},admin),/FORBIDDEN/);
 await assert.rejects(readRepository({operation:"read",path:"supabase/functions/instituva-ai-assistant/index.ts"},manager),/FORBIDDEN/);
 const content=btoa("# procedimiento aprobado");
 const get=async()=>({ok:true,json:async()=>({type:"file",encoding:"base64",content,size:content.length})});
 const result=await readRepository({operation:"read",path:"docs/INSTITUVA_AI_KNOWLEDGE_GOVERNANCE_20261126.md"},admin,get);
 assert.equal(result.status,"ok");
 assert.ok(result.content.includes("procedimiento"));
});
test("gerente no puede leer documentos generales o financieros desde GitHub",async()=>{
 await assert.rejects(readRepository({operation:"read",path:"docs/finance-production-recovery.md"},manager),/FORBIDDEN/);
 await assert.rejects(readRepository({operation:"list",path:"docs"},manager),/FORBIDDEN/);
 const payload=[{type:"file",path:"docs/instituva-ai/knowledge/README.md"}];
 const fetcher=async()=>({ok:true,json:async()=>payload});
 const result=await readRepository({operation:"list",path:"docs/instituva-ai/knowledge"},manager,fetcher);
 assert.equal(result.paths.length,1);
});
test("lista de GitHub sin contenido no se presenta como evidencia suficiente",async()=>{
 const fetcher=async()=>({ok:true,json:async()=>[{type:"file",path:"docs/instituva-ai/knowledge/README.md"}]});
 let n=0;
 const modelRequest=async()=>({ok:true,json:async()=>({
  status:"completed",output:++n===1?[{type:"function_call",name:"leer_repositorio",call_id:"g1",
   arguments:JSON.stringify({operation:"list",path:"docs/instituva-ai/knowledge"})}]:
   [{type:"message",content:[{type:"output_text",text:"Documento verificado."}]}]
 })});
 const {client}=fakeClient({});
 const result=await answerQuestion({question:"¿Qué dice el documento?",actor:manager,client,
  apiKey:"fake",memoryKey:"",fetcher,modelRequest});
 assert.match(result.answer,/No pude verificar/);
});
test("memoria cifrada, expira y no se transfiere entre usuarios ni roles",async()=>{
 const bytes=crypto.getRandomValues(new Uint8Array(32));
 const key=btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
 const token=await sealMemory([{q:"¿Cuántos?",a:"Tres."}],key,admin,1000000);
 assert.ok(token&&!token.includes("Tres"));
 assert.deepEqual(await readMemory(token,key,admin,1000001),[{q:"¿Cuántos?",a:"Tres."}]);
 assert.deepEqual(await readMemory(token,key,manager,1000001),[]);
 assert.deepEqual(await readMemory(token,key,{...admin,userId:"otro"},1000001),[]);
 assert.deepEqual(await readMemory(token,key,admin,1000000+86400001),[]);
 assert.deepEqual(await readMemory(token.slice(0,-3)+"xxx",key,admin,1000001),[]);
});
test("el modelo encadena consulta de identidad, asistencia y respuesta sin escribir",async()=>{
 const {client,log}=fakeClient({
  employees:[{id:"e1",first_name:"Caso",last_name:"Prueba",museum_id:museo}],
  attendance_events:[{id:"m1",employee_id:"e1",event_type:"clock_in",museum_id:museo}]});
 const calls=[
  {type:"function_call",call_id:"c1",name:"consultar_registros",
   arguments:JSON.stringify(query("employees","list",["id","first_name"],
    [{column:"first_name",operator:"eq",value:"Caso"}]))},
  {type:"function_call",call_id:"c2",name:"consultar_registros",
   arguments:JSON.stringify(query("attendance_events","list",["event_type","employee_id"],
    [{column:"employee_id",operator:"eq",value:"e1"}]))}
 ];
 let count=0;
 const modelRequest=async(url,options)=>{
  assert.ok(url.endsWith("/responses"));
  const body=JSON.parse(options.body);
  assert.equal(body.store,false);
  assert.equal(body.model,"gpt-6.2-sol");
  count++;
  const output=count<=2?[calls[count-1]]:[{type:"message",content:[{type:"output_text",text:"Sí, tiene entrada registrada."}]}];
  return {ok:true,json:async()=>({status:"completed",output})};
 };
 const result=await answerQuestion({question:"¿Caso trabajó?",actor:admin,client,apiKey:"fake",
  memoryKey:"",modelRequest});
 assert.equal(result.answer,"Sí, tiene entrada registrada.");
 assert.equal(count,3);
 assert.equal(result.sources.length,2);
 assert.equal(log.writes.length,0);
});
test("sin fuente válida no inventa respuesta",async()=>{
 let count=0;
 const modelRequest=async()=>({ok:true,json:async()=>({status:"completed",output:[
  {type:"message",content:[{type:"output_text",text:"El inventario tiene 500 unidades."}]}
 ]})});
 const {client}=fakeClient({});
 const result=await answerQuestion({question:"¿Cuántos inventarios?",actor:admin,client,
  apiKey:"fake",memoryKey:"",modelRequest});
 assert.match(result.answer,/No pude verificar/);
});


test("el banco documental recupera una sección completa, sin exponer datos vivos",async()=>{
 const {readKnowledge}=await import("../supabase/functions/instituva-ai-v2/gateway.mjs");
 const mock="# Volumen 1\n\n# 0. CÓMO INTERPRETAR\nNo son datos reales.\n\n# 1. VISIÓN\nOtra sección.";
 const encoded=btoa(unescape(encodeURIComponent(mock)));
 let urlCalled="";
 const fetcher=async url=>{urlCalled=url;return {ok:true,json:async()=>({
  type:"file",size:mock.length,encoding:"base64",content:encoded
 })};};
 const result=await readKnowledge({section:0},manager,fetcher);
 assert.equal(result.status,"ok");
 assert.match(result.content,/No son datos reales/);
 assert.doesNotMatch(result.content,/Otra sección/);
 assert.ok(urlCalled.includes("VOLUMEN_1_FUNDAMENTOS_Y_PERSONAL.md"));
 assert.ok(urlCalled.includes("ref=feat"));
});

test("el modelo puede consultar conocimiento y después formular respuesta corta",async()=>{
 const md="# 7. FINANZAS Y CONTABILIDAD\nFinanzas separa presupuesto, factura, cheque y movimiento.\n\n# 8. NÓMINA\nOtra materia.";
 const b64=btoa(unescape(encodeURIComponent(md)));
 const fetcher=async()=>({ok:true,json:async()=>({type:"file",size:md.length,encoding:"base64",content:b64})});
 let n=0;
 const modelRequest=async (_url,options)=>{
  const body=JSON.parse(options.body);
  assert.equal(body.store,false);
  assert.deepEqual(body.include,["reasoning.encrypted_content"]);
  n++;
  return {ok:true,json:async()=>({status:"completed",output:n===1?
   [{type:"function_call",name:"consultar_conocimiento",call_id:"kb1",arguments:JSON.stringify({section:7})}]:
   [{type:"message",content:[{type:"output_text",text:"El presupuesto es una proyección; una factura no prueba un pago."}]}]})};
 };
 const {client}=fakeClient({});
 const response=await answerQuestion({question:"¿Diferencia entre presupuesto y factura?",actor:manager,client,
   apiKey:"fake",memoryKey:"",fetcher,modelRequest});
 assert.equal(response.answer,"El presupuesto es una proyección; una factura no prueba un pago.");
 assert.ok(response.sources[0].includes("knowledge:7"));
 assert.equal(response.actions_executed,false);
});

test("recupera el procedimiento de Cheques para una pregunta y su seguimiento",async()=>{
 const {client,log}=fakeClient({},false);
 const bytes=crypto.getRandomValues(new Uint8Array(32));
 const memoryKey=btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
 let historyToken;
 for(const question of ["Hola, quiero imprimir un cheque, ¿cómo le hago?","¿Y dónde le doy para sacar otra copia?"]){
  let requests=0;
  const modelRequest=async(_url,request)=>{
   const body=JSON.parse(request.body);
   if(++requests===1){
    assert.match(body.instructions,/sección 22/);
    if(historyToken)assert.match(body.input[0].content[0].text,/quiero imprimir un cheque/);
    return {ok:true,json:async()=>({status:"completed",output:[{
     type:"function_call",name:"consultar_conocimiento",call_id:"check-procedure",
     arguments:JSON.stringify({section:22})
    }]})};
   }
   const document=JSON.parse(body.input.at(-1).output);
   assert.match(document.content,/Finanzas → Cheques/);
   assert.match(document.content,/diálogo de impresión del navegador/);
   assert.match(document.content,/otra copia/);
   return {ok:true,json:async()=>({status:"completed",output:[{
    type:"message",content:[{type:"output_text",text:"En Finanzas → Cheques, pulsa Imprimir en la fila del cheque."}]
   }]})};
  };
  const result=await answerQuestion({question,historyToken,memoryKey,actor:manager,client,apiKey:"fake",
   fetcher:async()=>assert.fail("El procedimiento está disponible localmente"),modelRequest});
  assert.match(result.answer,/Finanzas → Cheques.*Imprimir/);
  assert.deepEqual(result.sources,["github:Museo_Admin_v4:js/finance-checks.js"]);
  assert.equal(result.actions_executed,false);
  assert.equal(result.evidence.research_tools_used,1);
  historyToken=result.conversation_context.verified_history_token;
 }
 assert.deepEqual(log,{reads:[],rpc:[],writes:[]});
});

test("una solicitud sobre un cheque específico conserva el control de acceso",async()=>{
 const requests=[];
 const client={rpc:async(name)=>{
  requests.push(name);
  return {error:{code:"42501"}};
 }};
 let calls=0;
 const modelRequest=async()=>({ok:true,json:async()=>({
  status:"completed",output:++calls===1?[{
   type:"function_call",name:"consultar_registros",call_id:"check-lookup",
   arguments:JSON.stringify(query("finance_checks"))
  }]:[{type:"message",content:[{type:"output_text",text:"Respuesta del modelo."}]}]
 })});
 const result=await answerQuestion({question:"Quiero imprimir el cheque 123",
  actor:manager,client,reader:createRpcReader(client,manager),apiKey:"fake",modelRequest});
 assert.match(result.answer,/No tienes autorización/);
 assert.deepEqual(requests,["instituva_ai_read"]);
 assert.deepEqual(result.sources,[]);
});
