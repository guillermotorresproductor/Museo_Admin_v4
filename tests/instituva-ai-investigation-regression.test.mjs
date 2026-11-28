import test from "node:test";
import assert from "node:assert/strict";
import {planNaturalQuery} from "../supabase/functions/instituva-ai-assistant/conversational-plan.ts";
import {authorizedPayrollDay} from "../supabase/functions/instituva-ai-assistant/payroll-comparison.ts";
import {explainDayInvestigation} from "../supabase/functions/instituva-ai-assistant/day-investigation.ts";

const now=new Date("2026-11-28T16:00:00Z");
const payrollContext={
  mode:"payroll",
  purpose:"payroll_comparison",
  employee_name:"Nora Ficticia",
  start_day:"2026-11-23",
  end_day:"2026-11-29",
  previous_start:"2026-11-16",
  previous_end:"2026-11-23"
};

test("a Friday incident keeps the payroll investigation instead of general documentation",()=>{
  const plan=planNaturalQuery("¿Qué incidencia hubo el viernes?",{mode:"auto",conversation_context:payrollContext},now);
  assert.equal(plan.mode,"attendance");
  assert.equal(plan.purpose,"payroll_comparison");
  assert.equal(plan.employeeName,"Nora Ficticia");
  assert.equal(plan.day,"2026-11-27");
  assert.equal(plan.range,null);
  assert.equal(plan.attendanceIntent,"incidents");
  const policy=planNaturalQuery("¿Quién tiene permiso para corregir ponches?",{mode:"auto",conversation_context:payrollContext},now);
  assert.equal(policy.mode,"product");
  const previous=planNaturalQuery("¿Y el viernes de la semana pasada?",{mode:"auto",conversation_context:payrollContext},now);
  assert.equal(previous.mode,"attendance");
  assert.equal(previous.purpose,"payroll_comparison");
  assert.equal(previous.employeeName,"Nora Ficticia");
  assert.equal(previous.day,"2026-11-20");
});

test("a complete calendar date is that day, not the whole month",()=>{
  const plan=planNaturalQuery("Solicito los registros del viernes 27 de noviembre de 2026",{mode:"auto"},now);
  assert.equal(plan.mode,"attendance");
  assert.equal(plan.day,"2026-11-27");
  assert.equal(plan.range,null);
  const month=planNaturalQuery("¿Cuántas horas trabajó Roberto en noviembre?",{mode:"auto"},new Date("2026-11-26T20:00:00Z"));
  assert.deepEqual(month.range,{start:"2026-11-01",endExclusive:"2026-11-27"});
});

test("attendance, schedule and the official payroll day are related without using another employee",()=>{
  const selected="00000000-0000-4000-8000-00000000a11a";
  const foreign="00000000-0000-4000-8000-00000000b22b";
  const day=(employee,amount,state)=>({
    employee_id:employee,shift_date:"2026-11-27",state,amount,worked_minutes:amount?480:0,approved_minutes:0
  });
  const payload={employees:[
    {employee_id:foreign,name:"Otra Persona",compensation_type:"hourly",actual_amount:9000,worked_minutes:480,payable_minutes:480,approved_minutes:0,state:"CALCULADA",days:[day(foreign,9000,"COMPLETA")]},
    {employee_id:selected,name:"Nora Ficticia",compensation_type:"hourly",actual_amount:0,worked_minutes:0,payable_minutes:0,approved_minutes:0,state:"CALCULADA",days:[day(selected,0,"PENDIENTE DE CORRECCIÓN")]}
  ]};
  const official=authorizedPayrollDay(payload,selected,"2026-11-27","2026-11-23","2026-11-28");
  assert.equal(official.state,"PENDIENTE DE CORRECCIÓN");
  assert.equal(official.amount,0);
  const explained=explainDayInvestigation({
    employeeName:"Nora Ficticia",
    day:"2026-11-27",
    shifts:[{status:"scheduled",start:"2026-11-27T12:00:00Z",end:"2026-11-27T21:00:00Z"}],
    punchCount:2,
    supersededCount:0,
    activeAlerts:1,
    rejectedAttempts:1,
    scheduledRecords:1,
    dayOffRecords:0,
    dayOffWithPunches:false,
    payroll:official,
    payrollAvailability:"read"
  });
  assert.match(explained.answer,/horario/);
  assert.match(explained.answer,/marcaci[oó]n/);
  assert.match(explained.answer,/PENDIENTE DE CORRECCIÓN/);
  assert.match(explained.answer,/\$0\.00|US\$\s*0\.00/);
  assert.match(explained.answer,/no demuestra|No hay una causa comprobada/i);
  assert.equal(explained.answer.includes("9000"),false);
  assert.equal(explained.answer.includes("Otra Persona"),false);
  assert.ok(explained.next_steps.length>=2);
});
