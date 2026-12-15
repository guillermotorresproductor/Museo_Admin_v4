"use strict";
// Server-only candidate. The resolver must verify the bearer token with the identity
// provider, check the live session and resolve the active organization on the server.
// No organization or actor supplied by the HTTP caller is accepted.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validId=x=>typeof x==="string"&&uuid.test(x);
const result=(status,body)=>({status,body,headers:{"Cache-Control":"no-store","Content-Type":"application/json"}});
const conflicts=new Set(["REVISION_CONFLICT","INVALID_TRANSITION","SELF_APPROVAL","MEMBER_CHANGED","PLAN_OR_AMOUNT_CHANGED","PLAN_NOT_ENABLED","PLAN_NOT_AVAILABLE","TERM_REVIEW_REQUIRED","INVALID_COURTESY","RECEIPT_NOT_VERIFIED","DUPLICATE_RECEIPT","EXECUTIVE_APPROVAL_REQUIRED"]);
function createActivationGateway({resolveVerifiedSession,db}){
 if(typeof resolveVerifiedSession!=="function"||typeof db?.query!=="function")throw Error("SERVER_CONFIGURATION");
 return async function activate({authorization,body}={}){
  if(typeof authorization!=="string"||!/^Bearer [^\s]+$/.test(authorization)||authorization.length>8192)return result(401,{error:"AUTH_REQUIRED"});
  let ctx;
  try{ctx=await resolveVerifiedSession(authorization.slice(7));}catch{return result(503,{error:"IDENTITY_UNAVAILABLE"});}
  if(!ctx?.verified)return result(401,{error:"AUTH_REQUIRED"});
  if(ctx.active!==true||!validId(ctx.actorId)||!validId(ctx.organizationId)||!validId(ctx.sessionId))return result(403,{error:"FORBIDDEN"});
  if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).sort().join(",")!=="applicationId,revision"||!validId(body.applicationId)||!Number.isSafeInteger(body.revision)||body.revision<1||body.revision>2147483647)return result(400,{error:"INVALID_REQUEST"});
  try{
   // Single statement, no independent REST writes; the SQL function performs
   // live permission check and all activation changes atomically.
   const response=await db.query("select membership_workflow.activate_verified($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::integer) as member_id",[ctx.sessionId,ctx.actorId,ctx.organizationId,body.applicationId,body.revision]);
   const id=response?.rows?.[0]?.member_id;
   if(!validId(id))return result(503,{error:"ACTIVATION_UNCONFIRMED"});
   return result(200,{memberId:id});
  }catch(e){
   const code=typeof e?.message==="string"?e.message:"";
   if(code==="FORBIDDEN")return result(403,{error:code});
   if(code==="NOT_FOUND")return result(404,{error:code});
   if(conflicts.has(code)||e?.code==="23505"||e?.code==="40001")return result(409,{error:conflicts.has(code)?code:"ACTIVATION_CONFLICT"});
   return result(503,{error:"ACTIVATION_UNAVAILABLE"});
  }
 };
}
module.exports={createActivationGateway};
