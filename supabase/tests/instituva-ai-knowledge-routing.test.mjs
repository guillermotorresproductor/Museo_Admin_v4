// Run with Node 22.6+ (TypeScript stripping supported):
// node --experimental-strip-types --test supabase/tests/instituva-ai-knowledge-routing.test.mjs
// Pure local tests: no Supabase URL, credentials or operational records.
import test from "node:test";
import assert from "node:assert/strict";
import {planNaturalQuery,isClearlyExternalQuestion} from "../functions/instituva-ai-assistant/conversational-plan.ts";
import {formatDiagnosticResponse,parseDiagnosticResponse} from "../functions/instituva-ai-assistant/diagnostic-response.ts";
import {explainInstitutionalProcedure, findProductKnowledge, PRODUCT_KNOWLEDGE} from "../functions/instituva-ai-assistant/product-knowledge.ts";
import {findIncidentRunbooks} from "../functions/instituva-ai-assistant/incident-runbooks.ts";
import {requiredPermissionsForMode,assertTenantRows,assertEmployeeTenantRows,assertActiveMuseumProfile} from "../functions/instituva-ai-assistant/tenant-guard.ts";
import {comparisonWindows,compareAuthorizedPayroll,countCurrentCompensation,countPayrollInclusion,describePayrollCoverage} from "../functions/instituva-ai-assistant/payroll-comparison.ts";
import {summarizeCollections} from "../functions/instituva-ai-assistant/collections-summary.ts";
import {summarizeInventory} from "../functions/instituva-ai-assistant/inventory-summary.ts";
import {verifiedAggregateAnswer} from "../functions/instituva-ai-assistant/verified-summary.ts";

const now=new Date("2026-11-26T16:00:00-04:00");
const plan=(question, extras={})=>planNaturalQuery(question,{mode:"auto",...extras},now);
test("general correction permission question uses product knowledge, not private employee rows",()=>{
  assert.equal(plan("¿Por qué Roberto no puede corregir un ponche?").mode,"product");
  assert.equal(plan("¿Quién puede corregir los ponches?").mode,"product");
});
test("a general possibility or procedure question uses institutional knowledge",()=>{
  const samples=[
    "¿Es posible corregir un ponche histórico cuando existe una jornada abierta posterior?",
    "¿Puedo corregir un ponche histórico si queda una jornada abierta posterior?",
    "¿Cómo funciona la conciliación de una factura con un cheque?",
    "¿Cuál es el procedimiento cuando una asignación presupuestaria se solapa?",
    "¿Cómo funciona el historial de una pieza?"
  ];
  for(const question of samples){
    const result=plan(question);
    assert.equal(result.mode,"product",question);
    assert.equal(result.institutional,true,question);
    assert.equal(result.procedure,false,question);
    assert.equal(result.employeeName,null,question);
    assert.equal(result.day,null,question);
  }
  const attendance=explainInstitutionalProcedure(samples[0]);
  assert.ok(attendance);
  assert.match(attendance.text,/jornada abierta posterior/i);
  assert.doesNotMatch(attendance.text,/de qué empleado|indica el nombre/i);
  const mixed=plan("¿Se puede corregir el ponche de Ana hoy?");
  assert.equal(mixed.mode,"attendance");
  assert.equal(mixed.procedure,true);
  assert.equal(mixed.employeeName,"Ana");
  assert.equal(mixed.day,"2026-11-26");
  const budget=plan("¿Cuál es el presupuesto de finanzas?");
  assert.equal(budget.mode,"finance");
  assert.equal(budget.institutional,false);
});
test("date-scoped attendance issue still uses guarded attendance path",()=>{
  assert.equal(plan("¿Por qué Roberto no puede corregir el ponche de ayer?").mode,"attendance");
  assert.equal(plan("¿Qué pasó con el ponche de Ana hoy?").mode,"attendance");
});
test("ordinary financial, collections and inventory questions preserve existing routing",()=>{
  assert.equal(plan("¿Cuál es el presupuesto de finanzas?").mode,"finance");
  assert.equal(plan("¿Cuántas piezas hay en colecciones?").mode,"collections");
  assert.equal(plan("¿Cuántos equipos hay en inventario?").mode,"inventory");
});
test("employee headcount is an authorized aggregate, never a generic product guess",()=>{
  assert.equal(plan("¿Cuántos empleados activos tiene actualmente este museo? Indica el total y la fuente consultada.").mode,"staff");
  assert.equal(plan("¿Cuántas empleadas están registradas en la plantilla?").mode,"staff");
  assert.deepEqual(requiredPermissionsForMode("staff"),["employees.read.all"]);
  assert.equal(plan("¿Cuántos equipos hay en inventario?").mode,"inventory");
  assert.equal(plan("¿Cuántas horas trabajó Ana ayer?").mode,"attendance");
});
test("institutional correction policy is discoverable and flagged unverified",()=>{
  const results=findProductKnowledge("quién tiene permiso para corregir ponches",5);
  assert.ok(results.some(x=>x.id==="attendance-correction-roles"));
  assert.ok(results.filter(x=>x.id==="attendance-correction-roles").every(x=>x.sourceStatus==="historical-unverified"));
});
test("knowledge entries have nonempty unique IDs and source attribution",()=>{
  assert.equal(new Set(PRODUCT_KNOWLEDGE.map(x=>x.id)).size,PRODUCT_KNOWLEDGE.length);
  for(const x of PRODUCT_KNOWLEDGE){
    assert.ok(x.id && x.domain && x.title && x.source && x.statement);
    assert.ok(["reviewed-main","historical-unverified","proposed-unimplemented","discarded"].includes(x.sourceStatus ?? "historical-unverified"));
  }
});
test("runbooks only propose manual verifications, not executed actions",()=>{
  const guides=findIncidentRunbooks("jornada abierta sin ponche");
  assert.ok(guides.length>=1);
  for(const guide of guides){
    assert.ok(guide.verify.length && guide.safeActions.length && guide.uncertainty);
    assert.ok(guide.source && guide.commit);
  }
});

