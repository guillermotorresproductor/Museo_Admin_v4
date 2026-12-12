import test from 'node:test';
import assert from 'node:assert/strict';
import {publicWebSearch,publicMuseumFallback,OFFICIAL_MUSEUM_PAGE,outOfScope} from '../supabase/functions/instituva-ai-v2/web.mjs';
import {answerQuestion} from '../supabase/functions/instituva-ai-v2/agent.mjs';
import {collectiveKnowledge} from '../supabase/functions/instituva-ai-v2/collective-knowledge.mjs';
const actor={userId:'11111111-1111-4111-8111-111111111111',museumId:'22222222-2222-4222-8222-222222222222',role:'director_ejecutivo',knowledgeScope:'collective',contractBound:true};
const pilot={...actor,knowledgeScope:'pilot',contractBound:false};
const product={topic:'instituva_publico',query:'INSTITUVA información pública servicios'};
const museum={topic:'museo_publico',query:'Información pública del museo'};
const normative={topic:'normativa_cultural',query:'Normativa cultural museo'};
const response=(url)=>new Response(JSON.stringify({status:'completed',output:[{type:'web_search_call',action:{sources:[{url}]}},{type:'message',content:[{type:'output_text',text:'Información pública sintética.'}]}]}));
test('collective research blocks pilot and local cultural topics before external request',async()=>{
 let calls=0;const fetcher=async()=>{calls++;throw Error('NETWORK_FORBIDDEN');};
 for(const a of [actor,{...actor,role:'instituva_support'},{...actor,knowledgeScope:undefined},{...pilot,contractBound:true}])for(const input of [museum,normative])await assert.rejects(publicWebSearch(input,a,'fixture',fetcher),/WEB_SCOPE_DENIED/);
 await assert.rejects(publicMuseumFallback(museum,actor,fetcher),/WEB_UNAVAILABLE/);
 assert.equal(calls,0);
});
test('collective product lookup uses only INSTITUVA domains; foreign sources have no fallback',async()=>{
 let calls=0;const result=await publicWebSearch(product,actor,'fixture',async(url,opts)=>{calls++;assert.equal(url,'https://api.openai.com/v1/responses');const b=JSON.parse(opts.body);assert.deepEqual(b.tools[0].filters.allowed_domains,['instituva.com']);assert.doesNotMatch(b.input+b.instructions,/Puerto Rico|Guaynabo/i);return response('https://instituva.com/');});
 assert.deepEqual(result.urls,['https://instituva.com/']);assert.equal(calls,1);
 await assert.rejects(publicWebSearch(product,actor,'fixture',async(url)=>{calls++;assert.equal(url,'https://api.openai.com/v1/responses');return response(OFFICIAL_MUSEUM_PAGE);}),/WEB_UNAVAILABLE/);assert.equal(calls,2);
});
test('explicit unbound pilot retains reviewed municipal fallback; no unknown scope grants',async()=>{
 const calls=[];const r=await publicWebSearch(museum,pilot,'fixture',async(url)=>{calls.push(url);if(url===OFFICIAL_MUSEUM_PAGE)return new Response('Museo de la Música de Puerto Rico Guaynabo');return new Response('Unavailable',{status:503});});
 assert.deepEqual(calls,['https://api.openai.com/v1/responses',OFFICIAL_MUSEUM_PAGE]);assert.deepEqual(r.urls,[OFFICIAL_MUSEUM_PAGE]);
 await assert.rejects(publicWebSearch(product,{...actor,knowledgeScope:undefined},'fixture',async()=>{throw Error('NETWORK_FORBIDDEN');}),/WEB_SCOPE_DENIED/);
});
test('collective model receives no pilot prompt, repository tool or pilot knowledge index',async()=>{
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(collectiveKnowledge)));
 const a={...actor,collectiveRelease:{version:collectiveKnowledge.version,sha256:Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')}};
 const key='AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';let turns=0;
 const result=await answerQuestion({question:'Explica la gobernanza de INSTITUVA',historyToken:null,actor:a,client:{},apiKey:'fixture',memoryKey:key,modelRequest:async(url,opts)=>{turns++;assert.equal(url,'https://api.openai.com/v1/responses');const body=JSON.parse(opts.body);assert.doesNotMatch(body.instructions,/Museo de la Música de Puerto Rico|Guaynabo|Puerto Rico/i);assert(!body.tools?.some(t=>t.name==='leer_repositorio'));const tool=body.tools?.find(t=>t.name==='investigar_web_institucional');if(tool)assert.deepEqual(tool.parameters.properties.topic.enum,['instituva_publico']);return new Response(JSON.stringify({status:'completed',output:turns===1?[{type:'function_call',name:'consultar_conocimiento',call_id:'c1',arguments:'{"section":2}'}]:[{type:'message',content:[{type:'output_text',text:'La IA es de solo lectura.'}]}]}));},fetcher:async()=>{throw Error('PILOT_FETCH_ATTEMPT');},webRequest:async()=>{throw Error('WEB_FORBIDDEN');}});
 assert.equal(turns,2);assert.equal(result.answer,'La IA es de solo lectura.');assert.equal(result.read_only,true);assert.equal(result.actions_executed,false);assert.match(result.sources[0],/instituva:collective/);
 assert.doesNotMatch(outOfScope(actor),/Puerto Rico/i);assert.match(outOfScope(pilot),/Puerto Rico/i);
});
