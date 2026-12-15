"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {createSessionResolver}=require("../js/membership-session-resolver.cjs");
const user="10000000-0000-4000-8000-000000000001",session="20000000-0000-4000-8000-000000000001",org="30000000-0000-4000-8000-000000000001";
const token=(o={})=>"synthetic."+Buffer.from(JSON.stringify({sub:user,session_id:session,exp:Math.floor(Date.now()/1000)+60,...o})).toString("base64url")+".signature";
function fixture({valid=true,allowed=true}={}){
 const calls=[];
 const resolve=createSessionResolver({organizationId:org,authClient:{auth:{getUser:async()=>valid?{data:{user:{id:user}}}:{error:{message:"invalid"}}}},db:{query:async(s,a)=>{calls.push(a);return {rows:[{allowed}]};}}});
 return {resolve,calls};
}
test("verified token binds live session and configured tenant",async()=>{
 const f=fixture();assert.deepEqual(await f.resolve(token({organization_id:"untrusted"})),{verified:true,active:true,actorId:user,organizationId:org,sessionId:session});assert.deepEqual(f.calls,[[session,user,org]]);
});
test("invalid auth, mismatched subject, absent session or expiry cannot reach database",async()=>{
 const f=fixture({valid:false});assert.equal(await f.resolve(token()),null);assert.equal(f.calls.length,0);
 const g=fixture();for(const t of [token({sub:org}),token({session_id:null}),token({exp:1}),"invalid"])assert.equal(await g.resolve(t),null);assert.equal(g.calls.length,0);
});
test("revoked or unauthorized session fails closed",async()=>{const f=fixture({allowed:false});assert.deepEqual(await f.resolve(token()),{verified:true,active:false});});
