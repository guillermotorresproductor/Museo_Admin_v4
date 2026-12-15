"use strict";
// Pure planning/validation functions. Authorization and persistence belong to the server.
// A catalog is scoped by its trusted tenant binding; never derive tenant from browser input.
function planByCode(catalog,code) {
 const p=catalog.plans.find(x=>x.code===code);
 if(!p) throw Error("UNKNOWN_PLAN");
 return p;
}
function entitlementRules(catalog,code,seen=new Set()) {
 if(seen.has(code))throw Error("CYCLIC_INHERITANCE");
 seen.add(code);const p=planByCode(catalog,code);
 const {inherits,...rules}=p.rules;
 return {...(inherits?entitlementRules(catalog,inherits,seen):{}),...rules};
}
function quote(catalog,code,{children=1,customCents=null}={}) {
 const p=planByCode(catalog,code);
 if(!Number.isSafeInteger(p.price_cents)||p.price_cents<0)throw Error("INVALID_PRICE");
 if(p.rules.sibling_cents!==undefined){
  if(!Number.isSafeInteger(children)||children<1)throw Error("INVALID_CHILD_COUNT");
  const total=p.price_cents+(children-1)*p.rules.sibling_cents;
  if(!Number.isSafeInteger(total))throw Error("INVALID_PRICE");
  return total;
 }
 if(children!==1)throw Error("UNSUPPORTED_CHILD_COUNT");
 if(p.billing_period==="annual_from"){
  if(!Number.isSafeInteger(customCents)||customCents<p.price_cents)throw Error("CUSTOM_AGREEMENT_REQUIRED");
  return customCents;
 }
 if(customCents!==null)throw Error("FIXED_PRICE");
 return p.price_cents;
}
function remaining(allocated,used) {
 if(!Number.isSafeInteger(allocated)||!Number.isSafeInteger(used)||allocated<0||used<0||used>allocated)throw Error("INVALID_BENEFIT_BALANCE");
 return allocated-used;
}
function canOffer(catalog,code,{channel="internal",date}={}) {
 const rules=entitlementRules(catalog,code);
 if(channel!=="internal"&&channel!=="public")throw Error("INVALID_CHANNEL");
 if(channel==="public"&&(catalog.status!=="published"||rules.internal_only))return false;
 if(rules.inaugural_only){
  const {inaugural_start:start,inaugural_end:end}=catalog.institutional_rules;
  if(!start||!end||!date||start>end)return false;
  return date>=start&&date<=end;
 }
 return true;
}
module.exports={planByCode,entitlementRules,quote,remaining,canOffer};
