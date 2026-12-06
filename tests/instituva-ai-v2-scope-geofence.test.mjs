import test from "node:test";
import assert from "node:assert/strict";
import {offTopic,OUT_OF_SCOPE,validatePublicSearch,validUrl,publicWebSearch,PUBLIC_DOMAINS,publicMuseumFallback,extractVerifiedWebSources,OFFICIAL_MUSEUM_PAGE,safePublicQuery} from "../supabase/functions/instituva-ai-v2/web.mjs";
import {readGeofence} from "../supabase/functions/instituva-ai-v2/geofence.mjs";
import {answerQuestion,AGENT_TOOLS,needsPublicWeb} from "../supabase/functions/instituva-ai-v2/agent.mjs";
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
 assert.equal(safePublicQuery("museo_publico","Museo de la Música Guaynabo exposiciones Arian"),"Museo de la Música de Puerto Rico Guaynabo exposiciones");
 assert.doesNotMatch(safePublicQuery("museo_publico","Museo de la Música Guaynabo noticias sobre Carmen"),/Carmen/);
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
 const managerResult=await readGeofence({employee_id:employee,from:"2026-12-03T04:00:00Z",until:"2026-12-04T04:00:00Z"},{...actor,role:"gerente_administrativo"},client);
 assert.deepEqual(managerResult,r);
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

test("explicit public-web research MUST call restricted web tool, not GitHub alone",async()=>{
 assert.equal(needsPublicWeb("¿Qué información pública existe sobre el Museo de la Música de Puerto Rico?"),true);
 assert.equal(needsPublicWeb("¿A qué hora ponchó Arian?"),false);
 let outer=0,webCalls=0;
 const modelRequest=async (_url,opt)=>{
  const body=JSON.parse(opt.body);
  outer++;
  if(outer===1){
   assert.deepEqual(body.tool_choice,{type:"function",name:"investigar_web_institucional"});
   return {ok:true,json:async()=>({status:"completed",output:[{
    type:"function_call",name:"investigar_web_institucional",call_id:"external1",
    arguments:JSON.stringify({topic:"museo_publico",query:"Museo de la Música de Puerto Rico información pública"})
   }]})};
  }
  assert.equal(outer,2);
  assert.ok(body.input.some(item=>item.type==="function_call_output"&&item.output.includes("web:institutional_public_only")));
  return {ok:true,json:async()=>({status:"completed",output:[{
   type:"message",content:[{type:"output_text",text:"El museo dispone de información pública institucional."}]
  }]})};
 };
 const webRequest=async (_url,opt)=>{
  webCalls++;
  const body=JSON.parse(opt.body);
  assert.deepEqual(body.tools[0].filters.allowed_domains,[...PUBLIC_DOMAINS]);
  return {ok:true,json:async()=>({status:"completed",output:[
   {type:"web_search_call",action:{sources:[{url:"https://museodelamusicadepr.com/"}]}},
   {type:"message",content:[{type:"output_text",text:"Sitio web del Museo de la Música."}]}
  ]})};
 };
 const answer=await answerQuestion({question:"¿Qué información pública existe sobre el Museo de la Música de Puerto Rico?",
  actor,client:{},apiKey:"fake",memoryKey:"",modelRequest,webRequest});
 assert.equal(answer.answer,"El museo dispone de información pública institucional.");
 assert.equal(outer,2);
 assert.equal(webCalls,1);
 assert.ok(answer.sources.includes("web:institutional_public_only"));
});
test("web questions cannot cite GitHub as a substitute when approved web search fails",async()=>{
 let outer=0;
 const modelRequest=async (_url,opt)=>{
  const body=JSON.parse(opt.body);outer++;
  if(outer===1)return {ok:true,json:async()=>({status:"completed",output:[{
   type:"function_call",name:"investigar_web_institucional",call_id:"w1",
   arguments:JSON.stringify({topic:"museo_publico",query:"Museo de la Música de Puerto Rico información pública"})
  }]})};
  return {ok:true,json:async()=>({status:"completed",output:[{
   type:"message",content:[{type:"output_text",text:"Hay entradas públicas en la web."}]
  }]})};
 };
 const answer=await answerQuestion({question:"¿Qué información pública existe sobre el Museo de la Música de Puerto Rico?",
  actor,client:{},apiKey:"fake",memoryKey:"",modelRequest,
  webRequest:async()=>({ok:false,body:{cancel:async()=>{}}})});
 assert.match(answer.answer,/No pude verificar información pública/);
 assert.ok(outer>=2);
 assert.equal(answer.sources.length,0);
});