const museumA="00000000-0000-0000-0000-000000000001";
const museumB="00000000-0000-0000-0000-000000000002";
const employeeA="00000000-0000-0000-0000-000000000011";
const employeeB="00000000-0000-0000-0000-000000000022";
test("cross-museum synthetic evidence fails closed, including mixed batches",()=>{
  const mixed=[{museum_id:museumA},{museum_id:museumB}];
  assert.throws(()=>assertTenantRows(mixed,museumA),/FORBIDDEN/);
  assert.throws(()=>assertEmployeeTenantRows([{museum_id:museumA,employee_id:employeeB}],museumA,employeeA),/FORBIDDEN/);
  assert.deepEqual(assertEmployeeTenantRows([{museum_id:museumA,employee_id:employeeA}],museumA,employeeA),[{museum_id:museumA,employee_id:employeeA}]);
});
test("inactive, mismatched or malformed caller profile does not resolve tenant",()=>{
  assert.throws(()=>assertActiveMuseumProfile({id:employeeA,museum_id:museumB,status:"inactive"},employeeA),/FORBIDDEN/);
  assert.throws(()=>assertActiveMuseumProfile({id:employeeB,museum_id:museumA,status:"active"},employeeA),/FORBIDDEN/);
  assert.equal(assertActiveMuseumProfile({id:employeeA,museum_id:museumA,status:"active"},employeeA),museumA);
});
test("read permissions never broaden cross-domain access",()=>{
  assert.deepEqual(requiredPermissionsForMode("product"),[]);
  assert.deepEqual(requiredPermissionsForMode("attendance"),["attendance.history.read","finance.read"]);
  assert.deepEqual(requiredPermissionsForMode("assets"),["collections.read","modules.inventory.read"]);
  assert.throws(()=>requiredPermissionsForMode("unknown"),/FORBIDDEN/);
});

test("brief verified answers have no obligatory report, hypotheses or disclaimers",()=>{
  const data=parseDiagnosticResponse(JSON.stringify({
    resumen:"El inventario tiene 12 equipos registrados.",
    hipotesis:[],verificaciones:[],recomendaciones_manuales:[],limitaciones:[]
  }));
  assert.equal(formatDiagnosticResponse(data),"El inventario tiene 12 equipos registrados.");
});
test("important uncertainty is still shown when relevant",()=>{
  const data=parseDiagnosticResponse(JSON.stringify({
    resumen:"Hay 2 alertas activas.",
    hipotesis:[],verificaciones:["Cotejar la fecha de las alertas."],
    recomendaciones_manuales:[],limitaciones:["El conteo no demuestra la causa."]
  }));
  const answer=formatDiagnosticResponse(data);
  assert.match(answer,/Hay 2 alertas activas/);
  assert.match(answer,/Qué comprobar/);
  assert.match(answer,/El conteo no demuestra la causa/);
  assert.doesNotMatch(answer,/DIAGNÓSTICO PRELIMINAR|Orientación de solo lectura/);
});

