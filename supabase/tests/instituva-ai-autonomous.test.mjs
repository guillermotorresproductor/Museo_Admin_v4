// node --experimental-strip-types --test supabase/tests/instituva-ai-autonomous.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {planNaturalQuery} from "../functions/instituva-ai-assistant/conversational-plan.ts";
import {assertRequiredModel,responsesBody} from "../functions/instituva-ai-assistant/model-policy.ts";
import {authorizeInvestigation,applyInvestigation,buildComprehensionRequest,parseSemanticProposal} from "../functions/instituva-ai-assistant/semantic-comprehension.ts";
import {buildWebConsultation,externalFinding,sanitizePublicQuestion} from "../functions/instituva-ai-assistant/web-consult.ts";
import {proposeKnowledge,separateCatalogs} from "../functions/instituva-ai-assistant/knowledge-proposals.ts";
import {PRODUCT_KNOWLEDGE} from "../functions/instituva-ai-assistant/product-knowledge.ts";
import {findIncidentRunbooks} from "../functions/instituva-ai-assistant/incident-runbooks.ts";

const now=new Date("2026-11-28T16:00:00-04:00");
const plan=(question,extras={})=>planNaturalQuery(question,{mode:"auto",...extras},now);
const grants=new Set(["employees.read.all","compensation.read","attendance.history.read","finance.read","collections.read","modules.inventory.read","time.read.all","notifications.read.self"]);
const proposal=(overrides)=>({
  intent:"quantity",tools:["collections_summary"],complexity:"low",needs_web:false,
  public_question:"",abandon_prior:false,knowledge_statement:"",knowledge_source:"",
  knowledge_scope:"none",knowledge_limits:"",...overrides
});

test("the required model cannot be replaced by a lower one",()=>{
  assert.equal(responsesBody({
    effort:"low",maxOutputTokens:400,instructions:"clasifica",
    input:[{role:"user",content:[{type:"input_text",text:"hola museo"}]}]
  }).model,"gpt-6.2-sol");
  assert.equal("temperature" in responsesBody({
    effort:"medium",maxOutputTokens:900,instructions:"responde",input:[]
  }),false);
  assert.throws(()=>assertRequiredModel("gpt-5.4-mini"),/MODEL_UNAVAILABLE/);
  assert.throws(()=>responsesBody({effort:"low",maxOutputTokens:5000,instructions:"x",input:[]}),/INVALID_REQUEST/);
});

test("comprehension sees the question and the prior module, not a private snapshot",()=>{
  const body=buildComprehensionRequest("¿Cuántas obras prestadas siguen bajo custodia del museo?","attendance");
  const packed=JSON.stringify(body);
  assert.match(packed,/gpt-6\.2-sol/);
  assert.match(packed,/Modulo previo: attendance|Módulo previo: attendance/);
  assert.doesNotMatch(packed,/employee_id|payroll_actual|hourly_rate|snapshot/i);
  assert.equal(body.reasoning.effort,"low");
});

test("new questions across modules follow the authorized tool, not a person lookup",()=>{
  const loans=plan("¿Cuántas obras prestadas siguen bajo custodia del museo?");
  const parsed=parseSemanticProposal(proposal({
    tools:["collections_summary"],public_question:"custodia de obras prestadas en museos"
  }),"2026-11-28");
  const decision=authorizeInvestigation({proposal:parsed,local:loans,granted:grants});
  assert.equal(applyInvestigation(loans,decision).mode,"collections");
  const humidity=plan("¿Qué recomiendan las normas de conservación sobre la humedad en reservas?");
  const web=authorizeInvestigation({
    proposal:parseSemanticProposal(proposal({
      intent:"web",tools:["institutional_knowledge"],needs_web:true,complexity:"medium",
      public_question:"¿Qué recomiendan las normas de conservación sobre la humedad en reservas de museos?"
    }),"2026-11-28"),
    local:humidity,granted:grants
  });
  assert.equal(web.needsWeb,true);
  assert.equal(web.mode,"product");
  const schedules=plan("¿Puede publicarse un horario semanal si el propio empleado lo aprobó?");
  const ruled=authorizeInvestigation({
    proposal:parseSemanticProposal(proposal({
      intent:"procedure",tools:["institutional_knowledge"],complexity:"low"
    }),"2026-11-28"),
    local:schedules,granted:grants
  });
  assert.equal(ruled.mode,"product");
  assert.equal(ruled.tools.includes("attendance_day"),false);
});

test("a payroll total survives a wrong attendance interpretation",()=>{
  const local=plan("¿Cuántos empleados hay en nómina en el museo?",{
    conversation_context:{mode:"attendance",employee_name:"Ana",day:"2026-11-27",purpose:"attendance"}
  });
  const decision=authorizeInvestigation({
    proposal:parseSemanticProposal(proposal({
      intent:"individual",tools:["attendance_day"],abandon_prior:false
    }),"2026-11-28"),
    local,granted:grants
  });
  const applied=applyInvestigation(local,decision);
  assert.equal(applied.mode,"staff");
  assert.equal(applied.payrollHeadcount,true);
  assert.equal(applied.employeeName,null);
  assert.equal(decision.tools.includes("attendance_day"),false);
});

test("sql and private web questions are refused",()=>{
  assert.equal(parseSemanticProposal(proposal({tools:["finance_summary"],public_question:"select * from employees"}),"2026-11-28"),null);
  assert.equal(sanitizePublicQuestion("¿El salario de Ana cumple la legislación laboral del museo?"),null);
  assert.equal(buildWebConsultation("expediente 11111111-1111-4111-8111-111111111111").allowed,false);
  const web=buildWebConsultation("¿Qué fuentes oficiales describen la conservación preventiva del patrimonio en museos?");
  assert.equal(web.allowed,true);
  assert.doesNotMatch(JSON.stringify(web.requestInput),/expediente|employee_id|11111111/);
  assert.equal(externalFinding("Sin fuente",[]),null);
  assert.match(externalFinding("La conservación preventiva es una práctica profesional.",["https://www.unesco.org/ejemplo"]),/Información externa/);
});

test("knowledge proposals stay unstored and museum experience stays separate",()=>{
  assert.equal(PRODUCT_KNOWLEDGE.length,51);
  assert.equal(findIncidentRunbooks("exclusión activa").length>0,true);
  const shared=proposeKnowledge({
    statement:"Un préstamo museográfico no transfiere la propiedad de la obra.",
    source:"manual de colecciones",observedOn:"2026-11-28",scope:"instituva",
    limits:"No autoriza mover ni prestar una pieza."
  });
  const local=proposeKnowledge({
    statement:"Este museo revisa los préstamos temporales cada trimestre.",
    source:"acta interna",observedOn:"2026-11-28",scope:"museum",
    limits:"No se aplica a otros museos ni cambia el procedimiento."
  });
  assert.equal(shared.stored,false);
  assert.equal(shared.store_status,"disabled_pending_approval");
  assert.equal(proposeKnowledge({
    statement:"Hay 4 empleados con salario 15 en el museo.",
    source:"nomina",observedOn:"2026-11-28",scope:"instituva",limits:"No publicar cifras."
  }),null);
  const catalogs=separateCatalogs([shared,local]);
  assert.equal(catalogs.instituva.length,1);
  assert.equal(catalogs.museum.length,1);
  assert.equal(catalogs.instituva.some(item=>item.scope==="museum"),false);
});