test("SQL geofence classifies proven outside points but never discloses GPS",async()=>{
 const fs=await import("node:fs");
 const migration=fs.readFileSync("supabase/migrations/20261203_instituva_ai_geofence_distance_verdict.sql","utf8");
 assert.match(migration,/a\.result='presence_validation_failed'/);
 assert.match(migration,/a\.radius_m\+a\.gps_accuracy/);
 assert.match(migration,/geofence_radius_meters/);
 assert.match(migration,/USING \(museum_id=public\.current_user_museum_id\(\)\)/);
 assert.match(migration,/IN \('direct_geofence','accuracy_compensated'\)/);
 assert.doesNotMatch(migration,/GRANT (?:INSERT|UPDATE|DELETE)/);
});

test("OpenAI web citations are accepted from verified allowed URL annotations",()=>{
 const payload={output:[
   {type:"web_search_call",action:{sources:[]}},
   {type:"message",content:[{type:"output_text",text:"Guaynabo",annotations:[
     {type:"url_citation",url:"https://guaynabocity.gov.pr/pronto-museo-musica/"},
     {type:"url_citation",url:"https://example.org/not-authorized"}
   ]}]}
 ]};
 assert.deepEqual(extractVerifiedWebSources(payload),[OFFICIAL_MUSEUM_PAGE]);
});
test("when hosted web research fails, a verified public municipal page answers broad institutional question",async()=>{
 let n=0;
 const officialHtml="<html><title>Guaynabo</title><body><h1>Museo de la Música</h1><p>El Museo de la Música de Puerto Rico es un espacio educativo de Guaynabo para celebrar nuestra historia musical.</p></body></html>";
 const request=async (url,options)=>{
  n++;
  if(url==="https://api.openai.com/v1/responses"){
    assert.equal(options.method,"POST");
    assert.deepEqual(JSON.parse(options.body).tools[0].filters.allowed_domains,[...PUBLIC_DOMAINS]);
    return {ok:false,status:502,body:{cancel:async()=>{}}};
  }
  assert.equal(url,OFFICIAL_MUSEUM_PAGE);
  assert.equal(options.method,"GET");
  assert.equal(options.redirect,"error");
  return {ok:true,text:async()=>officialHtml};
 };
 const result=await publicWebSearch({
   topic:"museo_publico",query:"Museo de la Música de Puerto Rico información pública"
 },actor,"fake",request);
 assert.equal(result.status,"ok");
 assert.equal(result.source,"web:municipio_guaynabo_official");
 assert.deepEqual(result.urls,[OFFICIAL_MUSEUM_PAGE]);
 assert.ok(result.summary.includes(OFFICIAL_MUSEUM_PAGE));
 assert.equal(n,2);
 await assert.rejects(publicMuseumFallback({
   topic:"museo_publico",query:"Museo de la Música horarios"
 },actor,request),/WEB_UNAVAILABLE/);
 await assert.rejects(publicMuseumFallback({
   topic:"museo_publico",query:"Museo de la Música información pública"
 },actor,async()=>({ok:true,text:async()=>"<p>Unauthorized generic page.</p>"})),/WEB_UNAVAILABLE/);
});
test("approved broad institutional web fallback flows to the assistant as verified evidence",async()=>{
 let step=0,webCalls=0;
 const modelRequest=async (_url,options)=>{
   const body=JSON.parse(options.body);
   step++;
   if(step===1){
     assert.deepEqual(body.tool_choice,{type:"function",name:"investigar_web_institucional"});
     return {ok:true,json:async()=>({status:"completed",output:[{
       type:"function_call",name:"investigar_web_institucional",call_id:"web1",
       arguments:JSON.stringify({topic:"museo_publico",query:"Museo de la Música de Puerto Rico información pública"})
     }]})};
   }
   assert.ok(body.input.some(x=>x.type==="function_call_output"&&x.output.includes(OFFICIAL_MUSEUM_PAGE)));
   return {ok:true,json:async()=>({status:"completed",output:[{
    type:"message",content:[{type:"output_text",text:"El municipio publica información sobre el recorrido cultural del museo. Fuente: "+OFFICIAL_MUSEUM_PAGE}]
   }]})};
 };
 const webRequest=async (url)=>{
   webCalls++;
   if(url.startsWith("https://api.openai.com/"))return {ok:false,status:502,body:{cancel:async()=>{}}};
   return {ok:true,text:async()=>"<p>El Museo de la Música de Puerto Rico será un espacio educativo de Guaynabo.</p>"};
 };
 const answer=await answerQuestion({question:"¿Qué información pública existe en internet sobre el Museo de la Música de Puerto Rico?",
   actor,client:{},apiKey:"fake",memoryKey:"",modelRequest,webRequest});
 assert.match(answer.answer,/municipio publica información/);
 assert.ok(answer.sources.includes("web:municipio_guaynabo_official"));
 assert.equal(step,2);
 assert.equal(webCalls,2);
});
