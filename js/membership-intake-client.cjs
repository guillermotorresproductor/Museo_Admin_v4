"use strict";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validId=v=>typeof v==="string"&&uuid.test(v);
const validRevision=v=>Number.isInteger(v)&&v>0&&v<=2147483647;
const errors=new Set(["FORBIDDEN","INVALID_REQUEST","INVALID_CONTACT","CONTACT_REQUIRED","INVALID_CONSENT","INVALID_BENEFICIARIES","INVALID_PRICE","PLAN_NOT_ENABLED","PLAN_NOT_AVAILABLE","PLAN_CHANGED","REQUEST_KEY_CONFLICT","REVISION_CONFLICT","MEMBER_CHANGED","DUPLICATE_RECEIPT","RECEIPT_NOT_VERIFIED","EVIDENCE_REQUIRED","EXECUTIVE_CASE_NOT_READY"]);
async function command(client,name,args,expectId){
 if(typeof client?.rpc!=="function")throw Error("INVALID_REQUEST");
 let r;try{r=await client.rpc(name,args);}catch{throw Error("OPERATION_UNCONFIRMED");}
 if(!r||r.error)throw Error(errors.has(r?.error?.message)?r.error.message:"OPERATION_UNCONFIRMED");
 if(expectId&&!validId(r.data))throw Error("OPERATION_UNCONFIRMED");
 return expectId?r.data:undefined;
}
async function submitRequest(client,organizationId,requestKey,{catalogVersion,planCode,firstName,lastName,email,beneficiaries,contactName,phone,consents={}}={}){
 if(!validId(organizationId)||typeof requestKey!=="string"||!requestKey.trim()||!["individual","familiar","pequenos-melomanos","cortesia-anual"].includes(planCode)||!Array.isArray(beneficiaries))throw Error("INVALID_REQUEST");
 return command(client,"membership_submit_request",{p_org:organizationId,p_key:requestKey,p_version:catalogVersion,p_code:planCode,p_first:firstName,p_last:lastName,p_email:email,p_beneficiaries:beneficiaries.map(b=>({name:b.name,kind:b.kind,group:b.group})),p_contact:{...(contactName===undefined?{}:{contactName}),...(phone===undefined?{}:{phone}),consents:{...consents}}},true);
}
async function recordVerifiedReceipt(client,applicationId,revision,{number,sourceReference,amountCents}={}){
 if(!validId(applicationId)||!validRevision(revision)||!Number.isSafeInteger(amountCents)||amountCents<=0||typeof number!=="string"||!number.trim()||typeof sourceReference!=="string"||!sourceReference.trim())throw Error("INVALID_REQUEST");
 return command(client,"membership_record_verified_receipt",{p_app:applicationId,p_revision:revision,p_number:number,p_source:sourceReference,p_cents:amountCents},false);
}
async function reviewRequest(client,applicationId,revision,evidenceReference){
 if(!validId(applicationId)||!validRevision(revision)||typeof evidenceReference!=="string"||evidenceReference.trim().length<3)throw Error("INVALID_REQUEST");
 return command(client,"membership_review_request",{p_app:applicationId,p_revision:revision,p_reference:evidenceReference},true);
}
async function getRequestStatus(client,applicationId){
 if(!validId(applicationId)||typeof client?.rpc!=="function")throw Error("INVALID_REQUEST");
 let r;try{r=await client.rpc("membership_request_status",{p_app:applicationId});}catch{throw Error("OPERATION_UNCONFIRMED");}
 if(!r||r.error)throw Error(errors.has(r?.error?.message)?r.error.message:"OPERATION_UNCONFIRMED");
 const d=r.data;
 if(!d||d.applicationId!==applicationId||!validRevision(d.revision)||!["pending_review","pending_approval","approved"].includes(d.state)||!Number.isSafeInteger(d.expectedCents)||d.expectedCents<0||!Number.isSafeInteger(d.paidCents)||d.paidCents<0||d.currency!=="USD"||typeof d.receiptVerified!=="boolean")throw Error("OPERATION_UNCONFIRMED");
 return d;
}
module.exports={submitRequest,recordVerifiedReceipt,reviewRequest,getRequestStatus};
