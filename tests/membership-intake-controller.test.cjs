"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {createIntakeController}=require("../js/membership-intake-controller.cjs");
const catalog=require("../docs/memberships/mmpr-program-2026-v1.json");
const org="10000000-0000-4000-8000-000000000001",app="20000000-0000-4000-8000-000000000001";
const form={firstName:"Nombre",lastName:"Dos Apellidos",contactName:"Contacto ficticio",email:"test@example.invalid",phone:"787-555-0100",planCode:"individual",beneficiaries:[{name:"Nombre Dos Apellidos",kind:"adult",group:0}],consents:{email:true,sms:false,analytics:false}};
const state={applicationId:app,revision:1,state:"pending_review",planCode:"individual",expectedCents:5000,paidCents:0,currency:"USD",receiptVerified:false};
test("controller preserves names and contact and confirms state from server",async()=>{
 const calls=[];const c=createIntakeController({organizationId:org,catalog,today:"2099-01-01",makeRequestKey:()=>"key",client:{rpc:async(name,args)=>{calls.push({name,args});return {data:name==="membership_submit_request"?app:state};}}});
 const r=await c.submit(form);assert.equal(r.status.state,"pending_review");assert.equal(r.priceChanged,false);
 assert.equal(calls[0].args.p_last,"Dos Apellidos");assert.equal(calls[0].args.p_contact.contactName,form.contactName);assert.equal(calls[1].name,"membership_request_status");
});
test("ambiguous result retains idempotency key and refuses changed request",async()=>{
 let count=0;const calls=[];const c=createIntakeController({organizationId:org,catalog,today:"2099-01-01",makeRequestKey:()=>{count++;return "key-"+count;},client:{rpc:async(name,args)=>{calls.push({name,args});if(calls.length===1)throw Error("transport");return {data:name==="membership_submit_request"?app:{...state,expectedCents:5500}};}}});
 await assert.rejects(c.submit(form),/OPERATION_UNCONFIRMED/);
 await assert.rejects(c.submit({...form,lastName:"Otro"}),/UNRESOLVED_REQUEST/);
 const r=await c.submit(form);assert.equal(r.priceChanged,true);assert.equal(count,1);assert.equal(calls[0].args.p_key,calls[1].args.p_key);
});
