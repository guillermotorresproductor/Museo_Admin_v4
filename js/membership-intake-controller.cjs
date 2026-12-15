"use strict";
const {submitRequest,getRequestStatus}=require("./membership-intake-client.cjs");
const {normalizeRequest}=require("./membership-application.cjs");
// Presentation-independent controller. The injected client must be the existing authenticated
// institutional client; there is no fallback to direct table writes or the legacy bridge.
function createIntakeController({client,organizationId,catalog,today,makeRequestKey}){
 if(typeof makeRequestKey!=="function")throw Error("INVALID_REQUEST");
 let busy=false,pending=null;
 return {
  async submit(form){
   if(busy)throw Error("REQUEST_IN_PROGRESS");
   // Explicit first/last name fields; never split a person's name heuristically.
   const {firstName,lastName,contactName,phone,email,beneficiaries,planCode,consents}=form;
   if(typeof firstName!=="string"||!firstName.trim()||typeof lastName!=="string"||!lastName.trim())throw Error("INVALID_REQUEST");
   const normalized=normalizeRequest(catalog,{planCode,holder:{kind:"person",name:firstName.trim()+" "+lastName.trim(),contactName,email,phone},beneficiaries,requestedStart:today,consents},today);
   const input={catalogVersion:normalized.catalogVersion,planCode,firstName:firstName.trim(),lastName:lastName.trim(),email:normalized.holder.email,contactName:normalized.holder.contactName,phone:normalized.holder.phone,consents:normalized.consents,beneficiaries:normalized.beneficiaries};
   const fingerprint=JSON.stringify(input);
   // On an ambiguous transport error, retain the same key for the exact same request.
   // Editing an unresolved request is not silently allowed to create a second member.
   if(pending&&pending.fingerprint!==fingerprint)throw Error("UNRESOLVED_REQUEST");
   if(!pending)pending={fingerprint,key:makeRequestKey(),id:null};
   busy=true;
   try{
    if(!pending.id)pending.id=await submitRequest(client,organizationId,pending.key,input);
    const status=await getRequestStatus(client,pending.id);
    const priceChanged=status.expectedCents!==normalized.amountCents;
    pending=null;
    return {status,priceChanged};
   }finally{busy=false;}
  }
 };
}
module.exports={createIntakeController};
