"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {createActivationGateway}=require("../js/membership-activation-gateway.cjs");
const org="10000000-0000-4000-8000-000000000001",actor="20000000-0000-4000-8000-000000000001",app="30000000-0000-4000-8000-000000000001",member="40000000-0000-4000-8000-000000000001";
const sessionId="50000000-0000-4000-8000-000000000001";
const request={authorization:"Bearer synthetic-token",body:{applicationId:app,revision:2}};
function fixture({ctx={verified:true,active:true,actorId:actor,organizationId:org,sessionId},failure}={}){
 const calls=[];
 const route=createActivationGateway({resolveVerifiedSession:async token=>{assert.equal(token,"synthetic-token");return ctx;},db:{query:async(sql,args)=>{calls.push({sql,args});if(failure)throw failure;return {rows:[{member_id:member}]};}}});
 return {route,calls};
}
test("only server-verified organization and actor reach the parameterized transaction",async()=>{
 const f=fixture(),r=await f.route(request);
 assert.equal(r.status,200);assert.equal(r.body.memberId,member);assert.equal(r.headers["Cache-Control"],"no-store");
 assert.deepEqual(f.calls,[{sql:"select membership_workflow.activate_verified($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::integer) as member_id",args:[sessionId,actor,org,app,2]}]);
});
test("missing session, inactive tenant, spoofed fields and invalid revisions never reach SQL",async()=>{
 for(const ctx of [null,{verified:true,active:false,organizationId:org,actorId:actor}]){
  const f=fixture({ctx});assert.ok([401,403].includes((await f.route(request)).status));assert.equal(f.calls.length,0);
 }
 const f=fixture();assert.equal((await f.route({body:request.body})).status,401);
 for(const body of [{...request.body,organizationId:org},{...request.body,actorId:actor},{...request.body,status:"Activo"},{...request.body,revision:-1},{...request.body,applicationId:"invalid"}])assert.equal((await f.route({...request,body})).status,400);
 assert.equal(f.calls.length,0);
});
test("cross-tenant, stale revision and unexpected SQL errors do not disclose internal details",async()=>{
 for(const [message,status,error] of [["NOT_FOUND",404,"NOT_FOUND"],["FORBIDDEN",403,"FORBIDDEN"],["REVISION_CONFLICT",409,"REVISION_CONFLICT"],["private SQL text",503,"ACTIVATION_UNAVAILABLE"]]){
  const f=fixture({failure:Error(message)});const r=await f.route(request);assert.equal(r.status,status);assert.deepEqual(r.body,{error});
 }
});
