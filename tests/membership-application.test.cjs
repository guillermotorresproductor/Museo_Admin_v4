"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const base=require("../docs/memberships/mmpr-program-2026-v1.json");
const {anniversary,formRequirements,normalizeRequest,createMembershipService}=require("../js/membership-application.cjs");
const catalog={...base,status:"published"};
const today="2026-12-14";
const holder={kind:"person",name:"Persona ficticia",contactName:"Contacto ficticio",email:"test@example.invalid"};
const adult={name:"Persona ficticia",kind:"adult",group:0};
const input=(over={})=>({planCode:"individual",holder,beneficiaries:[adult],requestedStart:today,...over});
const session=(actorId,tenantId="A",executive=false)=>({actorId,tenantId,executive});
function fixture(){
 let state={apps:[],members:[],audit:[],claims:[],sequences:{},evidence:{},decisions:{},receipts:{}},auditFails=false;
 const repo={transaction:async fn=>{
  const next=structuredClone(state);
  const tx={
   authorize:async(s,p)=>s?.actorId&&s.tenantId&&(p!=="membership.executive.activate"||s.executive)?{...s,active:true,today}:null,
   getPublishedCatalog:async()=>catalog,getCatalogVersion:async(_,v)=>v===catalog.catalog_version?catalog:null,
   findRequest:async(t,k)=>next.apps.find(a=>a.tenantId===t&&a.requestKey===k),
   insertApplication:async a=>{const item={...a,id:"app-"+(next.apps.length+1)};next.apps.push(item);return item;},
   getApplicationForUpdate:async(t,id)=>next.apps.find(a=>a.tenantId===t&&a.id===id),
   saveApplication:async(a,r)=>{const i=next.apps.findIndex(x=>x.id===a.id&&x.tenantId===a.tenantId&&x.revision===r);if(i<0)throw Error("REVISION_CONFLICT");next.apps[i]=a;},
   appendAudit:async a=>{if(auditFails)throw Error("AUDIT_UNAVAILABLE");next.audit.push(a);},
   getVerifiedEvidence:async(t,id,r)=>next.evidence[t+":"+id+":"+r],
   getApprovedExecutiveDecision:async(t,id,r)=>next.decisions[t+":"+id+":"+r],
   getVerifiedReceipt:async(t,id,r)=>next.receipts[t+":"+id+":"+r],
   claimReceipt:async(t,id,n,a)=>{if(next.claims.some(x=>x.t===t&&(x.id===id||x.n===n)))throw Error("DUPLICATE_RECEIPT");next.claims.push({t,id,n,a});},
   allocateMemberNumber:async(t,y)=>{const k=t+":"+y;next.sequences[k]=(next.sequences[k]||0)+1;return y+"-"+next.sequences[k];},
   createMember:async m=>{const saved={...m,id:"member-"+(next.members.length+1)};next.members.push(saved);return saved;}
  };
  const result=await fn(tx);state=next;return structuredClone(result);
 }};
 const service=createMembershipService(repo);
 const evidence=(a,actor="reviewer",extra={})=>{state.evidence[a.tenantId+":"+a.id+":"+a.revision]={id:"evidence",identityVerified:true,eligibilityVerified:true,guardianVerified:true,agreementVerified:true,reviewerId:actor,...extra};};
 const decision=(a,actor="executive")=>{state.decisions[a.tenantId+":"+a.id+":"+a.revision]={id:"decision",approved:true,approvedBy:actor};};
 const receipt=(a,amount=a.data.amountCents,number="TEST-001")=>{state.receipts[a.tenantId+":"+a.id+":"+a.revision]={id:number,number,verified:true,amountCents:amount,currency:"USD"};};
 const prepare=async(key="one",payload=input(),tenant="A")=>{
  const a=await service.submit(session("clerk",tenant),key,payload);evidence(a);
  const b=await service.review(session("reviewer",tenant),a.id,a.revision);decision(b);receipt(b);return b;
 };
 return {service,evidence,decision,receipt,prepare,state:()=>structuredClone(state),failAudit:()=>{auditFails=true;}};
}
test("form requirements follow the catalog and family capacity",()=>{
 assert.equal(formRequirements(catalog,"pequenos-melomanos").guardianRequired,true);
 assert.equal(formRequirements(catalog,"benefactor").groups,10);
 assert.deepEqual(formRequirements(catalog,"corporativo").holderKinds,["organization"]);
 const kids=[{name:"Menor A",kind:"minor",group:0},{name:"Menor B",kind:"minor",group:0}];
 assert.equal(normalizeRequest(catalog,input({planCode:"pequenos-melomanos",beneficiaries:kids}),today).amountCents,3500);
 const family=[{...adult,group:1},...Array.from({length:3},(_,i)=>({name:"Menor "+i,kind:"minor",group:1}))];
 assert.equal(normalizeRequest(catalog,input({planCode:"familiar",beneficiaries:family}),today).amountCents,10000);
 assert.throws(()=>normalizeRequest(catalog,input({planCode:"familiar",beneficiaries:[...family,{name:"Menor adicional",kind:"minor",group:1}]}),today),/INVALID_FAMILY_SIZE/);
 assert.throws(()=>normalizeRequest(catalog,input({planCode:"benefactor"}),today),/INVALID_HOLDER_KIND/);
 assert.equal(normalizeRequest(catalog,input({planCode:"comunidad-especial",beneficiaries:[kids[0]]}),today).amountCents,2500);
 assert.throws(()=>normalizeRequest(catalog,input({beneficiaries:[kids[0]]}),today),/INVALID_INDIVIDUAL/);
 assert.equal(normalizeRequest(catalog,input({planCode:"socio-ejecutivo",beneficiaries:[{...adult,group:1}]}),today).amountCents,100000);
});
test("intake rejects spoofed state, price, tenant, invalid dates and duplicate children",()=>{
 for(const extra of [{tenantId:"B"},{status:"Activo"},{amountCents:1},{receipt:"fake"},{approved:true}])assert.throws(()=>normalizeRequest(catalog,input(extra),today),/INVALID_FIELDS/);
 assert.throws(()=>normalizeRequest(catalog,input({requestedStart:"2027-02-30"}),today),/INVALID_DATE/);
 assert.throws(()=>normalizeRequest(catalog,input({requestedStart:"2026-12-13"}),today),/BACKDATED_REQUEST/);
 assert.throws(()=>normalizeRequest(catalog,input({planCode:"pequenos-melomanos",beneficiaries:[{name:"A",kind:"minor",group:0},{name:"A",kind:"minor",group:0}]}),today),/DUPLICATE_BENEFICIARY/);
 assert.equal(anniversary("2028-02-29"),"2029-02-28");
});
test("tenant separation, evidence, permissions and revision conflicts fail closed",async()=>{
 const f=fixture(),s=f.service;
 const a=await s.submit(session("clerk"),"one",input());
 assert.equal(a.state,"pending_review");assert.deepEqual(await s.submit(session("clerk"),"one",input()),a);
 await assert.rejects(s.submit(session("other"),"one",input()),/REQUEST_KEY_CONFLICT/);
 await assert.rejects(s.review(session("reviewer","B"),a.id,1),/NOT_FOUND/);
 await assert.rejects(s.review(session("reviewer"),a.id,1),/IDENTITY_NOT_VERIFIED/);
 f.evidence(a);
 const b=await s.review(session("reviewer"),a.id,1);
 await assert.rejects(s.review(session("reviewer"),a.id,1),/REVISION_CONFLICT/);
 await assert.rejects(s.activate(session("clerk"),b.id,2),/FORBIDDEN/);
 await assert.rejects(s.activate(session("clerk","A",true),b.id,2),/SELF_APPROVAL/);
 await assert.rejects(s.activate(session("executive","A",true),b.id,2),/EXECUTIVE_APPROVAL_REQUIRED/);
 f.decision(b);await assert.rejects(s.activate(session("executive","A",true),b.id,2),/RECEIPT_NOT_VERIFIED/);
 assert.equal(f.state().members.length,0);
});
test("verified payment, executive decision and audit commit together; duplicate receipt rejected",async()=>{
 const f=fixture(),s=f.service;
 const a=await f.prepare();f.receipt(a,4999);
 await assert.rejects(s.activate(session("executive","A",true),a.id,2),/RECEIPT_NOT_VERIFIED/);
 f.receipt(a);
 const {application,member}=await s.activate(session("executive","A",true),a.id,2);
 assert.equal(application.state,"approved");assert.equal(member.endExclusive,"2027-12-14");
 assert.equal(member.memberNumber,"2026-1");assert.equal(f.state().audit.length,3);
 const b=await f.prepare("two");
 await assert.rejects(s.activate(session("executive","A",true),b.id,2),/DUPLICATE_RECEIPT/);
 f.receipt(b,5000,"TEST-002");f.failAudit();
 await assert.rejects(s.activate(session("executive","A",true),b.id,2),/AUDIT_UNAVAILABLE/);
 assert.equal(f.state().members.length,1);assert.equal(f.state().claims.length,1);
 assert.equal(f.state().apps[1].state,"pending_approval");
});
test("a minor in any classification requires verified guardian evidence",async()=>{
 const f=fixture(),s=f.service;
 const a=await s.submit(session("clerk"),"minor",input({planCode:"comunidad-especial",beneficiaries:[{name:"Menor ficticio",kind:"minor",group:0}]}));
 f.evidence(a,"reviewer",{guardianVerified:false});
 await assert.rejects(s.review(session("reviewer"),a.id,1),/GUARDIAN_NOT_VERIFIED/);
});
test("courtesy is approved without receipt; founder intake closed without dates",async()=>{
 const f=fixture(),s=f.service;
 const a=await f.prepare("courtesy",input({planCode:"cortesia-anual"}));
 const {member}=await s.activate(session("executive","A",true),a.id,2);
 assert.equal(member.receipt,null);assert.equal(f.state().claims.length,0);
 await assert.rejects(s.submit(session("clerk"),"founder",input({planCode:"socio-fundador"})),/PLAN_UNAVAILABLE/);
});
