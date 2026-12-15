const $=id=>document.getElementById(id);
const form=$("request"),today="2099-01-01"; // fixed synthetic clock, never used for actual eligibility
let requirements,submitting=false;
const supported=new Set(["individual","familiar","pequenos-melomanos","cortesia-anual"]);
const syntheticRequests=new Map(),syntheticStatuses=new Map();
let sequence=0;
const simulatedClient={async rpc(name,args){
 if(name==="membership_submit_request"){
  if(!supported.has(args.p_code))return {error:{message:"PLAN_NOT_ENABLED"}};
  const old=syntheticRequests.get(args.p_key);
  if(old)return {data:old};
  const id="00000000-0000-4000-8000-"+String(++sequence).padStart(12,"0");
  const expectedCents=domain.quote(catalog,args.p_code,{children:args.p_code==="pequenos-melomanos"?args.p_beneficiaries.length:1});
  syntheticRequests.set(args.p_key,id);
  syntheticStatuses.set(id,{applicationId:id,revision:1,state:"pending_review",planCode:args.p_code,expectedCents,paidCents:0,currency:"USD",receiptVerified:false});
  return {data:id};
 }
 if(name==="membership_request_status")return {data:syntheticStatuses.get(args.p_app)||null};
 return {error:{message:"FORBIDDEN"}};
}};
const controller=controllerModule.createIntakeController({client:simulatedClient,organizationId:"00000000-0000-4000-8000-000000000001",catalog,today,makeRequestKey:()=>"preview-"+crypto.randomUUID()});
const money=cents=>new Intl.NumberFormat("es-PR",{style:"currency",currency:"USD"}).format(cents/100);
const option=(value,label)=>{const e=document.createElement("option");e.value=value;e.textContent=label;return e;};
const msg=(text,error=false)=>{$("message").textContent=text;$("message").className="message "+(error?"error":"success");};
const entries=()=>Array.from($("beneficiaries").children).map(row=>({name:row.querySelector("[data-name]").value,kind:row.querySelector("[data-kind]").value,group:Number(row.querySelector("[data-group]").value)}));
function addRow(){
 if($("beneficiaries").children.length>=100)return;
 const row=document.createElement("div");row.className="beneficiary";
 function field(label,el){const l=document.createElement("label");l.textContent=label;l.append(el);row.append(l);}
 const name=document.createElement("input");name.dataset.name="1";name.required=true;name.maxLength=160;field("Nombre",name);
 const kind=document.createElement("select");kind.dataset.kind="1";
 const kinds=requirements.beneficiaryMode==="children"?["minor"]:requirements.individualAdultOnly?["adult"]:["adult","minor"];
 for(const k of kinds)kind.append(option(k,k==="adult"?"Adulto":"Menor"));field("Tipo",kind);
 const group=document.createElement("select");group.dataset.group="1";
 for(let i=requirements.groups?1:0;i<=requirements.groups;i++)group.append(option(String(i),i?"Familia "+i:"Individual"));
 field("Grupo",group);
 const del=document.createElement("button");del.type="button";del.textContent="Quitar";del.addEventListener("click",()=>{row.remove();updateQuote();updateAdd();});row.append(del);
 $("beneficiaries").append(row);updateQuote();updateAdd();
}
function updateAdd(){
 const mode=requirements.beneficiaryMode,n=$("beneficiaries").children.length;
 $("add").disabled=mode==="agreement"||n>=100||(mode==="individual"&&n>=1)||(requirements.groups>0&&n>=requirements.groups*5);
}
function cents(){
 if(!requirements.negotiatedAmountRequired)return null;
 const value=$("custom").value;
 if(!/^\d+(?:\.\d{1,2})?$/.test(value))return null;
 const [whole,dec=""]=value.split(".");return Number(whole)*100+Number(dec.padEnd(2,"0"));
}
function updateQuote(){
 try{$("quote").textContent=money(domain.quote(catalog,$("plan").value,{children:requirements.beneficiaryMode==="children"?entries().length:1,customCents:cents()}));}
 catch{$("quote").textContent="—";}
}
function updatePlan(){
 requirements=app.formRequirements(catalog,$("plan").value);
 $("holder-kind").replaceChildren(...requirements.holderKinds.map(k=>option(k,k==="organization"?"Organización":"Persona")));
 $("custom-wrap").hidden=!requirements.negotiatedAmountRequired;$("custom").required=requirements.negotiatedAmountRequired;$("custom").value="";
 const allowed=domain.canOffer(catalog,$("plan").value,{date:today})&&supported.has($("plan").value);
 $("submit").disabled=!allowed;
 $("rules").textContent=[requirements.receiptRequired?"Requiere recibo oficial verificado.":"Cortesía interna: requiere aprobación.",requirements.eligibilityVerificationRequired?"Requiere verificar elegibilidad.":"",requirements.guardianRequired?"Contacto tutor obligatorio.":"",!allowed?"Clasificación disponible para consulta; alta aún no habilitada en este piloto.":""].filter(Boolean).join(" ");
 $("beneficiary-hint").textContent=requirements.groups?"Hasta "+requirements.groups+" grupos familiares; máximo 2 adultos y 3 menores por grupo (regla propuesta).":requirements.beneficiaryMode==="children"?"Primer niño $20; hermanos adicionales $15; verificar edad y tutela.":requirements.beneficiaryMode==="agreement"?"Beneficios y beneficiarios sujetos a convenio aprobado.":"Un beneficiario individual.";
 $("beneficiaries").replaceChildren();
 if(!["corporate_families","agreement"].includes(requirements.beneficiaryMode))addRow();
 updateAdd();updateQuote();msg("");
}
for(const p of catalog.plans)$("plan").append(option(p.code,p.name));
$("plan").value="individual";updatePlan();
$("plan").addEventListener("change",updatePlan);$("add").addEventListener("click",addRow);$("custom").addEventListener("input",updateQuote);
form.addEventListener("reset",()=>queueMicrotask(()=>{$("plan").value="individual";$("confirmed").hidden=true;updatePlan();}));
form.addEventListener("submit",async event=>{
 event.preventDefault();
 if(submitting||!supported.has($("plan").value))return;
 submitting=true;$("submit").disabled=true;$("confirmed").hidden=true;
 try{
  const r=await controller.submit({firstName:$("holder").value,lastName:$("surname").value,contactName:$("contact").value,email:$("email").value,phone:$("phone").value,planCode:$("plan").value,beneficiaries:entries(),consents:{email:$("email-consent").checked,sms:$("sms-consent").checked,analytics:$("analytics-consent").checked}});
  $("server-state").textContent=r.status.state==="pending_review"?"Pendiente de revisión":r.status.state;
  $("server-price").textContent=money(r.status.expectedCents);
  $("server-paid").textContent=money(r.status.paidCents);
  $("confirmed").hidden=false;
  msg(r.priceChanged?"Discrepancia de precio: requiere revisión.":"Solicitud ficticia confirmada. No se guardó información.");
 }catch(e){const labels={INVALID_FAMILY_SIZE:"Verifique la composición familiar.",DUPLICATE_BENEFICIARY:"Hay beneficiarios duplicados.",INVALID_CHILD_GROUP:"Verifique los niños registrados.",INVALID_INDIVIDUAL:"Se requiere un beneficiario válido.",PLAN_UNAVAILABLE:"Clasificación no disponible.",OPERATION_UNCONFIRMED:"Operación sin confirmar. No cree otra solicitud.",UNRESOLVED_REQUEST:"Resuelva la solicitud anterior antes de editarla."};msg(labels[e.message]||"Revise los campos y requisitos de la solicitud.",true);}
 finally{submitting=false;$("submit").disabled=!supported.has($("plan").value);}
});
