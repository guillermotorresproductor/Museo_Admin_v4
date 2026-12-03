import test from "node:test";
import assert from "node:assert/strict";
import {offTopic,OUT_OF_SCOPE,validatePublicSearch,validUrl,publicWebSearch,PUBLIC_DOMAINS} from "../supabase/functions/instituva-ai-v2/web.mjs";
import {readGeofence} from "../supabase/functions/instituva-ai-v2/geofence.mjs";
import {answerQuestion,AGENT_TOOLS} from "../supabase/functions/instituva-ai-v2/agent.mjs";
const actor={userId:"22222222-2222-4222-8222-222222222222",museumId:"11111111-1111-4111-8111-111111111111",role:"director_ejecutivo"};
const employee="33333333-3333-4333-8333-333333333333";
test("external personal places are out of scope even when they mention the museum",async()=>{
 for(const phrase of [
  "¿Cuál es la farmacia más cercana al museo?",
  "Restaurante cerca del Museo de la Música",
  "¿Cuál es el hotel más cercano a INSTITUVA?",
  "Dime el clima de Guaynabo",
 ])assert.equal(offTopic(phrase),true,phrase);
 assert.equal(offTopic("¿A qué hora marcó el empleado en el museo?"),false);
 let modelCalls=0;
 const result=await answerQuestion({question:"¿Cuál es la farmacia cerca del museo?",
  actor,client:{},apiKey:"fake",memoryKey:"",modelRequest:async()=>{modelCalls++;throw Error("unexpected model call");}});
 assert.equal(result.answer,OUT_OF_SCOPE);
 assert.equal(result.sources.length,0);
 assert.equal(result.actions_executed,false);
 assert.equal(modelCalls,0);
});
test("web search allows only public approved institutional topics and domains",async()=>{
 assert.throws(()=>validatePublicSearch({topic:"museo_publico",query:"farmacia cerca del museo"}),/WEB_SCOPE_DENIED/);
 assert.throws(()=>validatePublicSearch({topic:"museo_publico",query:"ponches de empleados del museo"}),/WEB_SCOPE_DENIED/);
 assert.throws(()=>validatePublicSearch({topic:"museo_publico",query:"Museo empleado persona@ejemplo.com"}),/WEB_SCOPE_DENIED/);
 assert.throws(()=>validatePublicSearch({topic:"restaurants",query:"Museo de la Música"}),/WEB_SCOPE_DENIED/);
 assert.equal(validUrl("https://instituva.com/noticias"),true);
 assert.equal(validUrl("https://outside.instituva.com.evil.example"),false);
 assert.equal(validUrl("http://museodelamusicadepr.com/noticias"),false);
 const calls=[];
 const fake=async (_url,options)=>{
  calls.push(JSON.parse(options.body));
  return {ok:true,json:async()=>({status:"completed",output:[
   {type:"web_search_call",action:{sources:[
    {url:"https://museodelamusicadepr.com/exhibiciones"},
    {url:"https://evil.example/page"}]}},
   {type:"message",content:[{type:"output_text",text:"Información institucional."}]}
  ]})};
 };
 const r=await publicWebSearch({topic:"museo_publico",query:"Museo de la Música Guaynabo programación"},actor,"fake",fake);
 assert.equal(r.status,"ok");
 assert.deepEqual(r.urls,["https://museodelamusicadepr.com/exhibiciones"]);
 assert.deepEqual(calls[0].tools[0].filters.allowed_domains,[...PUBLIC_DOMAINS]);
 assert.equal(calls[0].tool_choice,"required");
 assert.equal(calls[0].store,false);
 assert.equal(calls[0].input.includes("ponche"),false);
});
test("geofence returns inside/outside/unknown without raw coordinates",async()=>{
 const client={rpc:async(name)=>{
  if(name==="instituva_ai_geofence")return {data:{events:[
   {occurred_at:"2026-12-03T12:17:56Z",requested_event:"clock_in",result:"accepted",geofence_status:"dentro",latitude:18.3},
   {occurred_at:"2026-12-03T13:12:03Z",requested_event:"clock_out",result:"presence_validation_failed",geofence_status:"sin_evidencia_suficiente"}
  ]},error:null};
  return {data:true,error:null};
 }};
 const r=await readGeofence({employee_id:employee,from:"2026-12-03T04:00:00Z",until:"2026-12-04T04:00:00Z"},actor,client);
 assert.equal(r.events.length,2);
 assert.equal(r.events[0].geofence_status,"dentro");
 assert.equal(r.events[1].geofence_status,"sin_evidencia_suficiente");
 assert.ok(!JSON.stringify(r).includes("latitude"));
 await assert.rejects(readGeofence({employee_id:employee,from:"2026-12-03T04:00:00Z",until:"2026-12-04T04:00:00Z"},{...actor,role:"gerente_administrativo"},client),/FORBIDDEN/);
});
test("model may chain identity and geofence verdict without modifying records",async()=>{
 const records=[];
 const client={rpc:async(name)=>{
  records.push(name);
  if(name==="has_permission"||name==="module_profile_allows")return {data:true,error:null};
  if(name==="instituva_ai_geofence")return {data:{events:[{
    occurred_at:"2026-12-03T12:17:56Z",requested_event:"clock_in",result:"accepted",geofence_status:"dentro"}]},error:null};
  throw Error("Unexpected RPC "+name);
 }};
 let n=0;
 const modelRequest=async (_url,opt)=>{
  const obj=JSON.parse(opt.body);
  assert.equal(obj.store,false);
  n++;
  return {ok:true,json:async()=>({status:"completed",output:n===1?[
   {type:"function_call",name:"consultar_ubicacion_ponche",call_id:"g1",
    arguments:JSON.stringify({employee_id:employee,from:"2026-12-03T04:00:00Z",until:"2026-12-04T04:00:00Z"})}
  ]:[{type:"message",content:[{type:"output_text",text:"Arian marcó dentro de la geocerca."}]}]})};
 };
 const answer=await answerQuestion({question:"¿Arian marcó dentro o fuera del museo?",actor,client,apiKey:"fake",memoryKey:"",modelRequest});
 assert.equal(answer.answer,"Arian marcó dentro de la geocerca.");
 assert.equal(n,2);
 assert.ok(answer.sources.some(x=>x.includes("geofence_verdict")));
 assert.ok(!records.some(x=>/insert|update|delete/i.test(x)));
 assert.ok(AGENT_TOOLS.some(x=>x.name==="consultar_ubicacion_ponche"));
 assert.ok(AGENT_TOOLS.some(x=>x.name==="investigar_web_institucional"));
});
