import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const read = path => readFileSync(new URL('../'+path, import.meta.url),'utf8');
const manifest = read('js/subscription-catalog.js');
const script = read('js/subscriptions.js');
class Element {
  constructor(tag) { this.tag=tag; this.children=[]; this.className=''; this.hidden=true; this.open=false; this._text=''; this.events={}; }
  set textContent(t) { this._text=String(t); this.children=[]; }
  get textContent() { return this._text+this.children.map(e=>e.textContent).join(' '); }
  append(...els) { this.children.push(...els); }
  replaceChildren(...els) { this._text=''; this.children=els; }
  createTHead() { const e=new Element('thead'); this.append(e); return e; }
  createTBody() { const e=new Element('tbody'); this.append(e); return e; }
  insertRow() { const e=new Element('tr'); this.append(e); return e; }
  insertCell() { const e=new Element('td'); this.append(e); return e; }
  addEventListener(n,f) { this.events[n]=f; }
}
const flatten=e=>[e,...e.children.flatMap(flatten)];
function setup() {
  const nodes=new Map(), calls=[];
  const document={createElement:t=>new Element(t),querySelector:q=>{if(!nodes.has(q)) nodes.set(q,new Element('div'));return nodes.get(q);},addEventListener(n,f){this[n]=f;}};
  const location={hash:''}, permissions={allowed:true};
  const context=vm.createContext({document,location,hasPermission:()=>permissions.allowed,currentPermissionsLoaded:true,window:{addEventListener(){}},supabasePost:async(...args)=>{calls.push(args);return {};},Intl,setTimeout});
  vm.runInContext(read('js/i18n.js')+'\n'+manifest+'\n'+read('js/commercial-context-guard.js')+'\n'+script,context);
  const render=state=>{context.testState=state;vm.runInContext('renderSubscription(testState)',context);};
  const catalog=JSON.parse(manifest.slice(manifest.indexOf(' = ')+3).trim().slice(0,-1)).plans.map(p=>({code:p.code,display_name:p.labels.es.name,monthly_amount_cents:p.monthlyCents,employee_limit:p.employeeLimit,currency:'USD',modules:[...p.modules]}));
  const state={catalog,catalog_version:'2026-12-11.1',status:'legacy_access',plan_code:null,active_employees:9,hiring_allowed:true};
  return {document,location,permissions,calls,render,state,host:document.querySelector('#subscription-state')};
}
test('legacy is not falsely active; actual plan shaded; counts from server',()=>{
  const {render,state,host}=setup();
  render(state);
  assert.equal(flatten(host).filter(e=>e.tag==='article').length,3);
  assert.equal(flatten(host).filter(e=>e.className.includes('account-plan-current')).length,0);
  render({...state,plan_code:'esencial',plan_name:'Esencial',status:'active',employee_limit:10});
  assert.equal(flatten(host).filter(e=>e.className.includes('account-plan-current')).length,1);
  assert.match(host.textContent,/9 de 10/);
});
test('details and billing only read, not a fabricated invoice',()=>{
  const {render,state,host,location,document,calls}=setup();
  location.hash='#esencial';render(state);
  const included=flatten(host).find(e=>e.className==='account-features');
  for(const n of ['Mi Espacio','Membresías','Calendario de eventos','Notificaciones','Formularios y papelería']) assert.ok(included.textContent.includes(n));
  assert.equal(included.children.length,11);
  assert.equal(document.querySelector('#subscription-technical').hidden,true);
  location.hash='#profesional';render(state);
  assert.equal(flatten(host).find(e=>e.className==='account-features').children.length,15);
  location.hash='#empresarial';render(state);
  assert.match(host.textContent,/Configuración personalizada/);
  location.hash='#facturacion';render({...state,billing_visible:true});
  assert.match(host.textContent,/No hay facturas institucionales registradas/);
  assert.doesNotMatch(host.textContent,/pendiente de integración|invoice\.pdf|simula un cargo/i);
  assert.match(host.textContent,/Estado de factura/);
  assert.equal(calls.length,0);
});
test('mismatch fails closed; unauthorized render clears cached account',()=>{
  const {render,state,host,location,document,permissions}=setup();
  location.hash='#esencial';
  for(const patch of [{monthly_amount_cents:80000},{employee_limit:11},{currency:'EUR'}]){
    render({...state,catalog:state.catalog.map(p=>p.code==='esencial'?{...p,...patch}:p)});
    assert.match(host.textContent,/requiere conciliación/);
    assert.ok(!flatten(host).some(e=>e.className==='account-features'));
  }
  permissions.allowed=false;render(state);
  assert.match(host.textContent,/no autoriza/);
  assert.equal(flatten(host).filter(e=>e.tag==='article').length,0);
  assert.equal(document.querySelector('#subscription-technical').hidden,true);
});
test('client downgrade guard is present without replacing existing RPCs',()=>{
  assert.match(script,/targetLimit == null \|\| !Number.isInteger\(targetLimit\)/);
  assert.match(script,/fresh\.active_employees > targetLimit/);
  for(const rpc of ['subscription_snapshot','subscription_change_plan','subscription_link_stripe','language_set_preference']) assert.ok(script.includes('/rest/v1/rpc/'+rpc));
});
test('english account copy stays complete and does not invent an invoice',()=>{
  const {render,state,host,location}=setup();
  location.hash='#esencial';
  render({...state,language:'en'});
  const included=flatten(host).find(e=>e.className==='account-features');
  assert.ok(included.textContent.includes('My Space'));
  assert.equal(included.children.length,11);
  assert.doesNotMatch(included.textContent,/Mi Espacio/);
  location.hash='';
  render({...state,language:'en',employee_limit:10});
  assert.match(host.textContent,/9 of 10/);
  location.hash='#facturacion';
  render({...state,language:'en',billing_visible:true,invoices:[]});
  assert.match(host.textContent,/No institutional invoices are registered/);
  assert.match(host.textContent,/Invoice status/);
});
test('a check invoice is labeled without becoming a finance entry',()=>{
  const {render,state,host,location}=setup();
  location.hash='#facturacion';
  render({...state,billing_visible:true,invoices:[{id:'11111111-1111-4111-8111-111111111111',status:'pending',amount_cents:100000,plan_code:'esencial',issued_on:'2026-02-15',period_month:'2026-01-01',reconciliation:'matched',payment_channel:'check',reference:'CHK-100',has_original:true}]});
  assert.match(host.textContent,/Cheque/);
  assert.match(host.textContent,/Pendiente/);
  assert.match(host.textContent,/2026-02-15/);
  assert.match(host.textContent,/2026-01-01/);
  assert.match(host.textContent,/Ver factura/);
  assert.match(script,/subscription_invoice_original/);
  assert.doesNotMatch(script,/\/object\/public|storage\.googleapis|stripe\.com/i);
  assert.doesNotMatch(host.textContent,/finance_records|movimiento de Finanzas/);
});
test('a server module list that disagrees with the catalog fails closed',()=>{
  const {render,state,host,location}=setup();
  location.hash='#esencial';
  render({...state,catalog:state.catalog.map(p=>p.code==='esencial'?{...p,modules:['dashboard']}:p)});
  assert.match(host.textContent,/requiere conciliación/);
  assert.ok(!flatten(host).some(e=>e.className==='account-features'));
});