test("brief follow-ups retain only the previous domain; explicit subjects switch domains",()=>{
  assert.equal(plan("¿Y cuántos hay?",{conversation_context:{mode:"inventory"}}).mode,"inventory");
  assert.equal(plan("¿Y cuánto queda?",{conversation_context:{mode:"finance"}}).mode,"finance");
  assert.equal(plan("¿Y en colecciones?",{conversation_context:{mode:"finance"}}).mode,"collections");
  assert.equal(plan("Explícame la seguridad de INSTITUVA",{conversation_context:{mode:"attendance",employee_name:"Roberto"}}).mode,"product");
  assert.equal(plan("¿Y las incidencias?",{conversation_context:{mode:"attendance",employee_name:"Roberto"}}).mode,"attendance");
  assert.equal(plan("¿Y cuánto queda?",{conversation_context:{mode:"finance",employee_name:"Otro"}}).mode,"product");
});
test("clearly personal requests do not use the institutional assistant",()=>{
  assert.equal(isClearlyExternalQuestion("¿Qué restaurantes recomiendas?"),true);
  assert.equal(isClearlyExternalQuestion("¿Qué tiempo hará?"),false); // fail-safe ambiguity: no false denial
  assert.equal(isClearlyExternalQuestion("¿Cuál es el pronóstico del tiempo?"),true);
  assert.equal(isClearlyExternalQuestion("¿Cómo reparar mi automóvil?"),true);
  assert.equal(isClearlyExternalQuestion("¿Cómo gestionar el inventario del museo?"),false);
  assert.equal(isClearlyExternalQuestion("¿Qué permisos hay en INSTITUVA?"),false);
});

