// INSTITUVA AI v2 — audited column allowlist. No dynamic schema exposure.
const entry=(columns,permission,module,sensitive=false)=>Object.freeze({
  columns:Object.freeze(columns.split(",")),permission,module,sensitive,
});
export const CATALOG=Object.freeze({
  employees:entry("id,first_name,last_name,department,position,status,attendance_required","employees.read.all","administration",true),
  attendance_events:entry("id,employee_id,shift_id,event_type,occurred_at,supersedes_event_id","attendance.history.read","administration",true),
  employee_shifts:entry("id,employee_id,shift_date,starts_at,ends_at,status,shift_type","time.read.all","administration",true),
  employee_time_entries:entry("id,employee_id,clock_in,clock_out,excluded_at","time.read.all","administration",true),
  employee_leave_requests:entry("id,employee_id,start_date,end_date,leave_type,status","time.read.all","administration",true),
  employee_compensation:entry("id,employee_id,compensation_type,hourly_rate,salary_amount,effective_from","compensation.read","administration",true),
  finance_records:entry("id,record_type,category,concept,month,year,amount","finance.read","administration",true),
  finance_checks:entry("id,payment_type,status,check_date,payee_name,amount","finance.read","administration",true),
  finance_documents:entry("id,status,vendor_name,invoice_number,invoice_date,total","finance.read","administration",true),
  finance_movements:entry("id,occurred_on,amount,description,voided_at","finance.read","administration",true),
  inventory_items:entry("id,asset_tag,name,category,quantity,condition,location,status","modules.inventory.read","inventory",true),
  collection_items:entry("id,accession_number,title,category,location,condition,status","collections.read","collections",false),
  collection_accessions:entry("id,collection_item_id,file_number,modality,status,ownership_status,custody_status","collections.read","collections",false),
  calendar_events:entry("id,title,calendar_type,event_date,start_time,end_time,status","time.read.all",null,false),
  maintenance_tasks:entry("id,area,task,task_date,status,record_type","time.read.all","administration",false),
});
export const ROLE_CHAT=new Set(["administrador_general","director_ejecutivo","gerente_administrativo","gerente_museografica"]);
export const ROLE_SENSITIVE=new Set(["administrador_general","director_ejecutivo"]);
export function verifyActor(profile,employee,userId){
  if(!profile || profile.id!==userId || !/^[0-9a-f-]{36}$/i.test(profile.museum_id||"") ||
     !["activo","active"].includes(profile.status) || !employee ||
     employee.profile_id!==userId || employee.museum_id!==profile.museum_id ||
     employee.status!=="activo" || !ROLE_CHAT.has(employee.access_profile)) throw Error("FORBIDDEN");
  return Object.freeze({userId,museumId:profile.museum_id,role:employee.access_profile});
}
export function assertCatalogAccess(table,actor){
  const spec=CATALOG[table];
  if(!spec)throw Error("FORBIDDEN");
  if(spec.sensitive&&!ROLE_SENSITIVE.has(actor.role))throw Error("FORBIDDEN");
  return spec;
}
export const TOOLS_ALLOWED=Object.freeze(["consultar_registros","leer_repositorio"]);
