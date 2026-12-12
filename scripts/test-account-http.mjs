// HTTP integration test against a loopback-only PostgREST instance.
// Never accepts a remote host or real credentials.
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
const origin = 'http://127.0.0.1:33000';
const secret = process.env.ACCOUNT_TEST_JWT_SECRET;
assert.ok(secret && /^[a-f0-9]{64}$/.test(secret),'Synthetic JWT secret missing');
const idA='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const idB='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const idC='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const museumA='11111111-1111-4111-8111-111111111111';
const museumB='22222222-2222-4222-8222-222222222222';
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
function token(sub,key=secret,exp=Math.floor(Date.now()/1000)+300){
  const data=encode({alg:'HS256',typ:'JWT'})+'.'+encode({sub,role:'authenticated',exp});
  return data+'.'+createHmac('sha256',key).update(data).digest('base64url');
}
const request=async(path,jwt,body)=>{
  const response=await fetch(origin+path,{method:body===undefined?'GET':'POST',headers:{...(jwt?{Authorization:'Bearer '+jwt}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(5000)});
  const payload=await response.json();
  return {status:response.status,payload};
};
const rpc=(name,jwt,body={})=>request('/rpc/'+name,jwt,body);
const rows=(table,jwt)=>request('/'+table+'?select=*',jwt);
const ok=(r)=>{assert.equal(r.status,200,JSON.stringify(r.payload));return r.payload;};
const a=token(idA),b=token(idB),c=token(idC);
for(const invalid of [token(idA,'0'.repeat(64)),token(idA,secret,Math.floor(Date.now()/1000)-120)]){
  assert.equal((await rpc('subscription_snapshot',invalid)).status,401);
}
assert.ok([401,403,404].includes((await rpc('subscription_snapshot',null)).status));
const snap=ok(await rpc('subscription_snapshot',a));
assert.equal(snap.status,'active');
assert.equal(snap.plan_code,'profesional');
assert.equal(snap.active_employees,21);
assert.equal(snap.billing_visible,true);
assert.equal(snap.invoices.length,1);
assert.equal(snap.invoices[0].period_month,'2026-11-01');
const invoice=snap.invoices[0].id;
assert.equal(ok(await rpc('subscription_invoice_original',a,{p_invoice_id:invoice})).original_filename,'test.pdf');
const limited=ok(await rpc('subscription_snapshot',c));
assert.equal(limited.status,'active');
assert.equal(limited.monthly_amount_cents,null);
assert.equal(limited.billing_visible,false);
assert.equal(limited.invoices.length,0);
assert.equal(ok(await rows('subscription_plans',c)).length,3);
for(const table of ['museum_subscriptions','subscription_invoices','subscription_invoice_documents','subscription_invoice_events']){
  assert.equal(ok(await rows(table,c)).length,0,table);
}
assert.equal(ok(await rows('museum_subscriptions',a))[0].museum_id,museumA);
assert.equal(ok(await rows('museum_subscriptions',b))[0].museum_id,museumB);
for(const table of ['subscription_invoices','subscription_invoice_documents','subscription_invoice_events']){
  assert.equal(ok(await rows(table,a)).length,1,table);
  assert.equal(ok(await rows(table,b)).length,0,table);
}
assert.equal((await rpc('subscription_invoice_original',c,{p_invoice_id:invoice})).status,403);
assert.ok([400,404].includes((await rpc('subscription_invoice_original',b,{p_invoice_id:invoice})).status));
const ai=ok(await rpc('instituva_ai_account_context',c));
assert.equal(ai.commercial_disclosed,false);
assert.equal(ai.museum_plan_code,null);
assert.equal(ai.plans.length,3);
assert.equal(ok(await rpc('language_set_preference',c,{p_language:'en'})),'en');
assert.equal(ok(await rpc('subscription_snapshot',c)).language,'en');
assert.equal(ok(await rpc('subscription_snapshot',a)).language,'es');
assert.equal(ok(await rpc('language_set_preference',c,{p_language:null})),'es');
console.log('PASS: signed JWT HTTP access, invalid/expired/anonymous denial, server-side permission, two-museum RLS, invoice document, AI and user language isolation.');