test("payroll comparison is routed separately from attendance and budget",()=>{
  assert.equal(plan("¿Por qué la nómina de Roberto es mayor esta semana?").mode,"payroll");
  assert.equal(plan("¿Es mayor la nómina de Roberto Díaz esta semana?").employeeName,"Roberto Díaz");
  assert.equal(plan("¿Cuál es la nómina presupuestada?").mode,"finance");
  assert.equal(plan("¿Qué diferencia hay en el presupuesto de finanzas?").mode,"finance");
  assert.equal(plan("¿Cómo se calcula la nómina?").mode,"product");
  assert.equal(plan("¿Y la diferencia?",{conversation_context:{mode:"payroll",employee_name:"Roberto Díaz"}}).mode,"payroll");
  assert.equal(plan("¿Y la diferencia?",{conversation_context:{mode:"payroll",employee_name:"Roberto Díaz"}}).employeeName,"Roberto Díaz");
  assert.equal(plan("¿Y la diferencia?",{conversation_context:{mode:"payroll",employee_name:"Roberto Díaz",employee_id:"malicious"}}).mode,"product");
});
test("a collective payroll count is not an individual attendance lookup",()=>{
  const asked="¿Cuántos empleados hay en nómina en el museo?";
  const fresh=plan(asked);
  assert.equal(fresh.mode,"staff");
  assert.equal(fresh.payrollHeadcount,true);
  assert.equal(fresh.collective,true);
  assert.equal(fresh.employeeName,null);
  assert.equal(fresh.day,null);
  assert.equal(fresh.purpose,null);
  const attendanceContext={mode:"attendance",employee_name:"Ana",day:"2026-11-27",purpose:"attendance"};
  const corrected=plan("No, no es asistencia. ¿Cuántos empleados hay en nómina en el museo?",{conversation_context:attendanceContext});
  assert.equal(corrected.mode,"staff");
  assert.equal(corrected.payrollHeadcount,true);
  assert.equal(corrected.employeeName,null);
  assert.equal(corrected.day,null);
  assert.equal(corrected.purpose,null);
  const denied=plan("No es asistencia",{conversation_context:attendanceContext});
  assert.equal(denied.mode,"product");
  assert.equal(denied.employeeName,null);
  assert.equal(denied.day,null);
  const hours=plan("¿Cuántas horas trabajó Ana ayer?");
  assert.equal(hours.mode,"attendance");
  assert.equal(hours.payrollHeadcount,false);
  assert.equal(hours.employeeName,"Ana");
  const comparison=plan("¿Por qué la nómina de Roberto es mayor esta semana?");
  assert.equal(comparison.mode,"payroll");
  assert.equal(comparison.payrollHeadcount,false);
  const active=plan("¿Cuántos empleados activos tiene actualmente este museo?");
  assert.equal(active.mode,"staff");
  assert.equal(active.payrollHeadcount,false);
  const absent=plan("¿Cuántos empleados faltaron hoy?");
  assert.equal(absent.mode,"attendance");
  assert.equal(absent.collective,true);
  assert.equal(absent.employeeName,null);
});
test("payroll coverage counts stay separate and are not invented",()=>{
  const museum="11111111-1111-4111-8111-111111111111";
  const ana="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  const leo="bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
  assert.equal(countCurrentCompensation([
    {museum_id:museum,employee_id:ana,compensation_type:"unconfigured",effective_from:"2026-01-01"},
    {museum_id:museum,employee_id:ana,compensation_type:"hourly",effective_from:"2026-06-01",hourly_rate:15},
    {museum_id:museum,employee_id:leo,compensation_type:"salary",effective_from:"2026-12-01"}
  ],museum,"2026-11-28"),1);
  assert.equal(countPayrollInclusion({employees:[{employee_id:ana},{employee_id:leo}]}),2);
  assert.throws(()=>countPayrollInclusion({employees:[{employee_id:ana},{employee_id:ana}]}),/UPSTREAM_FAILURE/);
  const text=describePayrollCoverage({
    active:4,registered:5,
    compensation:{state:"read",count:3},
    included:{state:"read",count:2},
    period:{from:"2026-11-23",to:"2026-11-28"}
  });
  assert.match(text,/4 empleados activos de 5/);
  assert.match(text,/3 empleados tienen una compensación/);
  assert.match(text,/2 empleados están incluidos/);
  assert.match(text,/no es un pago efectuado/);
  assert.match(text,/conteo de asistencia/);
  const withheld=describePayrollCoverage({
    active:4,registered:5,compensation:{state:"no_permission"},included:{state:"unavailable"},
    period:{from:"2026-11-23",to:"2026-11-28"}
  });
  assert.match(withheld,/4 empleados activos de 5/);
  assert.match(withheld,/No consulté la compensación vigente/);
  assert.match(withheld,/No uso la asistencia como sustituto/);
  assert.doesNotMatch(withheld,/0 empleados están incluidos/);
});
test("payroll requires independent authorized compensation, finance and attendance grants",()=>{
  assert.deepEqual(requiredPermissionsForMode("payroll"),["attendance.history.read","finance.read","compensation.read"]);
});
test("Puerto Rico week comparison never includes future days",()=>{
  const windows=comparisonWindows(new Date("2026-11-27T18:00:00Z"));
  assert.deepEqual(windows,{
    current:{from:"2026-11-23",to:"2026-11-27"},
    previous:{from:"2026-11-16",to:"2026-11-22"},partial:true
  });
  const sunday=comparisonWindows(new Date("2026-11-29T18:00:00Z"));
  assert.equal(sunday.current.to,"2026-11-29");
  assert.equal(sunday.partial,false);
});
test("comparison uses only explicitly selected employee's authorized result",()=>{
  const w=comparisonWindows(new Date("2026-11-27T18:00:00Z"));
  const employee="00000000-0000-0000-0000-000000000011";
  const other="00000000-0000-0000-0000-000000000022";
  const row=(id,amount,minutes,approved=0)=>({
    employee_id:id,name:"Nombre de prueba",compensation_type:"hourly",
    actual_amount:amount,worked_minutes:minutes,payable_minutes:minutes,
    approved_minutes:approved,state:"CALCULADA",days:[]
  });
  const result=compareAuthorizedPayroll(
    {employees:[row(other,500000,1000),row(employee,300,480,60)]},
    {employees:[row(employee,200,420,0),row(other,999999,900)]},
    employee,"Empleado de Prueba",w
  );
  assert.equal(result.evidence.difference,100);
  assert.equal(result.evidence.current_approved_minutes,60);
  assert.match(result.answer,/\$300/);
  assert.doesNotMatch(result.answer,/500000|999999|Nombre de prueba/);
  assert.match(result.answer,/semana actual aún está en curso/);
});
test("payroll snapshots fail closed on duplicates, malformed rates or wrong employee",()=>{
  const w=comparisonWindows(new Date("2026-11-27T18:00:00Z"));
  const id="00000000-0000-0000-0000-000000000011";
  const valid={employee_id:id,name:"Prueba",compensation_type:"hourly",
    actual_amount:200,worked_minutes:480,payable_minutes:480,
    approved_minutes:0,state:"CALCULADA",days:[]};
  assert.throws(()=>compareAuthorizedPayroll({employees:[valid,valid]},
    {employees:[valid]},id,"Empleado de Prueba",w),/UPSTREAM_FAILURE/);
  assert.throws(()=>compareAuthorizedPayroll({employees:[{...valid,actual_amount:Infinity}]},
    {employees:[valid]},id,"Empleado de Prueba",w),/UPSTREAM_FAILURE/);
  const missing=compareAuthorizedPayroll({employees:[]},{employees:[]},id,"Empleado de Prueba",w);
  assert.equal(missing.evidence.comparison_available,false);
  assert.doesNotMatch(missing.answer,/\$0/);
});
test("salary compensation is never misrepresented as weekly wage",()=>{
  const w=comparisonWindows(new Date("2026-11-27T18:00:00Z"));
  const id="00000000-0000-0000-0000-000000000011";
  const row={employee_id:id,name:"Prueba",compensation_type:"salary",
    actual_amount:0,worked_minutes:480,payable_minutes:480,approved_minutes:0,
    state:"PERIODO PARCIAL",days:[]};
  const out=compareAuthorizedPayroll({employees:[row]},{employees:[row]},id,"Empleado de Prueba",w);
  assert.equal(out.evidence.comparison_available,false);
  assert.match(out.answer,/salario mensual/);
});

