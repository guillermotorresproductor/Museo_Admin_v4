// Candidate mount for the existing unlocked Finance page. Never auto-mounted.
// No dependency, no storage, no raw proof forwarded to CENTRAL.
const STAGE="https://lonpdmxdvbxuagqxztig.supabase.co";
const uuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const date=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v));
const cents=v=>Number.isSafeInteger(v)&&v>0;
const text=(v,min,max)=>typeof v==="string"&&v.trim().length>=min&&v.trim().length<=max;
const requireId=v=>{if(!uuid(v))throw Error("INVALID_ID");return v.toLowerCase();};
const fail=()=>{throw Error("UNCONFIRMED");};
export function parseAmount(value){
 if(typeof value!=="string"||!/^\d{1,12}(\.\d{1,2})?$/.test(value.trim()))throw Error("INVALID_AMOUNT");
 const [whole,fraction=""]=value.trim().split(".");
 const n=Number(whole)*100+Number(fraction.padEnd(2,"0"));
 if(!cents(n))throw Error("INVALID_AMOUNT");return n;
}
export function createTransport({enabled=false,host,baseUrl,headers,allowed,request=fetch}){
 // Exact staging origin and explicit feature gate, never URL/session overrides.
 function gate(){
  if(!enabled||host!=="demo.instituva.com"||baseUrl!==STAGE||typeof allowed!=="function"||allowed()!==true)throw Error("BLOCKED");
 }
 async function post(path,body){
  gate();const h=await headers();gate();
  if(typeof h?.Authorization!=="string"||!h.Authorization.startsWith("Bearer ")||typeof h.apikey!=="string")throw Error("BLOCKED");
  const res=await request(STAGE+path,{method:"POST",headers:{apikey:h.apikey,Authorization:h.Authorization,"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store",redirect:"error",credentials:"omit"});
  if(!res.ok)throw Error("UNCONFIRMED");
  const data=await res.json();gate();return data;
 }
 return createOperatorApi({
  rpc:(name,args)=>post("/rest/v1/rpc/"+name,args),
  bridge:(kind,payload)=>post("/functions/v1/institutional-data-bridge",{kind,payload})
 });
}
export function createOperatorApi({rpc,bridge}){
 function attestation(x,movement,expected){
  if(!x||!["attested","requires_review"].includes(x.state)||!uuid(x.attestationId)||!uuid(x.museumId)||!uuid(x.movementId)||x.movementId!==movement||x.currency!=="USD"||!cents(x.amountCents)||!date(x.receiptDate)||!text(x.receiptNumber,1,100)||!text(x.evidenceReference,3,200)||(expected&&x.attestationId!==expected))fail();
  return {state:x.state,attestationId:x.attestationId,movementId:x.movementId,museumId:x.museumId,amountCents:x.amountCents,receiptNumber:x.receiptNumber,receiptDate:x.receiptDate,evidenceReference:x.evidenceReference};
 }
 return Object.freeze({
  async search(day,amount,after=null){
   if(!date(day))throw Error("INVALID_SEARCH");const amountCents=parseAmount(amount);if(after!==null)after=requireId(after);
   const x=await rpc("membership_search_finance_movements",{p_date:day,p_cents:amountCents,p_after:after});
   if(x?.date!==day||x.amountCents!==amountCents||x.after!==after||!Array.isArray(x.rows)||x.rows.length>25||!(x.nextCursor===null||uuid(x.nextCursor)))fail();
   const rows=x.rows.map(r=>{if(!uuid(r?.movementId)||r.occurredOn!==day||r.amountCents!==amountCents||typeof r.budgetLine!=="string"||r.budgetLine.length>160||typeof r.description!=="string"||r.description.length>200||!["eligible_for_review","attested","requires_review"].includes(r.state))fail();return {movementId:r.movementId,occurredOn:r.occurredOn,amountCents,budgetLine:r.budgetLine,description:r.description,state:r.state};});
   if(rows.some((r,i)=>r.movementId<=(i?rows[i-1].movementId:after??""))||x.nextCursor!==null&&(rows.length!==25||rows[24].movementId!==x.nextCursor))fail();
   return {rows,nextCursor:x.nextCursor};
  },
  async inspect(movement){
   movement=requireId(movement);
   const existing=await rpc("membership_find_finance_attestation",{p_movement:movement});
   if(existing?.state!=="not_found")return attestation(existing,movement);
   if(existing.movementId!==movement)fail();
   const x=await rpc("membership_finance_movement_evidence",{p_movement:movement});
   if(x?.state==="blocked"&&["MOVEMENT_VOIDED","NOT_INCOME","INVALID_AMOUNT"].includes(x.reason))return {state:"blocked",reason:x.reason,movementId:movement};
   if(x?.state!=="eligible_for_review"||x.movementId!==movement||!uuid(x.museumId)||!uuid(x.budgetLineId)||!cents(x.amountCents)||!date(x.occurredOn)||x.receiptMatched!==false)fail();
   return {state:x.state,movementId:movement,museumId:x.museumId,amountCents:x.amountCents,occurredOn:x.occurredOn};
  },
  async attest(evidence,{number,reference,receiptDate,amount,confirmed}){
   if(evidence?.state!=="eligible_for_review"||confirmed!==true||!text(number,1,100)||!text(reference,3,200)||!date(receiptDate))throw Error("INVALID_EVIDENCE");
   const amountCents=parseAmount(amount);if(amountCents!==evidence.amountCents)throw Error("AMOUNT_MISMATCH");
   const movement=requireId(evidence.movementId);
   const id=requireId(await rpc("membership_attest_finance_receipt",{p_movement:movement,p_number:number.trim(),p_reference:reference.trim(),p_date:receiptDate,p_cents:amountCents,p_confirm:true}));
   const result=attestation(await rpc("membership_finance_attestation_status",{p_attestation:id}),movement,id);
   if(result.museumId!==evidence.museumId||result.amountCents!==amountCents||result.receiptNumber!==number.trim().toUpperCase()||result.evidenceReference!==reference.trim()||result.receiptDate!==receiptDate)fail();
   return result;
  },
  async target(proof){
   if(!proof||!uuid(proof.attestationId))throw Error("INVALID_EVIDENCE");
   const x=await bridge("membership_finance_target",{attestationId:proof.attestationId});
   if(["not_found","requires_review","completed"].includes(x?.state))return {state:x.state};
   if(x?.state!=="matched"||!uuid(x.targetId)||!["initial","renewal"].includes(x.kind)||!text(x.planCode,1,100)||!(x.memberNumber===null||text(x.memberNumber,1,100))||x.amountCents!==proof.amountCents||!Array.isArray(x.actions)||x.actions.length>1||x.actions.some(a=>!(x.kind==="initial"?["link","recheck"]:["renewal"]).includes(a)))fail();
   return {state:x.state,targetId:x.targetId,kind:x.kind,planCode:x.planCode,memberNumber:x.memberNumber,actions:x.actions};
  },
  async act(action,target,proof,confirmed){
   target=requireId(target);
   if(!["link","recheck","renewal"].includes(action)||confirmed!==true||!proof||!uuid(proof.attestationId)||!uuid(proof.movementId))throw Error("INVALID_ACTION");
   const fresh=attestation(await rpc("membership_finance_attestation_status",{p_attestation:proof.attestationId}),proof.movementId,proof.attestationId);
   if(fresh.museumId!==proof.museumId||fresh.amountCents!==proof.amountCents||fresh.receiptNumber!==proof.receiptNumber||fresh.evidenceReference!==proof.evidenceReference||fresh.receiptDate!==proof.receiptDate)fail();
   if(action!=="recheck"&&fresh.state!=="attested")return {state:"requires_review",proof:fresh};
   const x=await bridge(action==="renewal"?"membership_renewal_finalize":action==="link"?"membership_finance_link":"membership_finance_recheck",
    action==="renewal"?{intentId:target,attestationId:fresh.attestationId}:{applicationId:target,attestationId:fresh.attestationId});
   if(action==="renewal"){
    if(x?.state!=="renewed"||!uuid(x.historyId)||!date(x.startDate)||!date(x.expirationDate)||x.startDate>x.expirationDate)fail();
    return {state:x.state,historyId:x.historyId,startDate:x.startDate,expirationDate:x.expirationDate,proof:fresh};
   }
   if(!uuid(x?.linkId))fail();
   if(action==="link"&&x.state==="linked_requires_live_check")return {state:x.state,linkId:x.linkId,proof:fresh};
   if(action==="recheck"&&x.state==="requires_review")return {state:x.state,linkId:x.linkId,proof:fresh};
   if(action==="recheck"&&x.state==="verified_at_check"&&typeof x.checkedAt==="string"&&Number.isFinite(Date.parse(x.checkedAt)))return {state:x.state,linkId:x.linkId,checkedAt:x.checkedAt,proof:fresh};
   fail();
  }
 });
}
const money=n=>new Intl.NumberFormat("es-PR",{style:"currency",currency:"USD"}).format(n/100);
export function mountFinanceOperator(root,api){
 // Static markup only. Server text is assigned with textContent.
 root.innerHTML='<h3>Conciliación de membresías</h3><p>Utiliza un movimiento existente. No registra ingresos ni modifica el libro contable.</p><fieldset data-main><label>Fecha del movimiento <input type="date" data-search-date></label><label>Importe del movimiento (USD) <input data-search-amount inputmode="decimal" autocomplete="off"></label><button type="button" data-search>Buscar movimientos</button><p data-search-result role="status"></p><label>Movimiento existente <select data-movement disabled><option value="">Seleccione el movimiento</option></select></label><button type="button" data-next disabled>Siguiente página</button><button type="button" data-inspect>Consultar movimiento seleccionado</button><p data-evidence role="status"></p><fieldset data-attest hidden><legend>Verificar recibo oficial</legend><label>Número de recibo <input data-number maxlength="100" autocomplete="off"></label><label>Referencia de evidencia <input data-ref maxlength="200" autocomplete="off"></label><label>Fecha del recibo <input type="date" data-date></label><label>Importe del recibo (USD) <input data-amount inputmode="decimal" autocomplete="off"></label><label><input type="checkbox" data-confirm> Confirmo que revisé el recibo y el movimiento correspondiente.</label><button type="button" data-save>Registrar comprobación</button></fieldset><fieldset data-link hidden><legend>Vinculación institucional</legend><button type="button" data-find>Buscar expediente por recibo verificado</button><p data-target role="status"></p><label>Operación <select data-action disabled><option value="">Seleccione el expediente</option></select></label><label><input type="checkbox" data-confirm-link> Confirmo el expediente y la operación seleccionada.</label><button type="button" data-execute>Confirmar operación</button></fieldset></fieldset><p role="status" data-message></p>';
 const $=s=>root.querySelector("[data-"+s+"]");
 let evidence=null,target=null,busy=false,disposed=false,rows=[],nextCursor=null;
 const clearSearch=()=>{rows=[];nextCursor=null;$("movement").replaceChildren(new Option("Seleccione el movimiento",""));$("movement").disabled=true;$("next").disabled=true;$("search-result").textContent="";};
 const clearTarget=()=>{target=null;$("target").textContent="";$("action").replaceChildren(new Option("Seleccione el expediente",""));$("action").disabled=true;$("confirm-link").checked=false;};
 const status=s=>{$("message").textContent=s;};
 const reset=()=>{clearTarget();evidence=null;$("evidence").textContent="";$("attest").hidden=true;$("link").hidden=true;$("confirm").checked=false;$("confirm-link").checked=false;};
 function display(value){
  clearTarget();evidence=value;$("attest").hidden=value.state!=="eligible_for_review";$("link").hidden=!["attested","requires_review"].includes(value.state);
  const labels={eligible_for_review:"Movimiento elegible para revisión",attested:"Recibo comprobado; vínculo institucional aún por verificar",requires_review:"Movimiento requiere revisión",blocked:"Movimiento no elegible"};
  $("evidence").textContent=labels[value.state]+(value.amountCents?" · "+money(value.amountCents):"")+(value.receiptNumber?" · Recibo "+value.receiptNumber:"");
  $("confirm").checked=false;$("confirm-link").checked=false;
 }
 async function run(action){
  if(busy||disposed)return;busy=true;$("main").disabled=true;status("");
  try{await action();}catch{if(!disposed){reset();status("Operación no confirmada. Consulta nuevamente el mismo movimiento antes de reintentar; no registres otro ingreso.");}}
  finally{busy=false;if(!disposed)$("main").disabled=false;}
 }
 $("movement").addEventListener("change",()=>{reset();status("");});
 for(const name of ["search-date","search-amount"])$(name).addEventListener("input",()=>{clearSearch();reset();status("");});
 async function search(after){reset();clearSearch();const result=await api.search($("search-date").value,$("search-amount").value,after);if(disposed)return;rows=result.rows;nextCursor=result.nextCursor;const labels={attested:"Comprobado",requires_review:"Requiere revisión",eligible_for_review:"Sin comprobar"};$("movement").replaceChildren(new Option("Seleccione el movimiento",""),...rows.map(r=>new Option([r.occurredOn,money(r.amountCents),r.budgetLine,r.description,labels[r.state]].filter(Boolean).join(" · "),r.movementId)));$("movement").disabled=rows.length===0;$("next").disabled=!nextCursor;$("search-result").textContent=rows.length?rows.length+" coincidencias en esta página. Seleccione la correspondiente al recibo; si no puede distinguirla, deténgase.":"No hay movimientos coincidentes.";}
 $("search").addEventListener("click",()=>void run(()=>search(null)));
 $("next").addEventListener("click",()=>void run(()=>search(nextCursor)));
 for(const name of ["number","ref","date","amount"])$(name).addEventListener("input",()=>{$("confirm").checked=false;});
 $("action").addEventListener("input",()=>{$("confirm-link").checked=false;});
 $("find").addEventListener("click",()=>void run(async()=>{clearTarget();const found=await api.target(evidence);if(disposed)return;if(found.state!=="matched"){$("target").textContent=found.state==="completed"?"Renovación registrada; no se presume conciliación permanente.":found.state==="requires_review"?"Requiere revisión financiera.":"No hay un expediente con recibo y evidencia coincidentes.";return;}target=found;$("target").textContent=(found.kind==="renewal"?"Renovación":"Alta")+" · "+found.planCode+(found.memberNumber?" · "+found.memberNumber:" · Sin número definitivo");const names={link:"Vincular expediente",recheck:"Revalidar vínculo",renewal:"Completar renovación aprobada"};if(found.actions.length){$("action").replaceChildren(...found.actions.map(a=>new Option(names[a],a)));$("action").disabled=false;}else status("No hay operación habilitada para este expediente.");}));
 $("inspect").addEventListener("click",()=>void run(async()=>{reset();const selected=rows.find(r=>r.movementId===$("movement").value);if(!selected)throw Error("MOVEMENT_NOT_SELECTED");const result=await api.inspect(selected.movementId);if(result.amountCents!==undefined&&result.amountCents!==selected.amountCents)throw Error("MOVEMENT_CHANGED");if(result.occurredOn!==undefined&&result.occurredOn!==selected.occurredOn)throw Error("MOVEMENT_CHANGED");if(!disposed)display(result);}));
 $("save").addEventListener("click",()=>void run(async()=>{const result=await api.attest(evidence,{number:$("number").value,reference:$("ref").value,receiptDate:$("date").value,amount:$("amount").value,confirmed:$("confirm").checked});if(disposed)return;display(result);for(const name of ["number","ref","date","amount"])$(name).value="";status("Comprobación registrada. No se ha creado un ingreso.");}));
 $("execute").addEventListener("click",()=>void run(async()=>{if(!target||!target.actions.includes($("action").value))throw Error("INVALID_TARGET");const current=await api.target(evidence);if(current.state!=="matched"||current.targetId!==target.targetId||!current.actions.includes($("action").value))throw Error("TARGET_CHANGED");const result=await api.act($("action").value,target.targetId,evidence,$("confirm-link").checked);if(disposed)return;display(result.proof);status(result.state==="renewed"?"Renovación confirmada: "+result.startDate+" a "+result.expirationDate:result.state==="verified_at_check"?"Vínculo comprobado en "+result.checkedAt+"; no es garantía permanente.":result.state==="requires_review"?"Requiere revisión financiera.":"Vínculo registrado; requiere comprobación actualizada.");}));
 return ()=>{disposed=true;evidence=null;root.replaceChildren();};
}

/** Mount only after the host's existing sensitive Finance gate has been verified.
 * This is a presentation/session boundary; server permission checks remain mandatory.
 */
export function attachFinanceOperator({root,container,enabled,host,baseUrl,access,headers,request=fetch}){
 if(enabled!==true||host!=="demo.instituva.com"||baseUrl!==STAGE||typeof access!=="function"||!access()||container.hidden||document.hidden||!root.isConnected){root.remove();return ()=>{};}
 let closed=false,dispose=null,observer=null;
 const abort=new AbortController();
 function close(){
  if(closed)return;closed=true;abort.abort();observer?.disconnect();
  dispose?.();dispose=null;root.replaceChildren();root.remove();
 }
 const allowed=()=>{if(closed)return false;let valid=false;try{valid=root.isConnected&&!container.hidden&&!document.hidden&&access()===true;}catch{}if(!valid)close();return valid;};
 const guard=()=>{allowed();};
 document.addEventListener("visibilitychange",guard,{signal:abort.signal});
 window.addEventListener("pagehide",close,{signal:abort.signal});
 window.addEventListener("storage",guard,{signal:abort.signal});
 root.addEventListener("focusin",guard,{signal:abort.signal});
 root.addEventListener("click",guard,{capture:true,signal:abort.signal});
 observer=new MutationObserver(guard);observer.observe(container,{attributes:true,attributeFilter:["hidden","style"]});
 const button=document.createElement("button");button.type="button";button.className="button secondary";button.textContent="Conciliación de membresías";
 const body=document.createElement("div");root.replaceChildren(button,body);
 button.addEventListener("click",()=>{
  if(!allowed())return;
  if(dispose){dispose();dispose=null;button.textContent="Conciliación de membresías";return;}
  const api=createTransport({enabled,host,baseUrl,allowed,headers,request});
  dispose=mountFinanceOperator(body,api);button.textContent="Cerrar conciliación de membresías";
 },{signal:abort.signal});
 return close;
}
