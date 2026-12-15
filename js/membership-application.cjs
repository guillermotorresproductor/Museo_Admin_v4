"use strict";
const {planByCode,entitlementRules,quote,canOffer}=require("./membership-domain.cjs");

const fail=code=>{throw Error(code);};
const requiredText=(value,max=160)=>{
 if(typeof value!=="string"||!value.trim()||value.trim().length>max)fail("INVALID_TEXT");
 return value.trim();
};
function dateOnly(value){
 if(typeof value!=="string"||!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value))fail("INVALID_DATE");
 const d=new Date(value+"T00:00:00Z");
 if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==value)fail("INVALID_DATE");
 return value;
}
// Exclusive anniversary: the last valid day is the day before this date.
function anniversary(value){
 const [year,month,day]=dateOnly(value).split("-").map(Number);
 if(year>=9999)fail("INVALID_DATE");
 const last=new Date(Date.UTC(year+1,month,0)).getUTCDate();
 return new Date(Date.UTC(year+1,month-1,Math.min(day,last))).toISOString().slice(0,10);
}
function exactKeys(value,allowed){
 if(!value||typeof value!=="object"||Array.isArray(value)||Object.keys(value).some(k=>!allowed.includes(k)))fail("INVALID_FIELDS");
}
function formRequirements(catalog,code){
 const plan=planByCode(catalog,code),r=entitlementRules(catalog,code);
 return {
  holderKinds:r.corporate?["organization"]:r.custom_agreement_required?["person","organization"]:["person"],
  beneficiaryMode:r.max_age!==undefined?"children":r.families?"families":r.family_memberships?"corporate_families":r.minors!==undefined?"family":r.custom_agreement_required?"agreement":"individual",
  groups:r.families||r.family_memberships||(r.minors!==undefined?1:0),
  adultsPerFamily:2,minorsPerFamily:3,eligibilityVerificationRequired:!!(r.valid_id_required||r.max_age!==undefined||r.minors!==undefined||r.families||r.family_memberships),
  individualAdultOnly:r.adults===1,
  negotiatedAmountRequired:plan.billing_period==="annual_from",guardianRequired:r.max_age!==undefined,
  inauguralOnly:!!r.inaugural_only,receiptRequired:!r.internal_only,customAgreementRequired:!!r.custom_agreement_required
 };
}
// A deliberately narrow intake: status, receipt, price, tenant and actor are never accepted from the form.
function normalizeRequest(catalog,input,today,channel="internal"){
 exactKeys(input,["planCode","holder","beneficiaries","requestedStart","consents","customCents"]);
 const start=dateOnly(input.requestedStart);dateOnly(today);
 if(start<today)fail("BACKDATED_REQUEST");
 const code=requiredText(input.planCode,80),r=entitlementRules(catalog,code),f=formRequirements(catalog,code);
 if(!canOffer(catalog,code,{channel,date:today}))fail("PLAN_UNAVAILABLE");
 exactKeys(input.holder,["kind","name","contactName","email","phone"]);
 const h=input.holder;
 if(!f.holderKinds.includes(h.kind))fail("INVALID_HOLDER_KIND");
 const email=requiredText(h.email,254).toLowerCase();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fail("INVALID_EMAIL");
 const holder={kind:h.kind,name:requiredText(h.name),contactName:requiredText(h.contactName),email,phone:h.phone?requiredText(h.phone,40):null};
 if(!Array.isArray(input.beneficiaries)||input.beneficiaries.length>100)fail("INVALID_BENEFICIARIES");
 const beneficiaries=input.beneficiaries.map(b=>{
  exactKeys(b,["name","kind","group"]);
  if(!["adult","minor"].includes(b.kind)||!Number.isSafeInteger(b.group)||b.group<0)fail("INVALID_BENEFICIARY");
  return {name:requiredText(b.name),kind:b.kind,group:b.group};
 });
 // Reject identical entries, not identical names across different family groups.
 const keys=beneficiaries.map(b=>JSON.stringify([b.name.toLowerCase(),b.kind,b.group]));
 if(new Set(keys).size!==keys.length)fail("DUPLICATE_BENEFICIARY");
 if(f.beneficiaryMode==="children"){
  if(!beneficiaries.length||beneficiaries.some(b=>b.kind!=="minor"||b.group!==0))fail("INVALID_CHILD_GROUP");
 }else if(f.groups){
  if(beneficiaries.some(b=>b.group<1||b.group>f.groups))fail("INVALID_FAMILY_GROUP");
  for(let i=1;i<=f.groups;i++){
   const g=beneficiaries.filter(b=>b.group===i);
   if(!g.length&&(f.beneficiaryMode==="corporate_families"||f.beneficiaryMode==="families"))continue;
   // Family composition is inherited from the published family plan; review institutional policy before activation.
   if(g.filter(b=>b.kind==="adult").length<1||g.filter(b=>b.kind==="adult").length>2||g.filter(b=>b.kind==="minor").length>3)fail("INVALID_FAMILY_SIZE");
  }
   if(f.beneficiaryMode==="families"&&!beneficiaries.length)fail("INVALID_FAMILY_SIZE");
 }else if(f.beneficiaryMode==="agreement"){
  if(beneficiaries.length)fail("AGREEMENT_BENEFICIARIES_PENDING");
 }else if(beneficiaries.length!==1||(f.individualAdultOnly&&beneficiaries[0].kind!=="adult")||beneficiaries[0].group!==0)fail("INVALID_INDIVIDUAL");
 const c=input.consents||{};
 exactKeys(c,["email","sms","analytics"]);
 for(const value of Object.values(c))if(typeof value!=="boolean")fail("INVALID_CONSENT");
 const amountCents=quote(catalog,code,{children:f.beneficiaryMode==="children"?beneficiaries.length:1,customCents:input.customCents??null});
 return {planCode:code,catalogVersion:catalog.catalog_version,holder,beneficiaries,start,amountCents,consents:{email:c.email===true,sms:c.sms===true,analytics:c.analytics===true}};
}
// Repository is a trusted SERVER adapter, not browser state. Each operation must execute in a single DB transaction.
// actor and tenant must be derived from the authenticated server session and revalidated by tx.authorize.
// getApplicationForUpdate locks the row. Unique request keys/receipt claims/number sequences are DB constraints.
function createMembershipService(repository){
 const checked=async(tx,session,permission)=>{
  const ctx=await tx.authorize(session,permission);
  if(!ctx?.tenantId||!ctx?.actorId||ctx.active!==true)fail("FORBIDDEN");
  dateOnly(ctx.today);return ctx;
 };
 const load=async(tx,ctx,id,revision,state)=>{
  const a=await tx.getApplicationForUpdate(ctx.tenantId,requiredText(id,100));
  if(!a||a.tenantId!==ctx.tenantId)fail("NOT_FOUND");
  if(a.revision!==revision)fail("REVISION_CONFLICT");
  if(a.state!==state)fail("INVALID_TRANSITION");
  return a;
 };
 const save=async(tx,ctx,prior,next,action)=>{
  const updated={...next,revision:prior.revision+1};
  await tx.saveApplication(updated,prior.revision);
  await tx.appendAudit({tenantId:ctx.tenantId,applicationId:updated.id,actorId:ctx.actorId,action,revision:updated.revision});
  return updated;
 };
 return {
  async submit(session,requestKey,input){
   return repository.transaction(async tx=>{
    const ctx=await checked(tx,session,"memberships.manage");
    const key=requiredText(requestKey,100);
    const catalog=await tx.getPublishedCatalog(ctx.tenantId);
    if(!catalog||catalog.status!=="published")fail("CATALOG_UNAVAILABLE");
    const data=normalizeRequest(catalog,input,ctx.today);
    const existing=await tx.findRequest(ctx.tenantId,key);
    if(existing){
     if(existing.submittedBy!==ctx.actorId||JSON.stringify(existing.data)!==JSON.stringify(data))fail("REQUEST_KEY_CONFLICT");
     return existing;
    }
    const a=await tx.insertApplication({tenantId:ctx.tenantId,requestKey:key,submittedBy:ctx.actorId,state:"pending_review",revision:1,data});
    await tx.appendAudit({tenantId:ctx.tenantId,applicationId:a.id,actorId:ctx.actorId,action:"submitted",revision:1});
    return a;
   });
  },
  async review(session,id,revision){
   return repository.transaction(async tx=>{
    const ctx=await checked(tx,session,"memberships.manage");
    const a=await load(tx,ctx,id,revision,"pending_review");
    const catalog=await tx.getCatalogVersion(ctx.tenantId,a.data.catalogVersion);
    if(!catalog||!catalog.plans.some(p=>p.code===a.data.planCode))fail("CATALOG_UNAVAILABLE");
    const f=formRequirements(catalog,a.data.planCode);
    // Evidence is independently recorded by the authorized verification workflow, never a client checkbox.
    const e=await tx.getVerifiedEvidence(ctx.tenantId,a.id,a.revision);
    if(!e||e.identityVerified!==true||e.reviewerId!==ctx.actorId)fail("IDENTITY_NOT_VERIFIED");
    if(f.eligibilityVerificationRequired&&e.eligibilityVerified!==true)fail("ELIGIBILITY_NOT_VERIFIED");
    if((f.guardianRequired||a.data.beneficiaries.some(b=>b.kind==="minor"))&&e.guardianVerified!==true)fail("GUARDIAN_NOT_VERIFIED");
    if(f.customAgreementRequired&&e.agreementVerified!==true)fail("AGREEMENT_NOT_VERIFIED");
    return save(tx,ctx,a,{...a,state:"pending_approval",reviewedBy:ctx.actorId,evidenceId:requiredText(e.id,100)},"reviewed");
   });
  },
  async activate(session,id,revision){
   return repository.transaction(async tx=>{
    // Existing executive workflow adapter must map this capability to its actual governed permission.
    const ctx=await checked(tx,session,"membership.executive.activate");
    const a=await load(tx,ctx,id,revision,"pending_approval");
    if(ctx.actorId===a.submittedBy||ctx.actorId===a.reviewedBy)fail("SELF_APPROVAL");
    const catalog=await tx.getCatalogVersion(ctx.tenantId,a.data.catalogVersion);
    if(!catalog)fail("CATALOG_UNAVAILABLE");
    const f=formRequirements(catalog,a.data.planCode);
    // Recheck the CURRENT offer policy; do not activate closed founder programs from stale snapshots.
    const current=await tx.getPublishedCatalog(ctx.tenantId);
    if(!current||current.status!=="published"||!canOffer(current,a.data.planCode,{date:ctx.today}))fail("PLAN_UNAVAILABLE");
    const decision=await tx.getApprovedExecutiveDecision(ctx.tenantId,a.id,a.revision);
    if(!decision||decision.approved!==true||decision.approvedBy!==ctx.actorId)fail("EXECUTIVE_APPROVAL_REQUIRED");
    if(a.data.start<ctx.today)fail("START_DATE_REVIEW_REQUIRED");
    if(f.inauguralOnly&&current.institutional_rules.founder_initial_term!=="annual_from_start")fail("FOUNDER_TERM_UNDEFINED");
    // Custom benefits and effective term for negotiated agreements need their own implementation.
    if(f.customAgreementRequired)fail("CUSTOM_ACTIVATION_NOT_IMPLEMENTED");
    let receipt=null;
    if(f.receiptRequired){
     receipt=await tx.getVerifiedReceipt(ctx.tenantId,a.id,a.revision);
     if(!receipt||receipt.verified!==true||receipt.amountCents!==a.data.amountCents||receipt.currency!==catalog.currency)fail("RECEIPT_NOT_VERIFIED");
     receipt={id:requiredText(receipt.id,100),number:requiredText(receipt.number,100),amountCents:receipt.amountCents,currency:receipt.currency};
     await tx.claimReceipt(ctx.tenantId,receipt.id,receipt.number,a.id);
    }
    // Must use a tenant-scoped sequence under transaction, not count(*) + 1.
    const memberNumber=await tx.allocateMemberNumber(ctx.tenantId,Number(a.data.start.slice(0,4)));
    const member=await tx.createMember({tenantId:ctx.tenantId,applicationId:a.id,memberNumber,holder:a.data.holder,beneficiaries:a.data.beneficiaries,consents:a.data.consents,planCode:a.data.planCode,catalogVersion:a.data.catalogVersion,start:a.data.start,endExclusive:anniversary(a.data.start),receipt,decisionId:requiredText(decision.id,100),approvedBy:ctx.actorId,permanentRecognition:!!entitlementRules(catalog,a.data.planCode).permanent_recognition});
    const saved=await save(tx,ctx,a,{...a,state:"approved",memberId:member.id,approvedBy:ctx.actorId},"approved");
    return {application:saved,member};
   });
  }
 };
}
module.exports={dateOnly,anniversary,formRequirements,normalizeRequest,createMembershipService};
