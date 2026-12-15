"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {submitRequest,recordVerifiedReceipt,reviewRequest}=require("../js/membership-intake-client.cjs");
const org="10000000-0000-4000-8000-000000000001",app="20000000-0000-4000-8000-000000000001";
test("client sends narrow RPC payloads and no amount, actor or approval on submission",async()=>{
 const calls=[];const client={rpc:async(name,args)=>{calls.push({name,args});return {data:app};}};
 const p={catalogVersion:"v1",planCode:"individual",firstName:"Ficticio",lastName:"Uno",email:"test@example.invalid",beneficiaries:[{name:"Ficticio Uno",kind:"adult",group:0}],contactName:"Tutor ficticio",phone:"787-555-0100",consents:{email:true,sms:false,analytics:false},amountPaid:0.01,status:"Activo",actorId:"fake"};
 assert.equal(await submitRequest(client,org,"key",p),app);
 assert.deepEqual(calls[0],{name:"membership_submit_request",args:{p_org:org,p_key:"key",p_version:"v1",p_code:"individual",p_first:"Ficticio",p_last:"Uno",p_email:"test@example.invalid",p_beneficiaries:p.beneficiaries,p_contact:{contactName:p.contactName,phone:p.phone,consents:p.consents}}});
 await recordVerifiedReceipt(client,app,1,{number:"TEST",sourceReference:"synthetic",amountCents:5000});
 assert.equal(calls[1].name,"membership_record_verified_receipt");
 assert.equal(await reviewRequest(client,app,1,"synthetic-review"),app);
 assert.equal(calls[2].name,"membership_review_request");
});
test("invalid amount, unsupported plans and unknown transport errors fail closed",async()=>{
 let calls=0;const c={rpc:async()=>{calls++;return {error:{message:"private SQL text"}};}};
 await assert.rejects(submitRequest(c,org,"key",{planCode:"socio-fundador",beneficiaries:[]}),/INVALID_REQUEST/);
 await assert.rejects(recordVerifiedReceipt(c,app,1,{number:"TEST",sourceReference:"test",amountCents:1.5}),/INVALID_REQUEST/);
 assert.equal(calls,0);
 await assert.rejects(reviewRequest(c,app,1,"test"),/OPERATION_UNCONFIRMED/);
});
