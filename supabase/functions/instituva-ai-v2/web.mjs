// Institutional public-web research only. No arbitrary URLs, no private payloads.
export const PUBLIC_DOMAINS=Object.freeze([
 "museodelamusicadepr.com","instituva.com","guaynabocity.gov.pr",
 "icp.pr.gov","pr.gov"
]);
const COLLECTIVE_DOMAINS=Object.freeze(["instituva.com"]);
const isPilot=actor=>actor?.knowledgeScope==="pilot"&&actor?.contractBound===false;
export function outOfScope(actor){return isPilot(actor)?OUT_OF_SCOPE:"Puedo ayudarte con consultas relacionadas con INSTITUVA y tu institución autorizada, pero no con temas ajenos a ellas.";}
export const OUT_OF_SCOPE="Puedo ayudarte con consultas relacionadas con INSTITUVA y el Museo de la Música de Puerto Rico, pero no con temas ajenos a ellos.";
const INSTITUTIONAL=/\b(?:instituva|museo|m[uú]sica|guaynabo|patrimonio|museograf[ií]a|cultur(?:a|al)|colecciones|municipio|reglamento|exhibici[oó]n)\b/i;
const PRIVATE=/@|https?:|\b(?:empleados?|ponches?|n[oó]mina|salarios?|cuentas? bancarias?|expedientes?|pacientes?|contraseñas?|facturas?|supabase|correos? privados?)\b/i;
export function offTopic(question){
 const q=String(question||"").normalize("NFC");
 return /\b(?:restaurantes?|farmacias?|supermercados?|hotel(?:es)?|gasolineras?|cafeter[ií]as?|comercios? cercanos?|loter[ií]a|powerball|clima|temperatura exterior|precio del oro|criptomonedas?)\b/i.test(q);
}
export function validatePublicSearch({topic,query}){
 if(!["museo_publico","instituva_publico","normativa_cultural"].includes(topic)
    ||typeof query!=="string"||query.length<6||query.length>170
    ||PRIVATE.test(query)||offTopic(query)||/\b[0-9a-f]{8}-[0-9a-f-]{27,}\b/i.test(query)
    ||!INSTITUTIONAL.test(query))throw Error("WEB_SCOPE_DENIED");
 return query.trim();
}
// Build public search requests only from fixed institutional seeds and approved
// topic words. Names, addresses, free text and private database details never
// leave INSTITUVA as public-web search terms.
const PUBLIC_TOPICS=Object.freeze({
 museo_publico:"Museo de la Música de Puerto Rico Guaynabo",
 instituva_publico:"INSTITUVA plataforma administración museos",
 normativa_cultural:"Instituto de Cultura Puertorriqueña normativa museos Puerto Rico"
});
const PUBLIC_TERMS=/\b(?:informaci[oó]n|p[uú]blica|historia|fundaci[oó]n|horarios?|visitantes?|visitas?|boletos?|entradas?|exposiciones?|exhibiciones?|exhibici[oó]n|actividades?|eventos?|programaci[oó]n|noticias?|reglamentos?|normativas?|patrimonio|museograf[ií]a|direcci[oó]n|ubicaci[oó]n|contacto|membres[ií]as?|educaci[oó]n|servicios?|cultura|acceso|p[uú]blico|oficial)\b/gi;
export function safePublicQuery(topic,query){
 validatePublicSearch({topic,query});
 const terms=[...new Set((query.match(PUBLIC_TERMS)||[]).map(s=>s.toLocaleLowerCase("es")))].slice(0,5);
 return PUBLIC_TOPICS[topic]+" "+terms.join(" ");
}
export function validUrl(url,domains=PUBLIC_DOMAINS){
 try{
  const parsed=new URL(url);
  if(parsed.protocol!=="https:"||parsed.username||parsed.password)return false;
  return domains.some(host=>parsed.hostname===host||parsed.hostname.endsWith("."+host));
 }catch{return false;}
}
// This URL is a reviewed, public, non-authenticated official municipal page.
// It is NEVER derived from user text or Supabase records.
export const OFFICIAL_MUSEUM_PAGE="https://guaynabocity.gov.pr/pronto-museo-musica/";
const BROAD_MUSEUM_QUERY=/informaci[oó]n p[uú]blica|informaci[oó]n (?:en )?internet|qu[eé] (?:se sabe|hay publicado)|p[aá]gina oficial del museo/i;
export function extractVerifiedWebSources(payload,domains=PUBLIC_DOMAINS){
 const calls=Array.isArray(payload?.output)?payload.output.filter(x=>x?.type==="web_search_call"):[];
 const messages=Array.isArray(payload?.output)?payload.output.filter(x=>x?.type==="message"):[];
 const fromCalls=calls.flatMap(call=>Array.isArray(call.action?.sources)?
   call.action.sources.map(x=>x?.url):[]);
 const fromAnnotations=messages.flatMap(msg=>(Array.isArray(msg.content)?msg.content:[])
  .flatMap(part=>Array.isArray(part.annotations)?part.annotations.map(a=>a?.url):[]));
 return [...new Set([...fromCalls,...fromAnnotations].filter(u=>typeof u==="string"&&validUrl(u,domains)))].slice(0,6);
}
export async function publicMuseumFallback(input,actor,request=fetch){
 // Not a general web crawler: no arbitrary URL, user name, email, path or search term.
 if(!isPilot(actor)||input?.topic!=="museo_publico"||
    !BROAD_MUSEUM_QUERY.test(String(input.query||""))||
    !actor?.userId||!actor?.museumId)throw Error("WEB_UNAVAILABLE");
 const response=await request(OFFICIAL_MUSEUM_PAGE,{
   method:"GET",redirect:"error",
   headers:{Accept:"text/html"},signal:AbortSignal.timeout(7000)
 });
 if(!response?.ok)throw Error("WEB_UNAVAILABLE");
 const html=(await response.text()).slice(0,260000);
 // Must verify that the public page actually identifies the MMPR museum,
 // not merely a generic municipal homepage, error page, or unrelated museum.
 const plain=html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi," ")
   .replace(/<[^>]+>/g," ").replace(/&nbsp;|&#160;/gi," ")
   .replace(/&aacute;/gi,"á").replace(/&uacute;/gi,"ú")
   .replace(/&oacute;/gi,"ó").replace(/&ntilde;/gi,"ñ")
   .replace(/\s+/g," ").slice(0,70000);
 if(!/Museo de la M[uú]sica de Puerto Rico/i.test(plain)||
    !/Guaynabo/i.test(plain))throw Error("WEB_UNAVAILABLE");
 return {status:"ok",
   summary:"El portal público del Municipio Autónomo de Guaynabo presenta el Museo de la Música de Puerto Rico como un espacio cultural y educativo que recorre la historia musical del país, sus raíces y géneros actuales. La página consultada utiliza lenguaje previo a la apertura; no confirma fechas, tarifas ni horarios vigentes. Fuente: "+OFFICIAL_MUSEUM_PAGE,
   urls:[OFFICIAL_MUSEUM_PAGE],
   source:"web:municipio_guaynabo_official"};
}
export async function publicWebSearch(input,actor,apiKey,request=fetch){
 if(!actor?.museumId||!actor?.userId||!apiKey)throw Error("FORBIDDEN");
 const pilot=isPilot(actor);
 if(!pilot&&(actor.knowledgeScope!=="collective"||input?.topic!=="instituva_publico"))throw Error("WEB_SCOPE_DENIED");
 const domains=pilot?PUBLIC_DOMAINS:COLLECTIVE_DOMAINS;
 const query=safePublicQuery(input.topic,input.query);
 let reason="WEB_UNAVAILABLE";
 try{
  const response=await request("https://api.openai.com/v1/responses",{
   method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+apiKey},
   signal:AbortSignal.timeout(16000),
   body:JSON.stringify({
    model:"gpt-6.2-sol",store:false,reasoning:{effort:"low"},
    max_output_tokens:2000,
    tools:[{type:"web_search",filters:{allowed_domains:[...domains]}}],
    tool_choice:"required",
    include:["web_search_call.action.sources"],
    instructions:(pilot?"Investiga solo información pública relacionada con INSTITUVA y el Museo de la Música de Puerto Rico. ":"Investiga exclusivamente información pública del producto INSTITUVA; no investigues ni atribuyas datos de museos particulares. ")+"Nunca consultes datos privados de empleados, expedientes, cuentas ni registros internos. Utiliza únicamente dominios permitidos. Da una respuesta breve en español, incluye el URL de la fuente consultada y no inventes información.",
    input:"Consulta fuentes públicas oficiales en los dominios autorizados: "+query
   })
  });
  if(response.ok){
   const payload=await response.json();
   if(payload?.status==="completed"&&Array.isArray(payload.output)){
    const urls=extractVerifiedWebSources(payload,domains);
    const answer=payload.output.filter(x=>x?.type==="message")
     .flatMap(x=>Array.isArray(x.content)?x.content:[])
     .filter(x=>x?.type==="output_text"&&typeof x.text==="string")
     .map(x=>x.text).join(" ").slice(0,1700);
    if(urls.length&&answer.trim()){
     return {status:"ok",summary:answer,urls,source:"web:institutional_public_only"};
    }
    reason=urls.length?"MISSING_WEB_TEXT":"NO_ALLOWED_WEB_SOURCES";
   }else reason="WEB_MODEL_INCOMPLETE";
  }else{
   reason="WEB_API_STATUS_"+String(response.status||"UNKNOWN").slice(0,3);
   await response.body?.cancel?.();
  }
 }catch{reason="WEB_REQUEST_TIMEOUT_OR_ERROR";}
 // No prompts, names, user identities, private data or keys in server logs.
 console.warn(JSON.stringify({instituva_ai_web_research:reason}));
 // Only for a broad public-museum question, consult a fixed verified official page.
 if(!pilot)throw Error("WEB_UNAVAILABLE");
 try{return await publicMuseumFallback(input,actor,request);}
 catch{throw Error("WEB_UNAVAILABLE");}
}
