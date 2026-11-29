import type {ConversationPlan} from "./conversational-plan.ts";
import {MUSEUM_REQUEST_BUDGET,reasoningEffort,responsesBody,type ReasoningEffort} from "./model-policy.ts";
import {proposeKnowledge,type KnowledgeProposal} from "./knowledge-proposals.ts";
import {buildWebConsultation} from "./web-consult.ts";

export const INVESTIGATION_TOOLS=[
  "institutional_knowledge","staff_counts","payroll_coverage","payroll_comparison",
  "attendance_day","finance_summary","collections_summary","inventory_summary",
  "schedules_summary","notifications_summary"
] as const;
export type InvestigationTool=typeof INVESTIGATION_TOOLS[number];

const TOOL_PERMISSIONS:Record<InvestigationTool,readonly string[]>={
  institutional_knowledge:[],
  staff_counts:["employees.read.all"],
  payroll_coverage:["employees.read.all","compensation.read","attendance.history.read","finance.read"],
  payroll_comparison:["attendance.history.read","finance.read","compensation.read"],
  attendance_day:["attendance.history.read","finance.read"],
  finance_summary:["finance.read"],
  collections_summary:["collections.read"],
  inventory_summary:["modules.inventory.read"],
  schedules_summary:["time.read.all"],
  notifications_summary:["notifications.read.self"]
};
const INDIVIDUAL=new Set<InvestigationTool>(["attendance_day","payroll_comparison"]);
const INTENTS=["quantity","individual","comparison","procedure","relation","web","correction"] as const;

export type SemanticProposal={
  intent:typeof INTENTS[number];
  tools:InvestigationTool[];
  complexity:"low"|"medium"|"high";
  needsWeb:boolean;
  publicQuestion:string;
  abandonPrior:boolean;
  knowledge:KnowledgeProposal|null;
};

export type InvestigationDecision={
  accepted:boolean;
  mode:ConversationPlan["mode"];
  tools:InvestigationTool[];
  payrollHeadcount:boolean;
  collective:boolean;
  institutional:boolean;
  procedure:boolean;
  clearContext:boolean;
  reasoning:ReasoningEffort;
  needsWeb:boolean;
  publicQuestion:string;
  knowledge:KnowledgeProposal|null;
};

const COMPREHENSION_SCHEMA={
  type:"json_schema",
  name:"instituva_comprehension_v1",
  strict:true,
  schema:{
    type:"object",
    additionalProperties:false,
    properties:{
      intent:{type:"string",enum:[...INTENTS]},
      tools:{type:"array",items:{type:"string",enum:[...INVESTIGATION_TOOLS]}},
      complexity:{type:"string",enum:["low","medium","high"]},
      needs_web:{type:"boolean"},
      public_question:{type:"string"},
      abandon_prior:{type:"boolean"},
      knowledge_statement:{type:"string"},
      knowledge_source:{type:"string"},
      knowledge_scope:{type:"string",enum:["instituva","museum","none"]},
      knowledge_limits:{type:"string"}
    },
    required:["intent","tools","complexity","needs_web","public_question","abandon_prior","knowledge_statement","knowledge_source","knowledge_scope","knowledge_limits"]
  }
} as const;

const localTool=(plan:ConversationPlan):InvestigationTool|null=>{
  if(plan.payrollHeadcount)return "payroll_coverage";
  if(plan.mode==="staff")return "staff_counts";
  if(plan.mode==="payroll")return "payroll_comparison";
  if(plan.mode==="attendance" && !plan.collective)return "attendance_day";
  if(plan.mode==="finance")return "finance_summary";
  if(plan.mode==="collections")return "collections_summary";
  if(plan.mode==="inventory")return "inventory_summary";
  if(plan.mode==="schedules")return "schedules_summary";
  if(plan.mode==="notifications")return "notifications_summary";
  if(plan.institutional)return "institutional_knowledge";
  return null;
};