test('contracted plan uses the selected language on account and billing',()=>{
  const {render,state,host,location}=setup();
  const active={...state,language:'en',plan_code:'profesional',plan_name:'Profesional',status:'active',employee_limit:25,billing_visible:true};
  for(const hash of ['', '#facturacion']) {
    location.hash=hash;render(active);
    assert.match(host.textContent,/Professional/);
    assert.doesNotMatch(host.textContent,/Profesional/);
  }
});

test('Account rejects absent version, missing module list or unapproved candidate, while authorized invoice view remains available',()=>{
 const {render,state,host,location}=setup();
 for(const bad of [{...state,catalog_version:undefined},{...state,catalog_version:'2026-12-12.candidate.1'},{...state,catalog:state.catalog.map(p=>({...p,modules:undefined}))},{...state,catalog:[state.catalog[0],state.catalog[0],state.catalog[2]]}]){
  location.hash='';render(bad);assert.match(host.textContent,/requiere conciliación/);assert.equal(flatten(host).filter(e=>e.tag==='article').length,0);
  location.hash='#esencial';render(bad);assert.match(host.textContent,/requiere conciliación/);assert.ok(!flatten(host).some(e=>e.className==='account-features'));
  location.hash='#facturacion';render({...bad,billing_visible:true,invoices:[]});assert.match(host.textContent,/No hay facturas institucionales registradas/);
 }
});

test('bound account shows 10/17 modules and one AI; historical rights remain distinct',()=>{
 const {render,state,host,location,document}=setup();
 const m=JSON.parse(read('docs/architecture/commercial-catalog-candidate.json'));
 const catalog=m.plans.map(p=>({code:p.code,display_name:p.name,monthly_amount_cents:p.monthlyCents,employee_limit:p.employeeLimit,currency:'USD',modules:p.moduleCodes}));
 const bound={...state,catalog_version:m.version,catalog_binding_verified:true,catalog,plan_code:'esencial',status:'active',employee_limit:10};
 location.hash='#esencial';render(bound);
 const included=flatten(host).find(e=>e.className==='account-features');assert.equal(included.children.length,11);assert.match(included.textContent,/Ponche Digital/);assert.match(included.textContent,/INSTITUVA IA/);assert.doesNotMatch(included.textContent,/Membresías|Notificaciones/);
 location.hash='#profesional';render(bound);assert.equal(flatten(host).find(e=>e.className==='account-features').children.length,18);assert.doesNotMatch(host.textContent,/3 agentes/);
 location.hash='';render(bound);assert.equal(document.querySelector('#subscription-change').hidden,true);
 render(state);assert.equal(document.querySelector('#subscription-change').hidden,false);
});
