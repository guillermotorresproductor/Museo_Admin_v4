// Provider-neutral ticket settlement preflight. Pure calculation, no API/DB calls.
// Trusted adapter must verify provider authenticity and derive scope server-side.
// No customer/card/ticket-holder information accepted or returned.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ident=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,120}$/.test(x);
const cents=x=>Number.isSafeInteger(x)&&x>=0&&x<=1000000000;
const date=x=>typeof x==='string'&&/^20\d\d-\d\d-\d\d$/.test(x)&&!Number.isNaN(Date.parse(x))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const check=(x,keys)=>obj(x)&&Object.keys(x).every(k=>keys.includes(k))&&keys.every(k=>Object.hasOwn(x,k));
const fail=code=>{throw Error(code)};
const categories=new Set(['adult','child','tablet']);
const signature=e=>JSON.stringify([e.kind,e.amount_cents,e.category,e.original_sale_id,e.occurred_on]);
export function reconcileTicketSettlement(scope,batch){
 if(!check(scope,['museum_id','provider','provider_account'])||!uuid.test(scope.museum_id)||!ident(scope.provider)||!ident(scope.provider_account))fail('INVALID_SCOPE');
 if(!check(batch,['museum_id','provider','provider_account','settlement_id','currency','settlement_date','reported_net_cents','events'])||batch.museum_id!==scope.museum_id||batch.provider!==scope.provider||batch.provider_account!==scope.provider_account)fail('SCOPE_MISMATCH');
 if(batch.currency!=='USD'||!ident(batch.settlement_id)||!date(batch.settlement_date)||!cents(batch.reported_net_cents)||!Array.isArray(batch.events)||batch.events.length===0||batch.events.length>10000)fail('INVALID_SETTLEMENT');
 const events=new Map();let duplicates=0;
 for(const e of batch.events){
  if(!check(e,['id','kind','amount_cents','category','original_sale_id','occurred_on'])||!ident(e.id)||!['sale','refund','fee'].includes(e.kind)||!cents(e.amount_cents)||e.amount_cents===0||!date(e.occurred_on)||e.occurred_on>batch.settlement_date)fail('INVALID_EVENT');
  if(e.kind==='sale'&&(!categories.has(e.category)||e.original_sale_id!==null))fail('INVALID_SALE');
  if(e.kind==='refund'&&(!categories.has(e.category)||!ident(e.original_sale_id)||e.original_sale_id===e.id))fail('INVALID_REFUND');
  if(e.kind==='fee'&&(e.category!==null||e.original_sale_id!==null))fail('INVALID_FEE');
  const existing=events.get(e.id);
  if(existing){if(signature(existing)!==signature(e))fail('DUPLICATE_EVENT_CONFLICT');duplicates++;continue;}
  events.set(e.id,{...e});
 }
 const blockers=new Set(),refundsBySale=new Map();
 const byCategory={adult:{gross_cents:0,refund_cents:0},child:{gross_cents:0,refund_cents:0},tablet:{gross_cents:0,refund_cents:0}};
 let gross=0,refunds=0,fees=0;
 for(const e of events.values()){
  if(e.kind==='sale'){gross+=e.amount_cents;byCategory[e.category].gross_cents+=e.amount_cents;}
  else if(e.kind==='fee')fees+=e.amount_cents;
  else{
   refunds+=e.amount_cents;byCategory[e.category].refund_cents+=e.amount_cents;
   const sale=events.get(e.original_sale_id);
   if(!sale||sale.kind!=='sale')blockers.add('REFUND_ORIGIN_UNVERIFIED');
   else if(sale.category!==e.category||sale.occurred_on>e.occurred_on)blockers.add('REFUND_ORIGIN_MISMATCH');
   else refundsBySale.set(sale.id,(refundsBySale.get(sale.id)??0)+e.amount_cents);
  }
 }
 for(const [id,amount] of refundsBySale)if(amount>events.get(id).amount_cents)blockers.add('REFUND_EXCEEDS_SALE');
 const net=gross-refunds-fees;
 if(net<0)blockers.add('NEGATIVE_NET_REVIEW_REQUIRED');
 if(net!==batch.reported_net_cents)blockers.add('SETTLEMENT_MISMATCH');
 // A matching amount is not proof of deposit, previous import, signature, or approval.
 return {museum_id:scope.museum_id,provider:scope.provider,settlement_id:batch.settlement_id,currency:'USD',settlement_date:batch.settlement_date,
  unique_events:events.size,duplicate_events_ignored:duplicates,by_category:byCategory,
  gross_cents:gross,refund_cents:refunds,fee_cents:fees,calculated_net_cents:net,reported_net_cents:batch.reported_net_cents,
  variance_cents:net-batch.reported_net_cents,blockers:[...blockers].sort(),decision:blockers.size?'blocked':'balanced_for_review',
  posting_enabled:false,requires_verified_provider_and_deposit:true,requires_cross_batch_deduplication:true,requires_finance_approval:true};
}
