// Candidate browser UI. Server derives identity, museum, plan and permissions.
const root=document.querySelector('#workspace'),message=document.querySelector('#message'),reload=document.querySelector('#reload');
const mode=location.pathname==='/tickets'?'tickets':'announcements';
document.querySelector('#title').textContent=mode==='tickets'?'Cuadre de Boletería':'Boletines Institucionales';
document.querySelector('#intro').textContent=mode==='tickets'?'Revisa liquidaciones, confirma el depósito y consulta el resultado contable.':'Consulta, publica y archiva comunicaciones institucionales.';
let busy=false, generation=0, pendingPublish=null;
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
const money=c=>new Intl.NumberFormat('es-PR',{style:'currency',currency:'USD'}).format(c/100);
const btn=(text,fn,cls='')=>{const b=el('button',text,cls);b.type='button';b.addEventListener('click',fn);return b;};
const input=(name,caption,opts={})=>{const label=el('label',caption);const n=document.createElement(opts.multiline?'textarea':'input');n.name=name;n.required=true;if(opts.max)n.maxLength=opts.max;if(opts.type)n.type=opts.type;if(opts.pattern)n.pattern=opts.pattern;label.append(n);return [label,n];};
async function request(action,body={}){
 const res=await fetch('/api/'+mode+'/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(10000)});
 if(!res.ok){const e=new Error('REQUEST_FAILED');e.status=res.status;throw e;}
 return res.json();
}
function say(text,error=false){message.textContent=text;message.className=error?'danger':'';}
function setBusy(v){busy=v;root.setAttribute('aria-busy',String(v));root.inert=v;reload.disabled=v;}
function clear(){root.replaceChildren();}
async function load(note=''){
 const stamp=++generation;clear();setBusy(true);
 try{
  const data=await request('workspace');
  if(stamp!==generation)return;
  if(mode==='tickets')renderTickets(data);else renderAnnouncements(data);
  say(note||'Información actualizada.');
 }catch(e){if(stamp!==generation)return;clear();pendingPublish=null;say([401,403].includes(e.status)?'Sesión o acceso no autorizado.':'No se pudo consultar. Actualiza para volver a intentar.',true);}
 finally{if(stamp===generation)setBusy(false);}
}
async function mutate(action,body,success){
 if(busy)return;
 const stamp=++generation;setBusy(true);
 try{
  const receipt=await request(action,body);
  if(stamp!==generation)return;
  if(action==='publish')pendingPublish=null;
  await load(success+(receipt.replayed?' (operación ya registrada).':''));
 }catch(e){
  if(stamp!==generation)return;
  // Ambiguous transport errors never imply that the transaction failed. Keep the exact publish request for retry.
  if([401,403].includes(e.status)){clear();pendingPublish=null;say('Sesión o acceso no autorizado.',true);}
  else say('No se pudo confirmar la operación. Actualiza o reintenta la misma solicitud; no crees otra.',true);
 }finally{if(stamp===generation)setBusy(false);}
}
function renderAnnouncements(data){
 if(typeof data?.can_publish!=='boolean'||!Array.isArray(data.notices))throw Error('INVALID_WORKSPACE');
 if(data.can_publish){
  const panel=el('section','','panel');panel.append(el('h2','Nuevo boletín'));
  const form=document.createElement('form');const [titleLabel,title]=input('title','Título',{max:160});const [bodyLabel,body]=input('body','Comunicado',{max:10000,multiline:true});
  if(pendingPublish){title.value=pendingPublish.p_title;body.value=pendingPublish.p_body;title.readOnly=true;body.readOnly=true;}
  const submit=el('button',pendingPublish?'Reintentar publicación':'Publicar boletín');submit.type='submit';
  form.append(titleLabel,bodyLabel,el('p','Se notificará a los destinatarios activos de tu institución. El contenido publicado queda inmutable.','meta'),submit);
  form.addEventListener('submit',e=>{e.preventDefault();if(busy)return;
   const t=title.value.trim(),b=body.value.trim();if(!t||!b){say('Completa el título y el comunicado.',true);return;}
   if(!pendingPublish){if(!confirm('¿Publicar este boletín institucional?'))return;pendingPublish={p_title:t,p_body:b,p_request_id:crypto.randomUUID()};}
   title.readOnly=true;body.readOnly=true;submit.textContent='Reintentar publicación';mutate('publish',pendingPublish,'Boletín publicado.');
  });panel.append(form);root.append(panel);
 }
 const list=el('section');list.append(el('h2','Publicaciones'));
 for(const a of data.notices){
  const card=el('article','','panel'),head=el('div','','line');head.append(el('h2',a.title),el('span',a.status==='archived'?'Archivado':'Publicado','meta'));card.append(head,el('p',new Date(a.published_at).toLocaleString('es-PR',{timeZone:'America/Puerto_Rico'}),'meta'),el('p',a.body,'notice-body'));
  if(a.status==='published'&&a.can_mark_read===true&&!a.read_at)card.append(btn('Confirmar lectura',()=>mutate('mark_read',{p_id:a.id},'Lectura confirmada.')));
  if(a.read_at)card.append(el('p','Lectura confirmada','meta'));
  if(a.status==='published'&&a.can_archive===true)card.append(btn('Archivar',()=>{if(confirm('¿Archivar este boletín?'))mutate('archive',{p_id:a.id},'Boletín archivado.');},'secondary'));
  list.append(card);
 }
 if(!data.notices.length)list.append(el('p','No hay boletines disponibles.','empty'));root.append(list);
}
function cents(value){if(!/^\d{1,12}(?:\.\d{1,2})?$/.test(value))return null;const [a,b='']=value.split('.');const n=Number(a)*100+Number(b.padEnd(2,'0'));return Number.isSafeInteger(n)?n:null;}
function renderTickets(data){
 if(!Array.isArray(data?.batches))throw Error('INVALID_WORKSPACE');
 for(const b of data.batches){
  const card=el('article','','panel'),head=el('div','','line');
  const status={pending:'Pendiente de aprobación',approved:'Aprobada',posted:'Contabilizada'}[b.status]||'No disponible';
  head.append(el('h2',b.settlement_id),el('span',status,'meta'));card.append(head,el('p','Liquidación · '+b.settlement_date,'meta'),el('p',money(b.reported_cents),'amount'));
  if(b.can_approve===true){
   const form=document.createElement('form');const [referenceLabel,reference]=input('reference','Referencia del depósito',{max:120,pattern:'[A-Za-z0-9_.:\\-]{1,120}'});const [depositLabel,deposit]=input('deposit','Importe del depósito (USD)',{pattern:'[0-9]+([.][0-9]{1,2})?'});
   deposit.inputMode='decimal';const label=el('label','');const check=document.createElement('input');check.type='checkbox';check.required=true;label.append(check,document.createTextNode(' Verifiqué que estos ingresos no están registrados manualmente en Finanzas.'));
   const submit=el('button','Aprobar cuadre');submit.type='submit';form.append(referenceLabel,depositLabel,label,submit);
   form.addEventListener('submit',e=>{e.preventDefault();const amount=cents(deposit.value.trim());if(amount!==b.reported_cents){say('El depósito debe coincidir exactamente con la liquidación.',true);return;}if(check.checked&&confirm('¿Confirmar revisión y aprobación del cuadre?'))mutate('approve',{p_batch:b.id,p_deposit_reference:reference.value.trim(),p_deposit_cents:amount,p_checked_manual_overlap:true},'Cuadre aprobado.');});card.append(form);
  }
  if(b.can_post===true)card.append(btn('Contabilizar en Finanzas',()=>{if(confirm('¿Registrar esta liquidación aprobada mediante el motor financiero?'))mutate('post',{p_batch:b.id},'Liquidación contabilizada.');}));
  if(b.status==='posted')card.append(el('p','Movimientos registrados: '+b.movement_count,'meta'));
  root.append(card);
 }
 if(!data.batches.length)root.append(el('p','No hay liquidaciones disponibles.','empty'));
}
reload.addEventListener('click',()=>{if(!busy)load();});
addEventListener('pagehide',()=>{generation++;clear();pendingPublish=null;});
addEventListener('pageshow',e=>{if(e.persisted)load();});
load();
