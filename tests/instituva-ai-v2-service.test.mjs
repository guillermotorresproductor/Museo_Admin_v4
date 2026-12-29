import test from "node:test";
import assert from "node:assert/strict";
import {answerQuestion} from "../supabase/functions/instituva-ai-v2/agent.mjs";
import {createRpcReader} from "../supabase/functions/instituva-ai-v2/reader.mjs";

// Synthetic responses and delegated RPC. No HTTP or customer records.
const director={userId:"u",museumId:"local",role:"director_ejecutivo"};
const doc={name:"consultar_conocimiento",args:{section:8}};
const query=(table,fields)=>({table,fields,operation:"list",limit:100,filters:[],metric:""});
const read=(...queries)=>({name:"consultar_registros",args:{queries}});
async function run({steps,actor=director,rows={},reply="Listo.",language="es",ask="¿Y cómo se cuadra la nómina ahora?",deny=false}){
 const requests=[],reads=[];
 const client={rpc:async (name,o)=>{
  if(name==="has_permission"||name==="module_profile_allows")return {data:!deny};
  assert.equal(name,"instituva_ai_read");
  const q=o.p_request;
  assert.equal(q.operation,"list");
  reads.push(q.table);
  return {data:{rows:rows[q.table]||[]}};
 }};
 const fetcher=async url=>{
  assert.match(url,/VOLUMEN_2/);
  const md="# 8. NOMINA\nConciliar antes de cerrar.\n# 9. Otra";
  return {ok:true,json:async()=>({type:"file",size:md.length,encoding:"base64",content:btoa(md)})};
 };
 const modelRequest=async (url,o)=>{
  assert.equal(url,"https://api.openai.com/v1/responses");
  const body=JSON.parse(o.body);
  assert.equal(body.store,false);
  requests.push(body);
  const s=steps[requests.length-1];
  const output=s?{type:"function_call",name:s.name,call_id:String(requests.length),arguments:JSON.stringify(s.args)}
   :{type:"message",content:[{type:"output_text",text:reply}]};
  return {ok:true,json:async()=>({status:"completed",output:[output]})};
 };
 const result=await answerQuestion({question:ask,actor,client,reader:createRpcReader(client,actor),
   apiKey:"test",memoryKey:"",fetcher,modelRequest,commercial:{language,read_only:true}});
 assert.equal(result.read_only,true);
 assert.equal(result.actions_executed,false);
 return {result,requests,reads};
}
test("cuadre combina guía y lecturas por etapas sin recortar los pasos",async()=>{
 const reply="Revisa los casos por día.\n"+"Verifica el turno y los recibos de la fecha.\n".repeat(32)+"Confirma el resultado.";
 const {requests,reads,result}=await run({steps:[doc,
   read(query("employee_shifts",["shift_date"]),query("attendance_attempts",["reason_code"]),query("attendance_events",["event_type"])),
   read(query("employee_time_entries",["clock_in"]),query("employee_compensation",["effective_from"]))],
   rows:{attendance_attempts:[{museum_id:"local",reason_code:"UNSCHEDULED_REVIEW"}]},reply});
 assert.equal(reads.length,5);
 assert.equal(result.answer,reply);
 assert.equal(result.sources.length,6);
 const first=requests[0].instructions;
 assert.doesNotMatch(first,/1 a 3 oraciones|1 to 3 sentences/);
 assert.match(first,/UNSCHEDULED_REVIEW/);
 assert.match(first,/vigencia de la compensación/);
 assert.match(first,/pasos numerados/);
 assert.match(requests[1].instructions,/Aún no hay registros/);
 assert.match(requests.at(-1).instructions,/Fuentes operativas consultadas[^.]*employee_compensation/);
});
test("evidencia voluminosa conserva JSON válido y muestra que faltan filas",async()=>{
 const items=Array.from({length:95},()=>({museum_id:"local",name:"Objeto ".repeat(60)}));
 const {requests}=await run({ask:"¿Qué falta en inventario?",steps:[read(query("inventory_items",["name"]))],rows:{inventory_items:items}});
 const last=requests.at(-1);
 const output=last.input.at(-1).output;
 const list=JSON.parse(output).results[0];
 assert.ok(list.truncated&&list.rows.length>0&&list.rows.length<95);
 assert.ok(output.length<=22000);
 assert.match(last.instructions,/evidencia parcial/);
});
test("rol sin acceso a nómina no recibe datos aunque haya consultado la guía",async()=>{
 const {reads,result}=await run({actor:{...director,role:"gerente_administrativo"},
   steps:[doc,read(query("employee_compensation",["hourly_rate"]))],reply:"dato privado"});
 assert.equal(reads.length,0);
 assert.match(result.answer,/autorización/);
 assert.equal(result.evidence.sources_verified,false);
 assert.deepEqual(result.sources,[]);
});
test("el lector descarta datos ajenos incluso después de leer un documento",async()=>{
 const {result}=await run({steps:[doc,read(query("employee_shifts",["shift_date"]))],
   rows:{employee_shifts:[{museum_id:"otro",shift_date:"2026-01-01"}]},reply:"dato privado"});
 assert.match(result.answer,/autorización/);
 assert.deepEqual(result.sources,[]);
});
test("un permiso denegado impide consultar registros sensibles",async()=>{
 const {result,reads}=await run({deny:true,steps:[read(query("employee_compensation",["employee_id"]))]});
 assert.equal(reads.length,0);
 assert.match(result.answer,/autorización/);
});
test("una respuesta demasiado extensa identifica explícitamente su límite",async()=>{
 const {result}=await run({steps:[doc],reply:"Una línea de prueba.\n".repeat(400)});
 assert.match(result.answer,/Respuesta parcial/);
 assert.ok(result.answer.length<=6000);
});
test("consulta general de procedimiento no exige abrir registros",async()=>{
 const {reads,result}=await run({steps:[doc],ask:"¿Qué es la nómina acumulada?",reply:"Es un cálculo."});
 assert.equal(reads.length,0);
 assert.equal(result.answer,"Es un cálculo.");
});
