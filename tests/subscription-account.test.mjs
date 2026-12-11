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
  vm.runInContext(manifest+'\n'+script,context);
  const render=state=>{context.testState=state;vm.runInContext('renderSubscription(testState)',context);};
  const catalog=JSON.parse(manifest.slice(manifest.indexOf(' = ')+3).trim().slice(0,-1)).plans.map(p=>({code:p.code,display_name:p.labels.es.name,monthly_amount_cents:p.monthlyCents,employee_limit:p.employeeLimit,currency:'USD'}));
  const state={catalog,status:'legacy_access',plan_code:null,active_employees:9,hiring_allowed:true};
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
  location.hash='#facturacion';render(state);
  assert.match(host.textContent,/pendiente de integración/);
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
  assert.match(script,/fresh\.active_employees > targetLimit/);
  for(const rpc of ['subscription_snapshot','subscription_change_plan','subscription_link_stripe']) assert.ok(script.includes('/rest/v1/rpc/'+rpc));
});