const modeFor=(tools:readonly InvestigationTool[]):ConversationPlan["mode"]|null=>{
  const data=tools.filter(tool=>tool!=="institutional_knowledge");
  if(data.length===0)return tools.includes("institutional_knowledge")?"product":null;
  if(data.length>1)return null;
  const tool=data[0];
  if(tool==="staff_counts" || tool==="payroll_coverage")return "staff";
  if(tool==="payroll_comparison")return "payroll";
  if(tool==="attendance_day")return "attendance";
  if(tool==="finance_summary")return "finance";
  if(tool==="collections_summary")return "collections";
  if(tool==="inventory_summary")return "inventory";
  if(tool==="schedules_summary")return "schedules";
  if(tool==="notifications_summary")return "notifications";
  return null;
};

export function parseSemanticProposal(raw:unknown,today:string):SemanticProposal|null{
  if(!raw || typeof raw!=="object" || Array.isArray(raw))return null;
  const row=raw as Record<string,unknown>;
  if(!INTENTS.includes(row.intent as typeof INTENTS[number]))return null;
  if(!Array.isArray(row.tools) || row.tools.length>4)return null;
  if(row.tools.some(tool=>typeof tool!=="string" || !INVESTIGATION_TOOLS.includes(tool as InvestigationTool)))
    return null;
  if(row.complexity!=="low" && row.complexity!=="medium" && row.complexity!=="high")return null;
  if(typeof row.needs_web!=="boolean" || typeof row.abandon_prior!=="boolean")return null;
  if(typeof row.public_question!=="string" || row.public_question.length>500)return null;
  const serialized=JSON.stringify(row).toLowerCase();
  if(/\b(select|insert|update|delete|drop|alter|sql)\b/.test(serialized))return null;
  const knowledge=row.knowledge_scope==="none"?null:proposeKnowledge({
    statement:row.knowledge_statement,source:row.knowledge_source,observedOn:today,
    scope:row.knowledge_scope,limits:row.knowledge_limits
  });
  return {
    intent:row.intent as SemanticProposal["intent"],
    tools:[...new Set(row.tools)] as InvestigationTool[],
    complexity:row.complexity,
    needsWeb:row.needs_web,
    publicQuestion:row.public_question,
    abandonPrior:row.abandon_prior,
    knowledge
  };
}

export function authorizeInvestigation(input:{
  proposal:SemanticProposal|null;
  local:ConversationPlan;
  granted:ReadonlySet<string>;
}):InvestigationDecision{
  const keep:InvestigationDecision={
    accepted:false,mode:input.local.mode,tools:[],payrollHeadcount:input.local.payrollHeadcount,
    collective:input.local.collective,institutional:input.local.institutional,
    procedure:input.local.procedure,clearContext:false,
    reasoning:input.local.reasoning?"high":"medium",needsWeb:false,publicQuestion:"",knowledge:null
  };
  if(!input.proposal)return keep;
  const permitted=(tool:InvestigationTool)=>TOOL_PERMISSIONS[tool].every(permission=>input.granted.has(permission));
  let tools=input.proposal.tools.filter(permitted);
  const local=localTool(input.local);
  // A collective or module total cannot be executed as one person's record.
  if(local && !INDIVIDUAL.has(local) && tools.length>0 && tools.every(tool=>INDIVIDUAL.has(tool)))
    tools=[local];
  if(input.local.payrollHeadcount){
    tools=tools.filter(tool=>tool!=="attendance_day");
    if(permitted("payroll_coverage") && !tools.includes("payroll_coverage"))
      tools=["payroll_coverage",...tools];
  }
  if(input.local.collective && !input.local.payrollHeadcount)
    tools=tools.filter(tool=>tool!=="attendance_day" && tool!=="payroll_comparison");
  if(input.local.institutional && !input.local.procedure)
    tools=["institutional_knowledge"];
  if(input.proposal.abandonPrior && tools.length===0)
    tools=["institutional_knowledge"];
  const mode=modeFor(tools);
  if(!mode)return keep;
  // An open individual investigation stays until the user corrects it.
  if((input.local.mode==="attendance" || input.local.mode==="payroll") &&
     !input.proposal.abandonPrior && input.proposal.intent!=="correction" &&
     mode!==input.local.mode && (input.local.employeeName || input.local.day))
    return keep;
  if(mode!=="product" && mode!=="assets"){
    const required=TOOL_PERMISSIONS[tools.find(tool=>tool!=="institutional_knowledge") as InvestigationTool] || [];
    if(!required.every(permission=>input.granted.has(permission)))return keep;
  }
  const data=tools.filter(tool=>tool!=="institutional_knowledge");
  const web=input.proposal.needsWeb && data.length===0 && !(input.local.institutional && !input.local.procedure)
    ? buildWebConsultation(input.proposal.publicQuestion)
    : {allowed:false as const};
  const complexity:InvestigationDecision["reasoning"]=reasoningEffort(
    data.length>1 || input.proposal.intent==="relation" || input.proposal.intent==="correction"
      ? "high"
      : input.proposal.complexity
  );
  return {
    accepted:true,
    mode,
    tools,
    payrollHeadcount:tools.includes("payroll_coverage"),
    collective:input.local.collective || tools.includes("staff_counts") || tools.includes("payroll_coverage"),
    institutional:tools.includes("institutional_knowledge"),
    procedure:tools.includes("institutional_knowledge") && data.length===1,
    clearContext:input.proposal.abandonPrior || tools.includes("payroll_coverage"),
    reasoning:complexity,
    needsWeb:web.allowed,
    publicQuestion:web.allowed?web.publicQuestion:"",
    knowledge:input.proposal.knowledge
  };
}

