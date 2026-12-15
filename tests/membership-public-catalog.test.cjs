"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const catalog=require("../docs/memberships/mmpr-program-2026-v1.json");
const {project,renderPreview}=require("../docs/memberships/public-catalog/build.cjs");
test("public projection contains the 14 official plans and no internal policy",()=>{
 const p=project(catalog),all=p.groups.flatMap(g=>g.plans);
 assert.equal(all.length,14);assert.equal(new Set(all.map(x=>x.code)).size,14);
 assert.ok(!all.some(x=>x.code==="cortesia-anual"));
 assert.equal(all.find(x=>x.code==="individual").priceCents,5000);
 assert.match(all.find(x=>x.code==="pequenos-melomanos").note,/\$15/);
 assert.match(all.find(x=>x.code==="socio-fundador").note,/período inaugural/);
 assert.match(all.find(x=>x.code==="corporativo").note,/pendientes/);
 assert.ok(!JSON.stringify(p).includes("institutional_rules"));
 assert.ok(!JSON.stringify(p).includes("public_payment_method"));
});
test("unknown private fields and nonpublic plans never become output",()=>{
 const c=structuredClone(catalog);c.plans[0].private="SECRET_TEST";c.institutional_rules.private="SECRET_TEST";c.plans.push({code:"not-public",name:"SECRET_TEST"});
 assert.ok(!JSON.stringify(project(c)).includes("SECRET_TEST"));
 c.plans[0].rules.internal_only=true;assert.throws(()=>project(c),/NONPUBLIC_PLAN/);
});
test("refuses missing, duplicated or malformed plans",()=>{
 const c=structuredClone(catalog);c.plans.push(c.plans[0]);assert.throws(()=>project(c),/DUPLICATE/);
 const b=structuredClone(catalog);b.plans[0].price_cents=12.5;assert.throws(()=>project(b),/PRICE/);
 const d=structuredClone(catalog);d.plans=d.plans.filter(p=>p.code!=="individual");assert.throws(()=>project(d),/MISSING/);
});
test("static preview is inert, has no public API, and escapes inserted markup",()=>{
 const c=structuredClone(catalog);c.plans[0].name='<img src=x onerror="alert(1)">';
 const h=renderPreview(project(c));
 assert.match(h,/noindex,nofollow/);assert.match(h,/form-action 'none'/);
 assert.match(h,/connect-src 'none'/);assert.match(h,/&lt;img/);
 assert.doesNotMatch(h,/<(?:script|form|input|iframe|img|object)\b/i);
 assert.doesNotMatch(h,/https?:\/\/|supabase|service_role|cortesia-anual/i);
 assert.match(h,/No acepta solicitudes ni pagos/);
 assert.equal((h.match(/<article class="card">/g)||[]).length,14);
});
