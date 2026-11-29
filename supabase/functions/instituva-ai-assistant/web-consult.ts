// Public consultancy only. The request builder accepts a string and cannot
// attach an internal snapshot, employee record, or credential.

const normalize=(value:string)=>value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const TOPICS=/\b(?:museo|museos|museolog\w*|patrimoni\w*|cultur\w*|coleccion\w*|conservacion|curadur\w*|archiv\w*|catalog\w*|financi\w*|contab\w*|presupuest\w*|nomina|recurso humano|recursos humanos|laboral|legislacion|gobernanza|segurid\w*|tecnolog\w*|software|mercadeo|mantenimient\w*|institucion\w*)\b/;
const PRIVATE=/\b(?:expediente|employee_id|museum_id|salario|tarifa|sueldo|jwt|service_role|bearer|password|contrasena|credencial)\b/;

export function sanitizePublicQuestion(question:string):string|null{
  if(typeof question!=="string")return null;
  const stripped=question
    .replace(/[\u0000-\u001f]/g," ")
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g," ")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi," ")
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi," ")
    .replace(/\$\s?\d[\d,]*(?:\.\d+)?/g," ")
    .replace(/\b\d{6,}\b/g," ")
    .replace(/\b(?:empleado|empleada|de|del)\s+[\p{Lu}][\p{L}\p{M}.'-]{1,40}(?:\s+[\p{Lu}][\p{L}\p{M}.'-]{1,40})?/gu," ")
    .replace(/\s+/g," ")
    .trim();
  if(stripped.length<12 || stripped.length>500)return null;
  const text=normalize(stripped);
  if(PRIVATE.test(text) || !TOPICS.test(text))return null;
  return stripped;
}

export function buildWebConsultation(question:string){
  const publicQuestion=sanitizePublicQuestion(question);
  if(!publicQuestion)return {allowed:false as const,reason:"not_public"};
  return {
    allowed:true as const,
    publicQuestion,
    // The tool payload is only this cleaned public question.
    requestInput:[
      {role:"developer",content:[{type:"input_text",text:"Responde en español, breve, solo con fuentes públicas oficiales, académicas o profesionales. Cita la fuente y la fecha. Esto no es un reglamento interno de INSTITUVA y no autoriza ningún cambio operativo."}]},
      {role:"user",content:[{type:"input_text",text:publicQuestion}]}
    ],
    tools:[{type:"web_search"}]
  };
}

export function externalFinding(text:string,references:readonly string[]):string|null{
  const clean=text.replace(/[\u0000-\u001f]/g," ").trim();
  const urls=references.filter(item=>/^https:\/\/[^\s]{8,180}$/.test(item)).slice(0,5);
  if(!clean || clean.length>1200 || urls.length===0)return null;
  return "Información externa, distinta de los reglamentos internos de INSTITUVA. "+clean+" Fuentes: "+urls.join(" ");
}

export function extractWebPayload(payload:unknown):{text:string;references:string[]}|null{
  if(!payload || typeof payload!=="object" || Array.isArray(payload))return null;
  const res=payload as Record<string,unknown>;
  if(res.status!=="completed" || !Array.isArray(res.output))return null;
  const message=res.output.find(item=>!!item && typeof item==="object" && (item as Record<string,unknown>).type==="message") as Record<string,unknown>|undefined;
  const content=message?.content;
  if(!Array.isArray(content) || typeof content[0]!=="object")return null;
  const text=(content[0] as Record<string,unknown>).text;
  if(typeof text!=="string")return null;
  const references=[...new Set((JSON.stringify(payload).match(/https:\/\/[a-z0-9.-]+\.[a-z]{2,}(?:\/[a-z0-9._~:/?#\[\]@!$&'()*+,;=%-]{0,120})?/gi) || []))];
  return {text,references};
}
