// Local synthetic transport only. No hosted URLs used for network access.
import {handleMembershipFinance} from "../supabase/functions/institutional-data-bridge/membership-finance.mjs";
import {readFileSync} from "node:fs";
const x=JSON.parse(readFileSync(0,"utf8"));
const calls=[];
function client(port,token){return {rpc:async(name,args)=>{
 calls.push({port,name});
 const r=await fetch("http://127.0.0.1:"+port+"/rpc/"+name,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify(args),redirect:"error"});
 const data=await r.json();
 return r.ok?{data,error:null}:{data:null,error:data};
}};}
let response;
try {
 response=await handleMembershipFinance({kind:x.body.kind,body:x.body,req:new Request("http://127.0.0.1/bridge",{method:"POST",headers:{Authorization:"Bearer "+x.sourceToken}}),
  sourceUrl:x.sourceUrl??"https://lonpdmxdvbxuagqxztig.supabase.co",instituvaUrl:x.destinationUrl??"https://hjbwgxoboobxhrbxbuzb.supabase.co",
  financeEnabled:x.disabled?"false":"true",renewalEnabled:"false",
  authorize:async(req,permission)=>{
   if(permission!=="finance.write"||req.headers.get("Authorization")!=="Bearer "+x.sourceToken)throw Error("FORBIDDEN");
   // Supabase Auth/profile lookup mocked; source RPC actually verifies signed token/session/finance privileges.
   return {profile:{status:"activo",role:x.support?"instituva_support":"director_ejecutivo",museum_id:"75000000-0000-4000-8000-000000000001"},user:{id:"76000000-0000-4000-8000-000000000001"},caller:client(3302,x.sourceToken)};
  },
  createCentral:()=>client(3301,x.serviceToken)});
} catch(e){response=new Response(JSON.stringify({error:e.message}),{status:e.message==="INVALID_REQUEST"?400:403});}
console.log(JSON.stringify({status:response.status,data:await response.json(),cache:response.headers.get("cache-control"),calls}));
