"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {activateApproved}=require("../js/membership-rpc-client.cjs");
const app="10000000-0000-4000-8000-000000000001",member="20000000-0000-4000-8000-000000000001";
test("calls only the approved RPC, without tenant or actor",async()=>{
 const calls=[];const result=await activateApproved({rpc:async(...args)=>{calls.push(args);return {data:member};}},app,2);
 assert.equal(result,member);assert.deepEqual(calls,[["membership_activate_approved",{p_application:app,p_revision:2}]]);
});
test("invalid parameters never call RPC; errors do not expose SQL internals",async()=>{
 let calls=0;const c={rpc:async()=>{calls++;return {error:{message:"private DB detail"}};}};
 await assert.rejects(activateApproved(c,app,0),/INVALID_REQUEST/);
 assert.equal(calls,0);
 await assert.rejects(activateApproved(c,app,2),/ACTIVATION_UNCONFIRMED/);
 await assert.rejects(activateApproved({rpc:async()=>({error:{message:"FORBIDDEN"}})},app,2),/FORBIDDEN/);
 await assert.rejects(activateApproved({rpc:async()=>({data:null})},app,2),/ACTIVATION_UNCONFIRMED/);
});
