const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('js/collections.js','utf8');
const html = fs.readFileSync('inventario-colecciones.html','utf8');
const css = fs.readFileSync('css/collections.css','utf8');
function part(start,end) {
  const a=source.indexOf(start), b=source.indexOf(end,a+start.length);
  assert.ok(a>=0 && b>a,start);
  return source.slice(a,b);
}
const helpers=part('function collectionThumbnailIndex(', 'const collectionPhotoRoles');
const get=(name,context={})=>vm.runInNewContext(helpers+'\n'+name+';',context);
const flush=()=>new Promise(resolve=>setImmediate(resolve));

test('catalog uses seven cells including selection, one view button, and retains original fields in expediente',()=>{
  assert.match(html,/<th>Número<\/th><th>Foto<\/th><th>Pieza<\/th><th>Clasificación<\/th><th>Ubicación<\/th><th>Expediente<\/th>/);
  const row=part('    list.innerHTML = selected.length','  async function reload()');
  const list={innerHTML:''};
  const context={list,selected:[{id:'fixture',accession_number:'TEST-001',title:'Pieza ficticia',category:'Fotografía',location:'Ubicación ficticia',condition:'Conservación original'}],esc:String,collectionCategoryLabel:String,printSelectedIds:new Set(['fixture']),observeThumbnails:()=>{}};
  vm.runInNewContext(row.slice(0,row.lastIndexOf('  }')),context);
  assert.equal((list.innerHTML.match(/<td(?:\s|>)/g)||[]).length,7);
  assert.match(list.innerHTML,/data-piece-select="fixture"[^>]+checked/);
  assert.match(list.innerHTML,/data-piece-thumbnail="fixture"/);
  assert.match(list.innerHTML,/>Ver<\/button>/);
  assert.doesNotMatch(list.innerHTML,/data-piece-edit|Conservación original|Registro anterior/);
  const detail=part('    detail.innerHTML =','    if(canReplacePhoto)');
  assert.match(detail,/Alta: \$\{esc\(intakeLabel\)\}/);
  assert.match(detail,/\[\.\.\.base,\.\.\.more\]/);
  assert.match(source,/condition:'Estado de conservación'/);
  assert.match(detail,/Fotografías conservadas/);
  assert.match(detail,/Historial/);
  assert.match(css,/width:48px; height:48px/);
});
test('thumbnail preference is deterministic, does not change photos, and handles missing photos',()=>{
  const index=get('collectionThumbnailIndex');
  const photos=[{item_id:'a',role:'lateral',path:'first'},{item_id:'a',role:'frontal',path:'front'},{item_id:'a',role:'frontal',path:'other'},{item_id:'b',role:'posterior',path:'back'},{item_id:'c',path:''}];
  const before=JSON.stringify(photos);
  const byId=index(photos);
  assert.equal(byId.get('a').path,'front');
  assert.equal(byId.get('b').path,'back');
  assert.equal(byId.has('c'),false);
  assert.equal(JSON.stringify(photos),before);
});
test('thumbnail only reads the existing authenticated private object and produces a scaled in-memory image',async()=>{
  const events=[];
  const canvas={getContext:()=>({drawImage:(...args)=>events.push(['draw',...args.slice(1)])}),toDataURL:()=> 'data:image/png;base64,fixture'};
  class FakeImage { constructor(){this.naturalWidth=400;this.naturalHeight=200;} decode(){return Promise.resolve();} }
  const loader=get('collectionThumbnailImage',{
    collectionPhotoUrl:async path=>{events.push(['path',path]);return 'https://fixture.invalid/private';},
    supabaseAuthHeaders:async()=>({Authorization:'Bearer synthetic'}),
    fetch:async(url,options)=>{events.push(['fetch',url,options]);return {ok:true,blob:async()=>({type:'image/png'})};},
    AbortSignal:{timeout:()=>null},URL:{createObjectURL:()=> 'blob:fixture',revokeObjectURL:url=>events.push(['revoke',url])},Image:FakeImage,document:{createElement:()=>canvas}
  });
  assert.equal(await loader('private/test.png'),'data:image/png;base64,fixture');
  assert.equal(canvas.width,96);assert.equal(canvas.height,48);
  assert.equal(events[1][2].headers.Authorization,'Bearer synthetic');
  assert.equal(events[1][2].cache,'no-store');
  assert.equal(events[1][2].method,undefined);
  assert.deepEqual(events.at(-1),['revoke','blob:fixture']);
});
test('lazy thumbnail queue bounds concurrent reads, survives rerender, and never mutates records',async()=>{
  const nodes=Array.from({length:7},(_,i)=>({dataset:{pieceThumbnail:String(i)},isConnected:true,img:{hidden:true},span:{hidden:false},querySelector(tag){return this[tag];}}));
  let observer, loads=0, active=0, peak=0, metadata=0;
  const pending=[];
  class Observer {constructor(cb){this.cb=cb;observer=this;} observe(){} unobserve(){} disconnect(){}}
  const context={list:{querySelectorAll:()=>nodes},IntersectionObserver:Observer,collectionRows:async table=>{assert.equal(table,'collection_active_photos');metadata++;return nodes.map(n=>({item_id:n.dataset.pieceThumbnail,path:n.dataset.pieceThumbnail}));},collectionThumbnailIndex:get('collectionThumbnailIndex'),collectionThumbnailImage:async path=>{loads++;active++;peak=Math.max(peak,active);return new Promise(resolve=>pending.push(()=>{active--;resolve('data:image/png;base64,'+path);}));}};
  const binding=part('  // A small, in-memory thumbnail cache','  const modalityFilter');
  const observe=vm.runInNewContext(binding+'\nobserveThumbnails;',context);
  observe();assert.equal(loads,0);
  observer.cb(nodes.map(target=>({target,isIntersecting:true})));
  await flush();
  assert.equal(metadata,1);assert.equal(loads,4);assert.equal(peak,4);
  nodes[0].isConnected=false;
  while(pending.length){const batch=pending.splice(0);batch.forEach(resolve=>resolve());await flush();}
  assert.equal(loads,7);assert.equal(peak,4);
  assert.equal(nodes[0].img.hidden,true);assert.equal(nodes[1].img.hidden,false);
  observe();observer.cb(nodes.slice(1).map(target=>({target,isIntersecting:true})));await flush();
  assert.equal(loads,7);assert.equal(metadata,1);
});
test('expediente edit action keeps existing write permission and does not save automatically',()=>{
  assert.match(html,/id="collection-edit-expediente"[^>]*hidden>Editar expediente/);
  assert.match(source,/if\(editButton\) editButton.hidden = !canWrite;/);
  const action=part("  document.querySelector('#collection-edit-expediente').onclick", "  dialog.addEventListener('cancel'");
  for(const canWrite of [false,true]) {
    let handler, closed=0, edited=null;
    const fixture={id:'fixture'};
    const button={set onclick(fn){handler=fn;}};
    vm.runInNewContext(action,{document:{querySelector:()=>button},canWrite,saving:false,replacingPhoto:false,viewedItem:fixture,dialog:{open:true,close:()=>closed++},edit:item=>{edited=item;}});
    handler();
    assert.equal(closed,canWrite?1:0);assert.equal(edited,canWrite?fixture:null);
  }
  assert.doesNotMatch(action,/collectionSave|collectionRequest|fetch\(/);
});
test('all prior intake and return routes are accessible in expediente',()=>{
  const actions=get('collectionAccessionActions');
  const cases=[
    ['prestamo_temporal','recibido',true,['Documento contractual','Devolver pieza']],
    ['prestamo_temporal','devuelto',true,['Documento contractual','Cerrar expediente']],
    ['donacion_permanente','formalizado',true,['Documento contractual','Recepción']],
    ['donacion_permanente','borrador',false,['Continuar ingreso']],
    ['catalogacion_directa','borrador',false,[]],
    ['prestamo_temporal','cerrado',false,['Continuar ingreso']]
  ];
  for(const [modality,status,contract_snapshot,expected] of cases){
    const result=actions({id:'synthetic&test',modality,status,contract_snapshot});
    assert.deepEqual(Array.from(result,a=>a.label),expected);
    assert.ok(result.every(a=>a.href.endsWith('synthetic%26test')));
  }
  assert.equal(actions(null).length,0);
});