test("cross-module payroll explains authorized daily statuses without leaking shift or rate",()=>{
  const windows=comparisonWindows(new Date("2026-11-27T18:00:00Z"));
  const id="00000000-0000-0000-0000-000000000011";
  const row=(amount,worked,approved,days)=>({
    employee_id:id,name:"Nombre privado",compensation_type:"hourly",
    actual_amount:amount,worked_minutes:worked,payable_minutes:worked,
    approved_minutes:approved,state:"CALCULADA",days
  });
  const current=row(375,980,60,[
    {shift_date:"2026-11-23",state:"COMPLETA",worked_minutes:480,
      approved_minutes:60,amount:185,hourly_rate:99999,notes:"Secreto"},
    {shift_date:"2026-11-24",state:"PENDIENTE DE CORRECCIÓN",
      worked_minutes:0,approved_minutes:0,amount:0,shift_id:"secret-id"},
    {shift_date:"2026-11-25",state:"COMPLETA",
      worked_minutes:500,approved_minutes:0,amount:190}
  ]);
  const past=row(310,900,0,[
    {shift_date:"2026-11-16",state:"COMPLETA",
      worked_minutes:450,approved_minutes:0,amount:155},
    {shift_date:"2026-11-17",state:"COMPLETA",
      worked_minutes:450,approved_minutes:0,amount:155}
  ]);
  const result=compareAuthorizedPayroll({employees:[current]},
    {employees:[past]},id,"Empleado de Prueba",windows);
  assert.equal(result.evidence.difference,65);
  assert.equal(result.evidence.current_exception_days,1);
  assert.equal(result.evidence.current_days,3);
  assert.match(result.answer,/PENDIENTE DE CORRECCIÓN: 1/);
  assert.match(result.answer,/Jornadas con minutos adicionales aprobados: 1 frente a 0/);
  assert.doesNotMatch(JSON.stringify(result),/Secreto|secret-id|99999|Nombre privado/);
  assert.match(result.answer,/no demuestran por sí solas su causa/);
});
test("daily payroll comparisons fail closed on malformed or out-of-period records",()=>{
  const windows=comparisonWindows(new Date("2026-11-27T18:00:00Z"));
  const id="00000000-0000-0000-0000-000000000011";
  const row=(days)=>({employee_id:id,name:"Prueba",compensation_type:"hourly",
    actual_amount:100,worked_minutes:480,payable_minutes:480,
    approved_minutes:0,state:"CALCULADA",days});
  const previous=row([{shift_date:"2026-11-16",state:"COMPLETA",
    worked_minutes:480,approved_minutes:0,amount:100}]);
  for(const bad of [
    {shift_date:"2026-11-28",state:"COMPLETA",worked_minutes:480,approved_minutes:0,amount:100},
    {shift_date:"2026-11-24",state:"DESCONOCIDO",worked_minutes:480,approved_minutes:0,amount:100},
    {shift_date:"2026-11-24",state:"COMPLETA",worked_minutes:480,approved_minutes:-1,amount:100}
  ]){
    assert.throws(()=>compareAuthorizedPayroll({employees:[row([bad])]},
      {employees:[previous]},id,"Empleado de Prueba",windows),/UPSTREAM_FAILURE/);
  }
});

