"use strict";
// Offline projection only. Never copies the source catalog or connects to a database.
// This builder intentionally cannot publish an enrollment offer.
const fs=require("node:fs");
const path=require("node:path");
const {createHash}=require("node:crypto");
const groups=[
 {id:"personales",title:"Membresías personales y familiares",codes:["pequenos-melomanos","comunidad-especial","individual","familiar"]},
 {id:"apoyo",title:"Amigos y colaboradores",codes:["amigo-musica","colaborador-cultural","socio-ejecutivo"]},
 {id:"fundadores",title:"Socios Fundadores",codes:["socio-fundador","fundador-distinguido","fundador-patron"]},
 {id:"corporativas",title:"Membresías corporativas",codes:["patrocinador","corporativo","benefactor"]},
 {id:"mecenas",title:"Mecenazgo",codes:["mecenas-musical"]}
];
const codes=groups.flatMap(g=>g.codes);
const str=(v,max=500)=>{if(typeof v!=="string"||!v.trim()||v.length>max||/[\u0000-\u001f\u007f]/.test(v))throw Error("INVALID_CATALOG_TEXT");return v;};
const cents=v=>{if(!Number.isSafeInteger(v)||v<=0||v>1000000000)throw Error("INVALID_CATALOG_PRICE");return v;};
const strings=v=>{if(!Array.isArray(v)||v.length<1||v.length>30)throw Error("INVALID_BENEFITS");return v.map(s=>str(s));};
function project(catalog){
 if(catalog?.schema_version!==1||catalog.currency!=="USD"||!Array.isArray(catalog.plans)||catalog.plans.length>50)throw Error("INVALID_CATALOG");
 const version=str(catalog.catalog_version,100);
 if(!/^[a-z0-9-]+$/.test(version))throw Error("INVALID_VERSION");
 const publicPlans=codes.map(code=>{
  const matches=catalog.plans.filter(p=>p.code===code);
  if(matches.length!==1)throw Error("PUBLIC_PLAN_MISSING_OR_DUPLICATE");
  const p=matches[0];
  if(p.source!=="official_program"||p.rules?.internal_only===true)throw Error("NONPUBLIC_PLAN");
  const founder=groups[2].codes.includes(code),corporate=groups[3].codes.includes(code),patron=code==="mecenas-musical";
  if(p.billing_period!==(founder?"one_time":patron?"annual_from":"annual"))throw Error("INVALID_BILLING");
  if(founder&&(!p.rules?.inaugural_only||!p.rules?.permanent_recognition))throw Error("INVALID_FOUNDER");
  if(corporate&&p.rules?.corporate!==true)throw Error("INVALID_CORPORATE");
  if(patron&&p.rules?.custom_agreement_required!==true)throw Error("INVALID_AGREEMENT");
  const item={code,name:str(p.name,180),priceCents:cents(p.price_cents),priceLabel:founder?"Aportación inaugural única":corporate?"Aportación de referencia":patron?"Aportación anual desde":"Aportación anual",benefits:strings(p.benefits)};
  if(code==="pequenos-melomanos"){
   if(p.rules.max_age!==12)throw Error("INVALID_CHILD_AGE");
   item.note="Hasta 12 años. Primer menor: "+money(item.priceCents)+". Cada hermano adicional: "+money(cents(p.rules.sibling_cents))+".";
  }else if(founder)item.note="Exclusiva del período inaugural. Disponibilidad y vigencia de acceso sujetas a confirmación institucional; reconocimiento permanente.";
  else if(corporate)item.note="Condiciones de vigencia y renovación pendientes de confirmación institucional.";
  else if(patron)item.note="Beneficios personalizados mediante acuerdo institucional.";
  return item;
 });
 return {version,currency:"USD",generalBenefits:strings(catalog.general_benefits),corporateBenefits:strings(catalog.corporate_benefits),groups:groups.map(g=>({id:g.id,title:g.title,plans:g.codes.map(c=>publicPlans.find(p=>p.code===c))}))};
}
const escape=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const money=n=>new Intl.NumberFormat("es-PR",{style:"currency",currency:"USD",minimumFractionDigits:0,maximumFractionDigits:2}).format(n/100);
const list=items=>"<ul>"+items.map(s=>"<li>"+escape(s)+"</li>").join("")+"</ul>";
const style=":root{color-scheme:light;--ink:#0a0a0a;--paper:#fafaf2;--purple:#411f41;--green:#024a3c;--lilac:#e8d6ed;--yellow:#edeba2}*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.6 system-ui,sans-serif}header{background:var(--purple);color:white;padding:clamp(1.5rem,6vw,5rem)}header p{margin:0 0 .8rem}h1{font-size:clamp(2.4rem,5vw,4.6rem);line-height:1.1;margin:.5rem 0}main{max-width:1300px;margin:auto;padding:clamp(1rem,4vw,3rem)}.notice{border:1px solid var(--purple);padding:1rem;background:var(--lilac)}nav{display:flex;flex-wrap:wrap;gap:1rem;margin:2rem 0}nav a{color:var(--green);text-underline-offset:4px}section{margin:3rem 0;scroll-margin-top:1rem}h2{font-size:clamp(1.5rem,3vw,2.5rem);color:var(--purple);line-height:1.2}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:1rem}.card{background:white;border:1px solid #ddd5db;padding:1.4rem;min-width:0}.card h3{line-height:1.35;margin-top:0}.price{font-size:2rem;font-weight:700;color:var(--green);margin:.5rem 0}.note{font-size:.92rem;color:#403640}li+li{margin-top:.35rem}a:focus-visible{outline:3px solid var(--green);outline-offset:4px}footer{padding:2rem;background:var(--purple);color:white} @media print{nav{display:none}.card{break-inside:avoid}}";
function renderPreview(data){
 const nav=data.groups.map(g=>'<a href="#'+escape(g.id)+'">'+escape(g.title)+'</a>').join("");
 const sections=data.groups.map(g=>'<section id="'+escape(g.id)+'" aria-labelledby="'+escape(g.id)+'-title"><h2 id="'+escape(g.id)+'-title">'+escape(g.title)+'</h2>'+ (g.id==="corporativas"?list(data.corporateBenefits):"") +'<div class="cards">'+g.plans.map(p=>'<article class="card"><h3>'+escape(p.name)+'</h3><p>'+escape(p.priceLabel)+'</p><p class="price">'+escape(money(p.priceCents))+'</p>'+list(p.benefits)+(p.note?'<p class="note">'+escape(p.note)+'</p>':"")+'</article>').join("")+'</div></section>').join("");
 const hash=createHash("sha256").update(style).digest("base64");
 return '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'sha256-'+hash+'\'; base-uri \'none\'; form-action \'none\'; connect-src \'none\'"><meta name="referrer" content="no-referrer"><title>Vista previa — Membresías | Museo de la Música de Puerto Rico</title><style>'+style+'</style></head><body><header><p>Museo de la Música de Puerto Rico</p><h1>Programa de Membresías</h1><p>Contribuye a preservar, celebrar y compartir nuestra historia musical.</p></header><main><p class="notice"><strong>Vista previa institucional — no publicada.</strong> Información del programa sujeta a autorización de disponibilidad y condiciones. No acepta solicitudes ni pagos.</p><nav aria-label="Clasificaciones">'+nav+'</nav><section aria-labelledby="general"><h2 id="general">Beneficios generales</h2>'+list(data.generalBenefits)+'</section>'+sections+'</main><footer>Guaynabo, Puerto Rico · Versión de revisión '+escape(data.version)+'</footer></body></html>';
}
if(require.main===module){
 if(process.argv.length!==3||path.extname(process.argv[2])!==".html")throw Error("USAGE: node build.cjs /explicit/preview.html");
 const source=JSON.parse(fs.readFileSync(path.join(__dirname,"../mmpr-program-2026-v1.json"),"utf8"));
 fs.writeFileSync(process.argv[2],renderPreview(project(source)),{encoding:"utf8",flag:"wx"});
}
module.exports={project,renderPreview};
