import test from "node:test";
import assert from "node:assert/strict";
import {readMembershipSummary,projectMembershipSummary} from "../supabase/functions/instituva-ai-v2/memberships.mjs";
import {dispatchTool,answerQuestion} from "../supabase/functions/instituva-ai-v2/agent.mjs";
const actor={userId:"u",museumId:"m",role:"director_ejecutivo"};
const sample={scope:"governed_membership_applications",asOf:"2026-12-14",days:30,total:1,counts:{active:1,expired:0,pendingReview:0,pendingApproval:0,decisionReview:0,inactive:0,requiresReview:0,expiring:1},byPlan:[{planCode:"individual",total:1,active:1,expired:0,receipt:"PRIVATE_TEST"}],financialTotalsIncluded:false,readOnly:true,memberName:"PRIVATE_TEST",due:[{memberNumber:"PRIVATE_TEST"}]};
test("summary only: no private fields, identifiers or money",async()=>{
 const calls=[];const client={functions:{invoke:async(...args)=>{calls.push(args);return {data:sample,error:null};}}};
 const result=await readMembershipSummary({days:30},actor,client,true);
 assert.equal(result.total,1);assert.ok(!JSON.stringify(result).includes("PRIVATE_TEST"));
 assert.deepEqual(calls,[["institutional-data-bridge",{body:{kind:"membership_ai_summary",payload:{days:30}}}]]);
 for(const bad of [{days:30,museumId:"other"},{days:91},{days:30,sql:"SELECT"}])await assert.rejects(readMembershipSummary(bad,actor,client,true),/INVALID_QUERY/);
 await assert.rejects(readMembershipSummary({days:30},actor,client,false),/FORBIDDEN/);
 await assert.rejects(readMembershipSummary({days:30},{...actor,role:"instituva_support"},client,true),/FORBIDDEN/);
 assert.equal(calls.length,1);
});
test("reject inconsistent, untrusted or unknown aggregates",()=>{
 for(const bad of [{...sample,total:2},{...sample,financialTotalsIncluded:true},{...sample,readOnly:false},{...sample,byPlan:[{planCode:"unknown",total:1,active:1,expired:0}]}])assert.throws(()=>projectMembershipSummary(bad,30),/QUERY_FAILED/);
});
test("no direct dispatch when feature is off",async()=>{
 const result=await dispatchTool({name:"consultar_resumen_membresias",arguments:'{"days":30}'},actor,{},null,null,null,null);
 assert.deepEqual(result,{status:"error",code:"FORBIDDEN"});
});
test("model receives only aggregate evidence, does not retain it in the memory capsule",async()=>{
 let n=0;const bodies=[];
 const modelRequest=async(_url,opts)=>{bodies.push(JSON.parse(opts.body));return {ok:true,json:async()=>({status:"completed",output:++n===1?[{type:"function_call",name:"consultar_resumen_membresias",call_id:"c1",arguments:'{"days":30}'}]:[{type:"message",content:[{type:"output_text",text:"Hay un expediente vigente."}]}]})};};
 const client={functions:{invoke:async()=>({data:sample,error:null})}};
 const result=await answerQuestion({question:"¿Cuántas membresías vigentes hay?",actor,client,apiKey:"fake",memoryKey:"",modelRequest,membershipSummaryEnabled:true});
 assert.equal(result.answer,"Hay un expediente vigente.");assert.equal(result.conversation_context,null);assert.equal(result.actions_executed,false);
 assert.ok(bodies[0].tools.some(t=>t.name==="consultar_resumen_membresias"));assert.ok(!JSON.stringify(bodies[1]).includes("PRIVATE_TEST"));
});
