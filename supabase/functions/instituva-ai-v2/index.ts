import {createClient} from "npm:@supabase/supabase-js@2";
import {corsHeaders} from "../_shared/security.ts";
import {verifyActor} from "./catalog.mjs";
import {createRpcReader} from "./reader.mjs";
import {answerQuestion} from "./agent.mjs";

const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{
 status,headers:{...corsHeaders,"Content-Type":"application/json","Cache-Control":"no-store"}});
function errorStatus(e:unknown){
 const code=e instanceof Error?e.message:"ERROR";
 if(code==="AUTH_REQUIRED")return [401,"Inicia sesión."];
 if(code==="FORBIDDEN")return [403,"Acceso no autorizado."];
 if(code==="INVALID_REQUEST")return [400,"Pregunta inválida."];
 if(code==="NOT_CONFIGURED")return [503,"Asistente no configurado."];
 if(code==="NOT_ENABLED")return [503,"El asistente no está habilitado para este museo."];
 return [502,"No se pudo completar la consulta. Ningún registro fue modificado."];
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});
 if(req.method!=="POST")return json({error:"Método no permitido."},405);
 try{
  const bearer=req.headers.get("Authorization");
  if(!bearer?.startsWith("Bearer "))throw Error("AUTH_REQUIRED");
  const url=Deno.env.get("SUPABASE_URL");
  const key=Deno.env.get("SUPABASE_PUBLISHABLE_KEY")||Deno.env.get("SUPABASE_ANON_KEY");
  if(!url||!key)throw Error("NOT_CONFIGURED");
  // Delegated JWT + RLS only. No service role, SQL API, mutations or elevated credentials.
  const client=createClient(url,key,{global:{headers:{Authorization:bearer}},
   auth:{persistSession:false,autoRefreshToken:false}});
  const {data:{user},error:authError}=await client.auth.getUser();
  if(authError||!user)throw Error("AUTH_REQUIRED");
  const {data:support,error:supportError}=await client.rpc("current_support_context");
  if(supportError)throw Error("FORBIDDEN");
  const actor=await (async()=>{
    if(support){
      if(support.role!=="instituva_support" || support.status!=="active" ||
        support.id!==user.id || !/^[0-9a-f-]{36}$/i.test(support.museum_id||""))throw Error("FORBIDDEN");
      return {userId:user.id,museumId:support.museum_id,role:support.role};
    }
    const {data:profile,error:profileError}=await client.from("profiles")
     .select("id,museum_id,status").eq("id",user.id).single();
    if(profileError||!profile)throw Error("FORBIDDEN");
    const {data:staff,error:staffError}=await client.from("employees")
     .select("profile_id,museum_id,status,access_profile")
     .eq("profile_id",user.id).eq("museum_id",profile.museum_id).eq("status","activo").limit(2);
    if(staffError||!Array.isArray(staff)||staff.length!==1)throw Error("FORBIDDEN");
    return verifyActor(profile,staff[0],user.id);
  })();
  const stageHost=url==="https://lonpdmxdvbxuagqxztig.supabase.co";
  const pilotMuseum="00000000-0000-0000-0000-000000000001";
  // Production rollout is pinned to the one authorized museum, never all tenants.
  const prodMuseum="a1f597f7-44a2-44b2-9214-93364c2a12ff";
  const prodHost=url==="https://kfokfjngozgcwjpzxcsu.supabase.co";
  const enabled=actor.role==="instituva_support" || (stageHost&&actor.museumId===pilotMuseum)||
    (prodHost&&actor.museumId===prodMuseum);
  if(!enabled)throw Error("NOT_ENABLED");
  // Authenticated RPC executes as the exclusive NOLOGIN read-only SQL role.
  // No service key, database administrator credential, writes or direct table bypass.
  const reader=createRpcReader(client,actor);
  const payload=await req.json().catch(()=>null);
  if(!payload||typeof payload!=="object")throw Error("INVALID_REQUEST");
  const token=(payload as {conversation_context?:{verified_history_token?:unknown}})
   .conversation_context?.verified_history_token;
  // Form labels are query hints, not grants. Dates are rendered in museum-local time.
  const rawMode=(payload as {mode?:unknown}).mode;
  const knownModes=new Set(["auto","product","attendance","finance","collections",
    "inventory","assets","schedules","notifications","payroll","staff"]);
  const mode=typeof rawMode==="string"&&knownModes.has(rawMode)?rawMode:"auto";
  const hints:string[]=[];
  if(mode!=="auto")hints.push("Área de consulta: "+mode);
  const data=payload as Record<string,unknown>;
  if(typeof data.employee_name==="string"&&data.employee_name.length<=120)
    hints.push("Nombre solicitado: "+data.employee_name);
  if(typeof data.day==="string"&&/^20\d\d-\d\d-\d\d$/.test(data.day))
    hints.push("Fecha solicitada: "+data.day);
  if(typeof data.start_day==="string"&&/^20\d\d-\d\d-\d\d$/.test(data.start_day))
    hints.push("Inicio de semana: "+data.start_day);
  if(typeof data.year==="number"&&Number.isInteger(data.year)&&data.year>=2020&&data.year<=2100)
    hints.push("Año indicado: "+data.year);
  const localParts=new Intl.DateTimeFormat("en-US",{timeZone:"America/Puerto_Rico",
    year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
  const find=(key:string)=>localParts.find(v=>v.type===key)?.value||"";
  const localDate=find("year")+"-"+find("month")+"-"+find("day");
  const prompt=String(data.question||"")+
    "\nContexto temporal: hoy es "+localDate+" en Puerto Rico. "+
    "Respeta el calendario lunes-domingo y la zona America/Puerto_Rico."+
    (hints.length?"\nDatos suministrados en el formulario: "+hints.join("; "):"");
  const apiKey=Deno.env.get("OPENAI_API_KEY")||"";
  const secret=Deno.env.get("INSTITUVA_AI_MEMORY_SECRET")||apiKey;
  if(!secret)throw Error("NOT_CONFIGURED");
  const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(
    "instituva-ai-v2-memory-readonly-20261203|"+secret));
  const memoryKey=btoa(String.fromCharCode(...new Uint8Array(hash)))
    .replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
  const {data:commercialRaw}=await client.rpc("instituva_ai_account_context");
  const disclosed=commercialRaw?.commercial_disclosed===true;
  const commercial=commercialRaw&&commercialRaw.read_only===true?{
    read_only:true,language:commercialRaw.language,catalog_version:commercialRaw.catalog_version,
    plans:commercialRaw.plans,commercial_disclosed:disclosed,
    museum_plan_code:disclosed?commercialRaw.museum_plan_code:null,
    museum_status:disclosed?commercialRaw.museum_status:null
  }:null;
  const answer=await answerQuestion({
   question:prompt,
   historyToken:typeof token==="string"?token:null,actor,client,reader,
   apiKey,
   memoryKey,
   membershipSummaryEnabled:stageHost&&actor.role!=="instituva_support"&&Deno.env.get("MEMBERSHIP_AI_SUMMARY_ENABLED")==="true",
   commercial:commercial&&commercial.read_only===true?commercial:null
  });
  // Legacy chatbox staging contract: the already-published UI requires these fields.
  // This adapter changes no records or UI and never claims an operational action.
  const supported=new Set(["product","attendance","finance","collections","inventory",
    "assets","schedules","notifications","payroll","staff"]);
  const responseMode=typeof rawMode==="string"&&supported.has(rawMode)?rawMode:"product";
  const evidence=Object.freeze({...answer.evidence,agent_v2:true,
    ...(responseMode==="attendance"?{domain:"attendance"}:{})});
  return json({...answer,mode:responseMode,diagnostic_contract:"read_only_v1",
    evidence});

 }catch(e){
  const [status,message]=errorStatus(e);
  console.error(JSON.stringify({instituva_ai_v2_status:status})); // No PII or prompts.
  return json({error:message},Number(status));
 }
});
