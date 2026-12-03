// Institutional public-web research only. No arbitrary URLs, no private payloads.
export const PUBLIC_DOMAINS=Object.freeze([
 "museodelamusicadepr.com","instituva.com","guaynabocity.gov.pr",
 "icp.pr.gov","pr.gov"
]);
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
const PUBLIC_TERMS=/\\b(?:informaci[oó]n|p[uú]blica|historia|fundaci[oó]n|horarios?|visitantes?|visitas?|boletos?|entradas?|exposiciones?|exhibiciones?|exhibici[oó]n|actividades?|eventos?|programaci[oó]n|noticias?|reglamentos?|normativas?|patrimonio|museograf[ií]a|direcci[oó]n|ubicaci[oó]n|contacto|membres[ií]as?|educaci[oó]n|servicios?|cultura|acceso|p[uú]blico|oficial)\\b/gi;
export function safePublicQuery(topic,query){
 validatePublicSearch({topic,query});
 const terms=[...new Set((query.match(PUBLIC_TERMS)||[]).map(s=>s.toLocaleLowerCase("es")))].slice(0,5);
 return PUBLIC_TOPICS[topic]+" "+terms.join(" ");
}
export function validUrl(url){
 try{
  const parsed=new URL(url);
  if(parsed.protocol!=="https:"||parsed.username||parsed.password)return false;
  return PUBLIC_DOMAINS.some(host=>parsed.hostname===host||parsed.hostname.endsWith("."+host));
 }catch{return false;}
}
export async function publicWebSearch(input,actor,apiKey,request=fetch){
 const query=safePublicQuery(input.topic,input.query);
 if(!actor?.museumId||!actor?.userId||!apiKey)throw Error("FORBIDDEN");
 const response=await request("https://api.openai.com/v1/responses",{
  method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+apiKey},
  signal:AbortSignal.timeout(20000),
  body:JSON.stringify({
   model:"gpt-6.2-sol",store:false,reasoning:{effort:"low"},
   max_output_tokens:1100,
   tools:[{type:"web_search",filters:{allowed_domains:[...PUBLIC_DOMAINS]}}],
   tool_choice:"required",
   include:["web_search_call.action.sources"],
   instructions:"Solo investiga información pública relacionada con INSTITUVA y el Museo de la Música de Puerto Rico. Nunca busques datos de empleados, documentos privados, cuentas, coordenadas de ponches ni registros internos. Fuentes limitadas a la lista permitida. Responde brevemente en español; cita URL de la fuente o declara que no puedes verificar.",
   input:"Investiga exclusivamente en los dominios institucionales permitidos: "+query
  })
 });
 if(!response.ok){await response.body?.cancel?.();throw Error("WEB_UNAVAILABLE");}
 const payload=await response.json();
 if(payload.status!=="completed"||!Array.isArray(payload.output))throw Error("WEB_UNAVAILABLE");
 const calls=payload.output.filter(item=>item.type==="web_search_call");
 if(!calls.length)throw Error("WEB_UNAVAILABLE");
 const urls=[...new Set(calls.flatMap(call=>
   Array.isArray(call.action?.sources)?call.action.sources.map(s=>s.url):[])
   .filter(validUrl))].slice(0,6);
 const text=payload.output.filter(item=>item.type==="message")
  .flatMap(item=>item.content||[]).filter(c=>c.type==="output_text")
  .map(c=>c.text).filter(x=>typeof x==="string").join(" ").slice(0,1600);
 if(!urls.length||!text.trim())throw Error("WEB_UNAVAILABLE");
 return {status:"ok",summary:text,urls,source:"web:institutional_public_only"};
}
