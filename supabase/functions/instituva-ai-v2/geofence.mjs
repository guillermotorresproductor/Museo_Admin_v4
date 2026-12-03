// Return only a derived geofence verdict; no coordinates or raw presence evidence.
import {ROLE_SENSITIVE} from "./catalog.mjs";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function readGeofence(input,actor,client){
 if(!ROLE_SENSITIVE.has(actor.role)||!UUID.test(input?.employee_id||""))
    throw Error("FORBIDDEN");
 const begin=Date.parse(input.from),end=Date.parse(input.until);
 if(typeof input.from!=="string"||typeof input.until!=="string"||
   !Number.isFinite(begin)||!Number.isFinite(end)||
   begin>=end||end-begin>7*86400000)throw Error("INVALID_QUERY");
 const rights=await client.rpc("has_permission",{requested_permission:"attendance.history.read"});
 const module=await client.rpc("module_profile_allows",{module_code:"administration"});
 if(rights.error||rights.data!==true||module.error||module.data!==true)
   throw Error("FORBIDDEN");
 const result=await client.rpc("instituva_ai_geofence",{
  p_employee_id:input.employee_id,p_from:new Date(begin).toISOString(),p_until:new Date(end).toISOString()
 });
 if(result.error)throw Error(result.error.code==="42501"?"FORBIDDEN":"QUERY_FAILED");
 const events=result.data?.events;
 if(!Array.isArray(events)||events.length>50)throw Error("QUERY_FAILED");
 return {status:"ok",events:events.map(x=>({
  occurred_at:String(x.occurred_at),
  requested_event:String(x.requested_event),
  result:String(x.result),
  geofence_status:["dentro","fuera"].includes(x.geofence_status)?
    x.geofence_status:"sin_evidencia_suficiente"
 })),interpretacion:
  "dentro: validación directa de geocerca; fuera: evidencia explícita fuera de radio; sin_evidencia_suficiente: no afirmar dentro ni fuera. No revelar coordenadas.",
  source:"supabase:attendance_attempts:geofence_verdict"};
}
