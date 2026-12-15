"use strict";
// Use only an ordinary Supabase client carrying the executive user's session.
// No service_role, database password, organization or actor arguments.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const allowed=new Set(["FORBIDDEN","REVISION_CONFLICT","INVALID_TRANSITION","SELF_APPROVAL","MEMBER_CHANGED","PLAN_OR_AMOUNT_CHANGED","PLAN_NOT_ENABLED","PLAN_NOT_AVAILABLE","TERM_REVIEW_REQUIRED","INVALID_COURTESY","RECEIPT_NOT_VERIFIED","DUPLICATE_RECEIPT","EXECUTIVE_APPROVAL_REQUIRED"]);
async function activateApproved(supabase,applicationId,revision){
 if(typeof supabase?.rpc!=="function"||typeof applicationId!=="string"||!uuid.test(applicationId)||!Number.isInteger(revision)||revision<1||revision>2147483647)throw Error("INVALID_REQUEST");
 let response;
 try{response=await supabase.rpc("membership_activate_approved",{p_application:applicationId,p_revision:revision});}
 catch{throw Error("ACTIVATION_UNCONFIRMED");}
 if(response?.error)throw Error(allowed.has(response.error.message)?response.error.message:"ACTIVATION_UNCONFIRMED");
 if(typeof response?.data!=="string"||!uuid.test(response.data))throw Error("ACTIVATION_UNCONFIRMED");
 return response.data;
}
module.exports={activateApproved};