test("cross-module aggregate inventory and collections remain independent",()=>{
 const museum=museumA;
 const pieces=[
  {id:"c1",museum_id:museum,status:"ingreso"},
  {id:"c2",museum_id:museum,status:"catalogada"}
 ];
 const photos=[{museum_id:museum,item_id:"c1"}];
 const history=[{museum_id:museum,item_id:"c1"}];
 const collections=summarizeCollections(pieces,photos,history,museum);
 const inventory=summarizeInventory([
  {id:"i1",museum_id:museum,record_type:"equipo",status:"activo",quantity:4,archived_at:null},
  {id:"i2",museum_id:museum,record_type:"equipo",status:"archivado",quantity:1,archived_at:"2026-11-01"}
 ],museum,1);
 assert.equal(collections.item_count,2);
 assert.equal(collections.items_without_photos,1);
 assert.equal(collections.items_without_history,1);
 assert.equal(inventory.record_count,2);
 assert.equal(inventory.quantity_total,5);
 assert.equal(inventory.archived_records,1);
 assert.equal(inventory.missing_photo_records,1);
 assert.notEqual(collections.item_count,inventory.quantity_total);
});
test("cross-module synthetic records never cross museum boundaries",()=>{
 const items=[{id:"c1",museum_id:museumA,status:"catalogada"}];
 assert.throws(()=>summarizeCollections(items,[{museum_id:museumB,item_id:"c1"}],[],museumA),/FORBIDDEN/);
 assert.throws(()=>summarizeInventory([{id:"i1",museum_id:museumB,
   record_type:"equipo",status:"activo",quantity:1,archived_at:null}],museumA,0),/FORBIDDEN/);
 assert.throws(()=>summarizeInventory([{id:"i1",museum_id:museumA,
   record_type:"equipo",status:"activo",quantity:1,archived_at:null}],museumA,2),/UPSTREAM_FAILURE/);
});
test("combined assets route requires both independent module permissions",()=>{
 assert.equal(plan("¿Qué diferencias hay entre colecciones e inventario?").mode,"assets");
 assert.deepEqual(requiredPermissionsForMode("assets"),["collections.read","modules.inventory.read"]);
});

test("employee-name clarification resumes guarded payroll or attendance investigation",()=>{
  assert.equal(plan("Roberto Díaz",{conversation_context:{mode:"payroll"}}).mode,"payroll");
  assert.equal(plan("Roberto Díaz",{conversation_context:{mode:"payroll"}}).employeeName,"Roberto Díaz");
  assert.equal(plan("Roberto Díaz",{conversation_context:{mode:"attendance",day:"2026-11-26"}}).mode,"attendance");
  assert.equal(plan("Roberto Díaz",{conversation_context:{mode:"attendance",day:"2026-11-26"}}).day,"2026-11-26");
  assert.equal(plan("Roberto Díaz",{conversation_context:{mode:"finance"}}).mode,"product");
  assert.equal(plan("Roberto Díaz").mode,"product");
});
test("natural short follow-ups retain only a validated domain",()=>{
  for(const prompt of ["¿Qué debo revisar?","¿Puedes explicar esa diferencia?","¿Qué significa eso?","¿Por qué ocurrió?","¿Qué recomiendas?"]){
    assert.equal(plan(prompt,{conversation_context:{mode:"assets"}}).mode,"assets",prompt);
  }
  assert.equal(plan("¿Y en inventario?",{conversation_context:{mode:"assets"}}).mode,"inventory");
  assert.equal(plan("¿Y en finanzas?",{conversation_context:{mode:"assets"}}).mode,"finance");
  assert.equal(plan("¿Qué debo revisar?",{conversation_context:{mode:"attendance",employee_name:"Roberto",employee_id:"forged"}}).mode,"product");
  assert.equal(plan("¿Qué debo revisar?").mode,"product");
  assert.equal(plan("Revisemos el procedimiento general de control de inventario y su documentación institucional sin datos de personas",{conversation_context:{mode:"payroll",employee_name:"Roberto Díaz"}}).mode,"inventory");
});


