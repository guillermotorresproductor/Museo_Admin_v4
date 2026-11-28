import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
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

test("a later weekday from the chat replaces the previous day sent by the interface",async()=>{
  const firstQuestion="Solicito los registros del viernes 27 de noviembre de 2026 de Nora Ficticia";
  const followUp="¿Y qué ocurrió el viernes de la semana pasada?";
  const first=planNaturalQuery(firstQuestion,{mode:"auto"},now);
  assert.equal(first.day,"2026-11-27");
  assert.equal(first.employeeName,"Nora Ficticia");
  const serverContext={mode:"attendance",employee_name:first.employeeName,day:first.day,purpose:"attendance"};
  const {JSDOM}=await import("jsdom");
  const dom=new JSDOM(fs.readFileSync("asistente-ia.html","utf8"),{
    url:"https://demo.instituva.com/asistente-ia.html?dock=1",runScripts:"outside-only",pretendToBeVisual:true
  });
  const w=dom.window;
  const requests=[];
  const userId="00000000-0000-4000-8000-0000000000c1";
  const museum="00000000-0000-4000-8000-0000000000c2";
  const grants=["attendance.history.read","finance.read","employees.read.all"];
  try{
    w.getSupabaseSession=()=>({access_token:"synthetic-never-valid",user:{id:userId}});
    w.currentPermissions=new Set(grants);
    w.hasPermission=(permission)=>w.currentPermissions.has(permission);
    w.supabaseSessionKey="synthetic-ai-session";
    w.supabaseUrl="https://example.invalid";
    w.supabasePost=async(path)=>{assert.equal(path,"/rest/v1/rpc/current_user_museum_id");return museum;};
    w.fetchCurrentSupabasePermissions=async()=>[...grants];
    w.supabaseAuthHeaders=async()=>({Authorization:"Bearer synthetic-never-valid","Content-Type":"application/json"});
    w.fetch=async(_url,request)=>{
      requests.push(JSON.parse(request.body));
      return {ok:true,status:200,json:async()=>({
        mode:"attendance",answer:requests.length===1?"Registros del día solicitado.":"Registros del viernes anterior.",
        sources:["attendance_events","employee_shifts"],evidence:{domain:"attendance"},
        read_only:true,actions_executed:false,diagnostic_contract:"read_only_v1",
        conversation_context:serverContext,guide_steps:[]
      })};
    };
    w.eval(fs.readFileSync("js/instituva-ai.js","utf8")+"\nbindInstituvaAi();");
    const ready=async(predicate)=>{
      for(let i=0;i<80;i++){if(predicate())return;await new Promise(resolve=>setTimeout(resolve,10));}
      assert.fail("the assistant form did not become ready");
    };
    await ready(()=>w.document.querySelector('[data-ai-form] button[type="submit"]')?.disabled===false);
    const question=w.document.querySelector('[name="question"]');
    const form=w.document.querySelector("[data-ai-form]");
    question.value=firstQuestion;
    form.dispatchEvent(new w.Event("submit",{bubbles:true,cancelable:true}));
    await ready(()=>requests.length===1);
    assert.equal(requests[0].conversation_context,undefined);
    question.value=followUp;
    form.dispatchEvent(new w.Event("submit",{bubbles:true,cancelable:true}));
    await ready(()=>requests.length===2);
    assert.equal(requests[1].question,followUp);
    assert.equal(requests[1].mode,"auto");
    assert.deepEqual(requests[1].conversation_context,serverContext);
    const planned=planNaturalQuery(requests[1].question,{mode:requests[1].mode,conversation_context:requests[1].conversation_context},now);
    assert.equal(planned.mode,"attendance");
    assert.equal(planned.employeeName,"Nora Ficticia");
    assert.equal(planned.day,"2026-11-20");
    assert.notEqual(planned.day,requests[1].conversation_context.day);
  }finally{dom.window.close();}
});

test("a recommendation continues the open investigation instead of general documentation",()=>{
  const context={
    mode:"attendance",purpose:"payroll_comparison",employee_name:"Nora Ficticia",day:"2026-11-27",
    start_day:"2026-11-23",end_day:"2026-11-29",previous_start:"2026-11-16",previous_end:"2026-11-23"
  };
  for(const question of [
    "¿Qué recomiendas para resolverlo?",
    "¿Cuál es la causa y cómo se resuelve?",
    "¿Qué debo hacer ahora?"
  ]){
    const plan=planNaturalQuery(question,{mode:"auto",conversation_context:context},now);
    assert.equal(plan.mode,"attendance");
    assert.equal(plan.reasoning,true);
    assert.equal(plan.employeeName,"Nora Ficticia");
    assert.equal(plan.day,"2026-11-27");
    assert.equal(plan.purpose,"payroll_comparison");
    assert.deepEqual(plan.period,{start:"2026-11-23",endExclusive:"2026-11-29"});
    assert.equal(plan.range,null);
  }
  const policy=planNaturalQuery("¿Quién tiene permiso para corregir ponches?",{mode:"auto",conversation_context:context},now);
  assert.equal(policy.mode,"product");
  assert.equal(policy.reasoning,false);
  const finance=planNaturalQuery("¿Qué solución propones?",{mode:"auto",conversation_context:{mode:"finance",year:2026}},now);
  assert.equal(finance.mode,"finance");
  assert.equal(finance.financeYear,2026);
  assert.equal(finance.reasoning,true);
  const collections=planNaturalQuery("¿Por qué ocurrió y qué recomiendas?",{mode:"auto",conversation_context:{mode:"collections"}},now);
  assert.equal(collections.mode,"collections");
  assert.equal(collections.reasoning,true);
  const cold=planNaturalQuery("¿Qué recomiendas para resolverlo?",{mode:"auto"},now);
  assert.equal(cold.mode,"product");
  const advice=explainDayInvestigation({
    employeeName:"Nora Ficticia",day:"2026-11-27",
    shifts:[{status:"published",start:"2026-11-27T12:00:00Z",end:"2026-11-27T21:00:00Z"}],
    punchCount:2,supersededCount:0,activeAlerts:0,rejectedAttempts:0,
    scheduledRecords:1,dayOffRecords:0,dayOffWithPunches:false,
    payroll:{state:"PENDIENTE DE CORRECCIÓN",amount:0,workedMinutes:0,approvedMinutes:0},
    payrollAvailability:"read",focus:"reasoning"
  });
  assert.match(advice.answer,/Para resolverlo/);
  assert.match(advice.answer,/PENDIENTE DE CORRECCIÓN/);
  assert.ok(advice.answer.indexOf("Para resolverlo")<advice.answer.indexOf("PENDIENTE DE CORRECCIÓN"));
  assert.equal(advice.answer.includes("9000"),false);
});
