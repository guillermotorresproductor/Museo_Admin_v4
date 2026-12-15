"use strict";
// Server-only; never instantiate with a browser client or accept tenant from request body.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validId=v=>typeof v==="string"&&uuid.test(v);
function createSessionResolver({authClient,db,organizationId}){
 if(typeof authClient?.auth?.getUser!=="function"||typeof db?.query!=="function"||!validId(organizationId))throw Error("SERVER_CONFIGURATION");
 return async token=>{
  // Auth validates the exact token before any claims are read. Decoding is not authentication.
  const {data,error}=await authClient.auth.getUser(token);
  if(error||!validId(data?.user?.id))return null;
  let claims;
  try{
   const parts=token.split(".");
   if(parts.length!==3) return null;
   claims=JSON.parse(Buffer.from(parts[1],"base64url").toString("utf8"));
  }catch{return null;}
  if(claims.sub!==data.user.id||!validId(claims.session_id)||!Number.isFinite(claims.exp)||claims.exp<=Date.now()/1000)return null;
  const checked=await db.query("select membership_workflow.resolve_activation_session($1::uuid,$2::uuid,$3::uuid) as allowed",[claims.session_id,data.user.id,organizationId]);
  if(checked?.rows?.[0]?.allowed!==true)return {verified:true,active:false};
  return {verified:true,active:true,actorId:data.user.id,organizationId,sessionId:claims.session_id};
 };
}
module.exports={createSessionResolver};