test("simple verified finance questions report exact arithmetic and full visible record count",()=>{
  const snapshot={year:2026,record_count:648,income:746300,expense:576790.04,balance:169509.96};
  const answer=verifiedAggregateAnswer("finance","¿Cuáles son los ingresos y gastos presupuestados?",snapshot);
  assert.match(answer.answer,/\$746,300\.00/);
  assert.match(answer.answer,/\$576,790\.04/);
  assert.match(answer.answer,/\$169,509\.96/);
  assert.match(answer.answer,/648 registros presupuestarios/);
  assert.match(answer.answer,/no equivale a pagos o cobros/);
  assert.equal(verifiedAggregateAnswer("finance","¿Por qué un cheque parece duplicado?",snapshot),null);
  assert.throws(()=>verifiedAggregateAnswer("finance","¿Cuál es el balance?",{...snapshot,record_count:-1}),/UPSTREAM_FAILURE/);
  assert.throws(()=>verifiedAggregateAnswer("finance","¿Cuál es el balance?",{...snapshot,balance:1}),/UPSTREAM_FAILURE/);
});
test("inventory and collections simple totals are exact, without claiming a physical inspection",()=>{
  const inv=verifiedAggregateAnswer("inventory","¿Cuántos artículos en inventario?",{record_count:1,quantity_total:1,archived_records:0});
  assert.match(inv.answer,/1 artículos registrados/);
  assert.match(inv.answer,/no una inspección física/);
  const coll=verifiedAggregateAnswer("collections","¿Cuántas piezas hay en colecciones?",{item_count:0,photo_count:0,history_count:0});
  assert.match(coll.answer,/0 piezas registradas/);
  assert.equal(verifiedAggregateAnswer("inventory","¿Por qué este equipo no tiene foto?",{record_count:1,quantity_total:1,archived_records:0}),null);
});
test("finance follow-up retains only bounded year, never a financial snapshot or another museum",()=>{
  const ctx={mode:"finance",year:2026};
  assert.equal(plan("¿Y cuál es el balance resultante?",{conversation_context:ctx}).mode,"finance");
  assert.equal(plan("¿Y cuál es el balance resultante?",{conversation_context:ctx}).financeYear,2026);
  assert.equal(plan("¿Y cuál es el balance resultante?",{conversation_context:{...ctx,totals:{private:1}}}).financeYear,null);
  assert.equal(plan("¿Y cuál es el balance resultante?",{conversation_context:{mode:"finance",year:2200}}).financeYear,null);
  assert.equal(plan("¿Y en colecciones?",{conversation_context:ctx}).mode,"collections");
  assert.equal(plan("¿Y en colecciones?",{conversation_context:ctx}).financeYear,null);
});


test("finance follow-up answers ONLY verified record coverage, without repeating budget",()=>{
  const snap={year:2026,record_count:648,income:746300,expense:576790.04,balance:169509.96};
  for(const question of [
    "¿Y cuántos registros respaldan ese cálculo?",
    "¿Cuántas celdas fueron consultadas?"
  ]){
    const reply=verifiedAggregateAnswer("finance",question,snap);
    assert.match(reply.answer,/648 registros presupuestarios de 2026/);
    assert.match(reply.answer,/finance_records y finance_budget_lines/);
    assert.doesNotMatch(reply.answer,/\$746,300|\$576,790|\$169,509/);
  }
  const original=verifiedAggregateAnswer("finance","¿Y cuál es el balance resultante?",snap);
  assert.match(original.answer,/\$169,509\.96/);
  assert.throws(()=>verifiedAggregateAnswer("finance","¿Y cuántos registros?",{...snap,record_count:-1}),/UPSTREAM_FAILURE/);
  assert.equal(verifiedAggregateAnswer("finance","¿Por qué los registros no cuadran?",snap),null);
  assert.equal(plan("¿Y cuántos registros respaldan ese cálculo?",{conversation_context:{mode:"finance",year:2026}}).mode,"finance");
});

test("payroll identifies reconciled weekday contributions without inventing causes",()=>{
 const w=comparisonWindows(new Date("2026-11-27T18:00:00Z"));
 const id="00000000-0000-0000-0000-000000000011";
 const day=(shift_date,amount)=>({shift_date,state:"COMPLETA",worked_minutes:480,approved_minutes:0,amount});
 const row=(actual_amount,days)=>({employee_id:id,name:"Prueba",compensation_type:"hourly",actual_amount,worked_minutes:960,payable_minutes:960,approved_minutes:0,state:"CALCULADA",days});
 const current=row(300,[day("2026-11-23",150),day("2026-11-24",150)]);
 const previous=row(250,[day("2026-11-16",100),day("2026-11-17",150)]);
 const result=compareAuthorizedPayroll({employees:[current]},{employees:[previous]},id,"Empleado de Prueba",w);
 assert.equal(result.evidence.daily_amounts_reconciled,true);
 assert.deepEqual(result.evidence.daily_amount_differences,[{day:"lunes",amount:50}]);
 assert.match(result.answer,/lunes/);
 assert.match(result.answer,/no demuestran por sí solas su causa/);
 const missing=compareAuthorizedPayroll({employees:[{...current,actual_amount:301}]},{employees:[previous]},id,"Empleado de Prueba",w);
 assert.equal(missing.evidence.daily_amounts_reconciled,false);
 assert.deepEqual(missing.evidence.daily_amount_differences,[]);
 assert.match(missing.answer,/no puedo atribuir/);
});

