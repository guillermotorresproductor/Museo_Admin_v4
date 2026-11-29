// GPT-6.2 Sol is the required model. A lower model is never substituted.
export const REQUIRED_MODEL="gpt-6.2-sol";
export type ReasoningEffort="low"|"medium"|"high";

// One museum question may classify, answer, and at most consult the public web.
export const MUSEUM_REQUEST_BUDGET={
  maxModelCalls:3,
  maxOutputTokens:900,
  maxWebCalls:1,
  comprehensionTimeoutMs:12000,
  answerTimeoutMs:20000,
  webTimeoutMs:15000
} as const;

export function reasoningEffort(complexity:"low"|"medium"|"high"):ReasoningEffort{
  if(complexity==="high")return "high";
  if(complexity==="medium")return "medium";
  return "low";
}

export function assertRequiredModel(model:unknown){
  if(model!==REQUIRED_MODEL)throw Error("MODEL_UNAVAILABLE");
}

// Responses API body. No temperature and no reasoning effort of "none".
export function responsesBody(input:{
  effort:ReasoningEffort;
  maxOutputTokens:number;
  instructions:string;
  input:unknown;
  text?:unknown;
  tools?:unknown;
}){
  if(input.effort!=="low" && input.effort!=="medium" && input.effort!=="high")
    throw Error("INVALID_REQUEST");
  if(!Number.isSafeInteger(input.maxOutputTokens) || input.maxOutputTokens<1 ||
     input.maxOutputTokens>MUSEUM_REQUEST_BUDGET.maxOutputTokens)
    throw Error("INVALID_REQUEST");
  assertRequiredModel(REQUIRED_MODEL);
  return {
    model:REQUIRED_MODEL,
    store:false,
    max_output_tokens:input.maxOutputTokens,
    reasoning:{effort:input.effort},
    instructions:input.instructions,
    input:input.input,
    ...(input.text?{text:input.text}:{}),
    ...(input.tools?{tools:input.tools}:{})
  };
}
