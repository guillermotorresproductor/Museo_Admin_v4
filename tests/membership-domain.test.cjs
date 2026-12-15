"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const catalog=require("../docs/memberships/mmpr-program-2026-v1.json");
const {quote,remaining,canOffer,entitlementRules}=require("../js/membership-domain.cjs");
test("official catalog has 14 published classifications plus one internal courtesy plan",()=>{
 assert.equal(catalog.plans.length,15);assert.equal(new Set(catalog.plans.map(p=>p.code)).size,15);
 assert.equal(catalog.plans.filter(p=>p.source==="official_program").length,14);
 assert.equal(catalog.general_benefits.length,10);
});
test("exact fixed prices and sibling arithmetic in integer cents",()=>{
 for(const [code,price] of Object.entries({"individual":5000,"familiar":10000,"comunidad-especial":2500,"amigo-musica":25000,"colaborador-cultural":50000,"socio-ejecutivo":100000,"socio-fundador":100000,"fundador-distinguido":250000,"fundador-patron":500000,"patrocinador":250000,"corporativo":500000,"benefactor":1000000,"cortesia-anual":0}))assert.equal(quote(catalog,code),price);
 assert.equal(quote(catalog,"pequenos-melomanos"),2000);
 assert.equal(quote(catalog,"pequenos-melomanos",{children:3}),5000);
 for(const children of [0,-1,1.5,Infinity])assert.throws(()=>quote(catalog,"pequenos-melomanos",{children}),/INVALID_CHILD_COUNT/);
 assert.throws(()=>quote(catalog,"individual",{customCents:0}),/FIXED_PRICE/);
});
test("mecenas requires a negotiated amount at or above the official minimum",()=>{
 assert.throws(()=>quote(catalog,"mecenas-musical"),/CUSTOM_AGREEMENT_REQUIRED/);
 assert.throws(()=>quote(catalog,"mecenas-musical",{customCents:2499999}),/CUSTOM_AGREEMENT_REQUIRED/);
 assert.equal(quote(catalog,"mecenas-musical",{customCents:2500000}),2500000);
});
test("founder inheritance preserves executive rights but recognition is distinct from term",()=>{
 const r=entitlementRules(catalog,"fundador-patron");
 assert.equal(r.families,3);assert.equal(r.courtesy_passes,10);assert.equal(r.permanent_recognition,true);
 assert.equal(catalog.institutional_rules.founder_renewal,null);
});
test("founder sales blocked until approved window; courtesy never public",()=>{
 for(const code of ["socio-fundador","fundador-distinguido","fundador-patron"])assert.equal(canOffer(catalog,code,{date:"2026-12-14"}),false);
 const fixture={...catalog,institutional_rules:{...catalog.institutional_rules,inaugural_start:"2099-01-01",inaugural_end:"2099-01-31"}};
 assert.equal(canOffer(fixture,"socio-fundador",{date:"2099-01-15"}),true);
 assert.equal(canOffer(fixture,"socio-fundador",{date:"2099-02-01"}),false);
 assert.equal(canOffer(catalog,"cortesia-anual",{channel:"public"}),false);
 assert.equal(canOffer(catalog,"individual",{channel:"public"}),false);
 const published={...catalog,status:"published"};
 assert.equal(canOffer(published,"individual",{channel:"public"}),true);
 assert.equal(canOffer(published,"cortesia-anual",{channel:"public"}),false);
});
test("corporate pass and family allocations match official catalog; overdraw rejected",()=>{
 for(const [code,p,f] of [["patrocinador",25,3],["corporativo",50,6],["benefactor",100,10]]){
  const r=entitlementRules(catalog,code);assert.equal(r.courtesy_passes,p);assert.equal(r.family_memberships,f);
 }
 assert.equal(remaining(100,25),75);assert.equal(remaining(5,5),0);assert.throws(()=>remaining(5,6),/INVALID_BENEFIT_BALANCE/);
});
test("undefined commercial parameters remain unset and no tenant ID is hardcoded",()=>{
 const r=catalog.institutional_rules;
 for(const value of Object.values(r.discounts))assert.equal(value,null);
 for(const key of ["courtesy_pass_validity","founder_renewal","corporate_renewal","public_payment_method"])assert.equal(r[key],null);
 assert.equal(Object.hasOwn(catalog,"museum_id"),false);
});