test("curated operational knowledge is source-pinned and reusable without museum records",()=>{
 const ids=["finance-reconciliation-lifecycle","finance-budget-versus-actual","attendance-real-overlap","payroll-assignment-overlap","collections-preserve-history"];
 for(const id of ids){
   const item=PRODUCT_KNOWLEDGE.find(x=>x.id===id);
   assert.ok(item,id);
   assert.equal(item.sourceStatus,"reviewed-main");
   assert.match(item.sourceCommit,/^[a-f0-9]{40}$/);
   assert.doesNotMatch(item.statement,/@|https?:|\$\s*\d|museum_id\s*=/i);
 }
 assert.ok(findProductKnowledge("conciliación factura cheque duplicidad importe liberación").some(x=>x.id==="finance-reconciliation-lifecycle"));
 assert.ok(findProductKnowledge("corrección histórica jornada abierta posterior").some(x=>x.id==="attendance-real-overlap"));
 assert.ok(findProductKnowledge("vigencia asignaciones presupuestarias compensación").some(x=>x.id==="payroll-assignment-overlap"));
 assert.ok(findIncidentRunbooks("RECONCILIATION_AMOUNT_MISMATCH").some(x=>x.id==="reconciliation-duplicate"));
 assert.ok(findIncidentRunbooks("jornada abierta posterior corrección histórica").some(x=>x.id==="historical-punch-overlap"));
 assert.ok(findIncidentRunbooks("EMPLOYEE_PLAZA_OVERLAP").some(x=>x.id==="payroll-budget-assignment-conflict"));
});

test("second institutional expansion is classified, sourced and not a private record",()=>{
 const expected=[
   ["hr-invitation-separate","reviewed-main"],
   ["attendance-exclusion-immutable","reviewed-main"],
   ["attendance-correction-no-self","reviewed-main"],
   ["payroll-extraordinary-not-disbursement","reviewed-main"],
   ["attendance-spec-not-universal","proposed-unimplemented"],
   ["schedules-transactional-publish-rejected","discarded"],
   ["finance-quickbooks-not-current-ledger","discarded"],
   ["collections-lifecycle-not-code","proposed-unimplemented"],
   ["hr-audit-auth-postponed","historical-unverified"],
   ["governance-app-records-temporary","historical-unverified"]
 ];
 assert.equal(PRODUCT_KNOWLEDGE.length,51);
 for(const [id,status] of expected){
   const item=PRODUCT_KNOWLEDGE.find(x=>x.id===id);
   assert.ok(item,id);
   assert.equal(item.sourceStatus,status);
   assert.ok(item.source && item.statement.length>80);
   assert.doesNotMatch(item.statement,/[@]|https?:|\$\s*\d|museo-musica|música de puerto rico|guillermo/i);
 }
 const guides=[
   ["enviar invitación expediente sin cuenta","invitation-not-activation"],
   ["EXCLUSION_ACTIVE","exclusion-blocks-punch"],
   ["horas extraordinarias tiempo adicional aprobado","extraordinary-not-payment"],
   ["publish_schedule_week","transactional-publish-not-installed"]
 ];
 for(const [question,id] of guides){
   const guide=findIncidentRunbooks(question).find(x=>x.id===id);
   assert.ok(guide,id);
   assert.ok(guide.verify.length && guide.safeActions.length && guide.uncertainty);
 }
 assert.ok(findProductKnowledge("invitación expediente cuenta de acceso").some(x=>x.id==="hr-invitation-separate"));
 assert.ok(findProductKnowledge("exclusión activa jornada sin borrar evidencia").some(x=>x.id==="attendance-exclusion-immutable"));
 assert.ok(findProductKnowledge("horas extraordinarias no son un pago efectuado").some(x=>x.id==="payroll-extraordinary-not-disbursement"));
 assert.ok(findIncidentRunbooks("EXCLUSION_ACTIVE").some(x=>x.id==="exclusion-blocks-punch"));
 assert.ok(findIncidentRunbooks("publish_schedule_week").some(x=>x.id==="transactional-publish-not-installed"));
 const discarded=explainInstitutionalProcedure("QuickBooks no es la contabilidad vigente");
 assert.ok(discarded);
 assert.match(discarded.text,/no debe presentarse como procedimiento vigente/);
});
