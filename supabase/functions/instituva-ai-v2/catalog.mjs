// INSTITUVA AI v2 — audited column allowlist. No dynamic schema exposure.
const entry=(columns,permission,module,sensitive=false)=>Object.freeze({
  columns:Object.freeze(columns.split(",")),permission,module,sensitive,
});
const ALL_CATALOG=Object.freeze({
  employees:entry("id,first_name,last_name,department,position,status,access_profile,hire_date","employees.read.all","administration",true),
  attendance_brief_cases:entry("id,employee_name,work_day,pending,details","attendance.history.read",null),
  attendance_edit_report:entry("id,shift_date,employee_name,editor_name,editor_role,editor_user_id,edited_at,event_type,original_time,corrected_time,reason,requester_user_id,interval_change_seconds","attendance.history.read","administration",true),
  attendance_events:entry("id,employee_id,shift_id,event_type,occurred_at,classification,supersedes_event_id","attendance.history.read","administration",true),
  attendance_attempts:entry("id,employee_id,shift_id,requested_event,occurred_at,result,reason_code","attendance.history.read","administration",true),
  attendance_correction_requests:entry("id,employee_id,shift_id,requested_event_type,requested_occurred_at,status,requested_at,decided_at","attendance.history.read","administration",true),
  attendance_exclusions:entry("id,employee_id,shift_id,event_id,scope,action,acted_at","attendance.history.read","administration",true),
  attendance_operational_alerts:entry("id,employee_id,shift_id,alert_date,alert_type,detected_at,status,resolved_at,resolution_type","attendance.history.read","administration",true),
  attendance_overtime_reviews:entry("id,employee_id,shift_id,additional_minutes,status,approved_minutes,decided_at","attendance.history.read","administration",true),
  attendance_schedule_rules:entry("id,employee_id,weekdays,starts_local,ends_local,effective_from,effective_until,shift_type,active","attendance.history.read","administration",true),
  attendance_schedule_exceptions:entry("id,employee_id,exception_date,exception_type,shift_type","attendance.history.read","administration",true),
  employee_shifts:entry("id,employee_id,shift_date,starts_at,ends_at,status,shift_type,expected_lunch_minutes","attendance.history.read","administration",true),
  employee_time_entries:entry("id,employee_id,clock_in,clock_out,excluded_at","attendance.history.read","administration",true),
  employee_leave_requests:entry("id,employee_id,start_date,end_date,leave_type,status","attendance.history.read","administration",true),
  employee_compensation:entry("id,employee_id,compensation_type,hourly_rate,salary_amount,effective_from","compensation.read","administration",true),
  employee_budget_assignments:entry("id,employee_id,budget_line_id,effective_from,effective_until","finance.read","administration",true),
  finance_records:entry("id,record_type,category,concept,month,year,amount","finance.read","administration",true),
  finance_checks:entry("id,payment_type,status,check_date,payee_name,amount,invoice_reference","finance.read","administration",true),
  finance_documents:entry("id,status,vendor_name,invoice_number,invoice_date,total,payment_method","finance.read","administration",true),
  finance_movements:entry("id,occurred_on,amount,description,voided_at","finance.read","administration",true),
  finance_budget_lines:entry("id,record_type,category,name,counts_in_operating_balance","finance.read","administration",true),
  finance_check_invoice_matches:entry("id,check_id,document_id,amount,released_at","finance.read","administration",true),
  inventory_items:entry("id,asset_tag,name,category,quantity,condition,location,status,brand,model,record_type","modules.inventory.read","inventory",true),
  collection_items:entry("id,accession_number,title,category,location,condition,status","collections.read","collections",true),
  collection_history:entry("id,item_id,occurred_at,action,reason","collections.read","collections",true),
  collection_photos:entry("id,item_id,caption,created_at","collections.read","collections",true),
  calendar_events:entry("id,title,calendar_type,event_date,start_time,end_time,status,location","modules.calendar.read","calendar",false),
  maintenance_tasks:entry("id,area,task,task_date,status,record_type","modules.maintenance.read","maintenance",false),
  usher_shifts:entry("id,employee_id,shift_date,starts_at,ends_at,area","modules.ushers.read","ushers",true),
  usher_shift_audit:entry("id,shift_id,action,created_at","modules.ushers.read","ushers",true),
  institutional_announcements:entry("id,title,status,published_at,created_at","modules.announcements.read","announcements",false),
  employee_notifications:entry("id,title,category,read_at,created_at","notifications.read.self",null,true),
  app_records:entry("id,module,record_key,created_at,updated_at","modules.documents.read","documents",true),
});
// These staging-only resources do not exist in MMPR production yet.
// Never advertise a nonexistent table or let the agent query one.
const unavailableInProduction=new Set([
  "attendance_schedule_rules","attendance_schedule_exceptions",
  "usher_shifts","usher_shift_audit","institutional_announcements"
]);
const production=globalThis.Deno?.env?.get("SUPABASE_URL")==="https://kfokfjngozgcwjpzxcsu.supabase.co";
export const CATALOG=Object.freeze(Object.fromEntries(Object.entries(ALL_CATALOG)
  .filter(([table])=>!production||!unavailableInProduction.has(table))));
export const ROLE_CHAT=new Set(["administrador_general","director_ejecutivo","gerente_administrativo","gerente_museografica"]);
export const ROLE_SENSITIVE=new Set(["administrador_general","director_ejecutivo","instituva_support"]);
export function verifyActor(profile,employee,userId){
  if(!profile || profile.id!==userId || !/^[0-9a-f-]{36}$/i.test(profile.museum_id||"") ||
     !["activo","active"].includes(profile.status) || !employee ||
     employee.profile_id!==userId || employee.museum_id!==profile.museum_id ||
     employee.status!=="activo" || !ROLE_CHAT.has(employee.access_profile)) throw Error("FORBIDDEN");
  return Object.freeze({userId,museumId:profile.museum_id,role:employee.access_profile});
}
export function assertCatalogAccess(table,actor){
  if(table==="attendance_edit_report" && !["director_ejecutivo","administrador_general"].includes(actor.role))throw Error("FORBIDDEN");
  const spec=CATALOG[table];
  if(!spec)throw Error("FORBIDDEN");
  if(spec.sensitive&&!ROLE_SENSITIVE.has(actor.role))throw Error("FORBIDDEN");
  return spec;
}
export const TOOLS_ALLOWED=Object.freeze(["consultar_registros","leer_repositorio"]);