export function applyInvestigation(local:ConversationPlan,decision:InvestigationDecision):ConversationPlan{
  if(!decision.accepted)return local;
  const leaveIndividual=decision.clearContext || (decision.mode!=="attendance" && decision.mode!=="payroll");
  return {
    ...local,
    mode:decision.mode,
    payrollHeadcount:decision.payrollHeadcount,
    collective:decision.collective,
    institutional:decision.institutional,
    procedure:decision.procedure,
    employeeName:leaveIndividual?null:local.employeeName,
    day:leaveIndividual?null:local.day,
    range:leaveIndividual?null:local.range,
    purpose:decision.mode==="payroll"?"payroll_comparison":decision.mode==="attendance"?"attendance":null,
    period:leaveIndividual?null:local.period,
    previousPeriod:leaveIndividual?null:local.previousPeriod,
    financeYear:decision.mode==="finance"?local.financeYear:null
  };
}

export function buildComprehensionRequest(question:string,priorMode:string|null){
  const prior=priorMode && /^[a-z_]{1,32}$/.test(priorMode)?priorMode:"none";
  return responsesBody({
    effort:"low",
    maxOutputTokens:400,
    instructions:"Interpretas la pregunta de un administrador de museos. Eliges intención y herramientas de solo lectura. No inventas cifras, no pides SQL y no copias expedientes a la pregunta pública.",
    text:{format:COMPREHENSION_SCHEMA},
    input:[
      {role:"developer",content:[{type:"input_text",text:"Herramientas cerradas: "+INVESTIGATION_TOOLS.join(", ")+". Módulo previo: "+prior+". Devuelve solo el JSON pedido."}]},
      {role:"user",content:[{type:"input_text",text:question.slice(0,1000)}]}
    ]
  });
}

export function comprehensionBudget(){
  return {timeoutMs:MUSEUM_REQUEST_BUDGET.comprehensionTimeoutMs,maxCalls:MUSEUM_REQUEST_BUDGET.maxModelCalls};
}

// Reads one completed JSON message. A refusal or incomplete generation is ignored.
export function readModelObject(payload:unknown):unknown|null{
  if(!payload || typeof payload!=="object" || Array.isArray(payload))return null;
  const res=payload as Record<string,unknown>;
  if(res.status!=="completed" || res.error!=null || !Array.isArray(res.output))return null;
  const messages=res.output.filter(item=>{
    if(!item || typeof item!=="object")return false;
    const part=item as Record<string,unknown>;
    return part.type==="message" && part.role==="assistant";
  });
  if(messages.length!==1)return null;
  const content=(messages[0] as Record<string,unknown>).content;
  if(!Array.isArray(content) || content.length!==1)return null;
  const first=content[0] as Record<string,unknown>;
  if(first.type!=="output_text" || typeof first.text!=="string")return null;
  try{return JSON.parse(first.text)}catch{return null}
}
