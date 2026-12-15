// GOV-FIN-REPORTS-001 — presentation-only controller. No write endpoints.
// GOV-FIN-002: applies only to the museum explicitly configured by the caller.
function financeReportHistoryClass(entry, cutoff) {
  if (!cutoff) return "audit";
  const at = Date.parse(entry.created_at);
  const boundary = Date.parse(cutoff + "T04:00:00Z"); // Puerto Rico UTC-4.
  if (!Number.isFinite(at)) return "review";
  // Explicit confirmation by MMPR direction (2026-12-14): the September 17 budget edit was not a receipt.
  if (entry.action === "update_finance_record" && at === Date.parse("2026-09-18T03:46:30.708Z") &&
      (entry.new_value?.concept ?? entry.concept) === "Aportación Municipal" &&
      (entry.new_value?.month ?? entry.month) === "Septiembre") return "archive";
  if (entry.action === "finance_clear_test_amounts" ||
      (entry.action === "update_finance_record" && at < boundary)) return "archive";
  if (entry.action === "finance_budget_line_reclassify") return "administrative";
  if (entry.action === "update_finance_record" && at < Date.parse("2026-10-03T04:00:00Z")) return "review";
  return "audit";
}

function financeReportsMount(panel, ctx) {
  "use strict";
  const specs = [
    ["summary","Resumen financiero","Presupuesto y balance mensual con nómina autorizada."],
    ["income","Ingresos","Movimientos de ingreso reconocidos."],
    ["expense","Gastos","Movimientos de gasto conciliados; nómina por separado."],
    ["invoices","Facturas","Facturas pendientes y confirmadas."],
    ["checks","Cheques","Registro de cheques emitidos."],
    ["payroll","Nómina","Nómina real acumulada, no pagos efectuados."],
    ["attendance","Asistencia","Historial y minutos reconocidos por el sistema."],
    ["budget","Presupuesto","Importes guardados por renglón y mes."],
    ["execution","Ejecución presupuestaria","Presupuesto y movimientos reconocidos, sin duplicar fuentes."],
    ["audit","Auditoría","Historial de modificaciones de celdas presupuestarias."]
  ];
  const cutoff = ctx.accountingStart || null;
  if(cutoff) specs.push(["archive","Archivo histórico de pruebas","Fuera de contabilidad; conserva evidencia original."],["review","Pendientes de verificación","Modificaciones históricas y aclaraciones."]);
  const dateOk = v => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v;
  const lastDay = month => { const [y,m] = month.split("-").map(Number); return new Date(Date.UTC(y,m,0)).toISOString().slice(0,10); };
  const number = v => v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v);
  const money = v => number(v) === null ? "—" : number(v).toLocaleString("es-PR",{style:"currency",currency:"USD"});
  const prTime = value => { const d=new Date(value); return value && Number.isFinite(d.getTime()) ? d.toLocaleString("es-PR",{timeZone:"America/Puerto_Rico"}) : "—"; };
  const cells = (arr, keys) => arr.map(a=>keys.map(k=>a[k]));
  const sum = (arr, key) => arr.some(a=>number(a[key])===null) ? null : arr.reduce((s,a)=>s+Math.round(number(a[key])*100),0)/100;
  const array = x => { if(!Array.isArray(x)) throw Error("La fuente no devolvió una lista válida."); return x; };
  const payrollComplete = people => people.every(p=>number(p.actual_amount)!==null&&!["SIN TARIFA","PENDIENTE DE CORRECCIÓN","PERIODO PARCIAL"].includes(p.state));
  const make = (tag, content, cls) => {const e=document.createElement(tag);if(content!==undefined)e.textContent=content;if(cls)e.className=cls;return e;};
  const root=make("section");root.dataset.financeReportCenter="";panel.replaceChildren(root);
  const head=make("div");head.append(make("p","Reportes","page-kicker"),make("h3","Centro de Reportes Financieros"),make("p","Consulta de solo lectura. Seleccione un reporte y sus parámetros."));
  if(cutoff) { head.append(make("p","Inicio contable autorizado: "+cutoff+". Las cantidades históricas de prueba no son movimientos contables.")); if(!ctx.canReadHistory?.()) head.append(make("p","El archivo histórico y la revisión documental requieren los permisos de auditoría existentes.")); }
  root.append(head);
  const choices=make("div",undefined,"finance-config-grid");root.append(choices);
  const form=make("form",undefined,"form-grid");root.append(form);
  const status=make("p","","form-message");status.setAttribute("role","status");root.append(status);
  const result=make("div");root.append(result);
  const actions=make("div",undefined,"finance-actions");root.append(actions);
  const button=(label, fn, parent=actions)=>{const b=make("button",label,"button secondary");b.type="button";b.addEventListener("click",fn);parent.append(b);return b;};
  const csvButton=button("Exportar CSV (compatible con Excel)",()=>exportReport("csv"));
  const printButton=button("Imprimir / Guardar PDF",()=>exportReport("print"));
  const exportHint=make("p","","field-hint");exportHint.setAttribute("role","status");root.append(exportHint);
  let kind="summary", seq=0, current=null, busy=false, exporting=false, fields={}, activeChoice;
  const historical = k=>k==="archive"||k==="review";
  const permitted = k=>ctx.access() && (!historical(k)||Boolean(ctx.canReadHistory?.())) && (k!=="payroll" || ctx.permission("compensation.read")&&ctx.permission("attendance.history.read")) && (k!=="attendance" || ctx.permission("attendance.history.read"));
  const alive=()=>root.isConnected && ctx.access();
  const payrollAllowed=()=>ctx.permission("compensation.read")&&ctx.permission("attendance.history.read");
  const exportable=()=>alive() && current && permitted(current.kind) && (!current.requiresPayroll || payrollAllowed()) && ctx.permission("finance.export");
  const updateButtons=()=>{
    const allowed=ctx.permission("finance.export");
    csvButton.hidden=printButton.hidden=!allowed;
    csvButton.disabled=printButton.disabled=busy||exporting||!exportable();
    exportHint.textContent=!allowed?"Exportación e impresión no autorizadas para este perfil.":current?"CSV y PDF incluyen todas las filas del reporte, no solo la página visible.":"Genere un reporte para habilitar la exportación.";
  };
  function invalidate(){seq++;current=null;result.replaceChildren();status.textContent="";updateButtons();}
  function field(label,type,value,opts){
    const wrap=make("label",label,"field");
    const input=make(type==="select"?"select":"input");
    if(type!=="select") input.type=type;
    if(opts) for(const [v,t] of opts){const option=make("option",t);option.value=v;input.append(option);}
    input.value=value;input.required=true;wrap.append(input);form.append(wrap);
    input.addEventListener("change",invalidate);return input;
  }
  function configure(k){
    if(busy)return;
    if(!permitted(k))return;
    kind=k;invalidate();form.replaceChildren();fields={};
    for(const b of choices.querySelectorAll("button")){b.classList.toggle("is-active",b.dataset.kind===k);b.setAttribute("aria-pressed",String(b.dataset.kind===k));}
    const today=ctx.today(), month=today.slice(0,7);
    if(["summary","budget","execution"].includes(k)){
      fields.month=field("Mes fiscal","select",month,ctx.months().map(m=>[m,m]));
      if(!fields.month.value) fields.month.selectedIndex=0;
    }else if(historical(k)){
      form.append(make("p","Historial de transición de 2026. Solo lectura; no se trasladan ni borran registros."));
    }else if(k!=="audit"){
      const floor=cutoff&&["income","expense","invoices","checks"].includes(k)?cutoff:null;
      fields.from=field("Desde","date",floor&&month+"-01"<floor?floor:month+"-01");
      fields.to=field("Hasta","date",today);
      if(floor){fields.from.min=floor;fields.to.min=floor;}
    }else{
      fields.year=field("Año fiscal de los registros","number",String(ctx.year()));
      fields.year.min="1900";fields.year.max="2100";fields.year.step="1";
      form.append(make("p",cutoff?"Auditoría presupuestaria ordinaria, sin pruebas ni modificaciones de transición pendientes de verificación. La fuente devuelve hasta 250 cambios recientes por año fiscal.":"La consulta existente devuelve hasta 250 cambios recientes por año fiscal. No representa el historial completo."));
    }
    if(k==="invoices")fields.filter=field("Estado","select","all",[["all","Pendientes y confirmadas"],["pending_review","Pendientes"],["confirmed","Confirmadas"]]);
    if(k==="checks")fields.filter=field("Tipo de cheque","select","all",[["all","Todos los emitidos"],["payroll","Nómina"],["expense","Gastos"],["direct","Gastos directos"],["invoice","Pago de facturas"]]);
    if(k==="income"||k==="expense"){
      const categories=ctx.categories(k);
      fields.filter=field("Categoría","select","", [["","Todas"],...categories.map(c=>[c,c])]);
      fields.filter.required=false;
    }
    const submit=make("button","Generar reporte","button submit-button");submit.type="submit";form.append(submit);
    activeChoice=submit;
  }
  for(const [k,label,desc] of specs){
    if(!permitted(k))continue;
    const b=button(label,()=>configure(k),choices);b.classList.add("admin-tab");b.dataset.kind=k;b.title=desc;
  }
  function table(report, destination, paginate=false){
    const title=make("h3",report.title), meta=make("p",report.period+" · "+report.rows.length+" filas");
    destination.append(title,meta,make("p",report.note));
    if(report.summary)destination.append(make("p",report.summary));
    const wrap=make("div",undefined,"table-wrap"), t=make("table",undefined,"data-table"), thead=make("thead"), hr=make("tr"), body=make("tbody");
    report.headers.forEach(h=>hr.append(make("th",h)));thead.append(hr);t.append(thead);
    const pageSize=25, total=report.rows.length, pages=Math.max(1,Math.ceil(total/pageSize));
    let page=0;
    const draw=()=>{
      if(paginate&&(!alive()||current!==report||!permitted(report.kind)||(report.requiresPayroll&&!payrollAllowed()))){invalidate();return;}
      body.replaceChildren();
      const rows=paginate?report.rows.slice(page*pageSize,(page+1)*pageSize):report.rows;
      if(!rows.length){const tr=make("tr"),td=make("td","No hay registros para los parámetros seleccionados.");td.colSpan=report.headers.length;tr.append(td);body.append(tr);}
      for(const row of rows){const tr=make("tr");row.forEach((v,i)=>tr.append(make("td",report.money.includes(i)?money(v):v===null||v===undefined||v===""?"—":String(v))));body.append(tr);}
    };
    t.append(body);wrap.append(t);destination.append(wrap);
    if(paginate&&pages>1){
      const controls=make("div",undefined,"finance-actions"), caption=make("p");caption.setAttribute("aria-live","polite");
      const refresh=()=>{draw();caption.textContent=`Filas ${page*pageSize+1}–${Math.min((page+1)*pageSize,total)} de ${total} · Página ${page+1} de ${pages}`;prev.disabled=page===0;next.disabled=page===pages-1;};
      const prev=button("Anterior",()=>{if(page>0){page--;refresh();}},controls), next=button("Siguiente",()=>{if(page<pages-1){page++;refresh();}},controls);
      controls.append(caption);destination.append(controls);refresh();
    }else draw();
  }
  async function generate(){
    if(busy||!alive()||!permitted(kind))return;
    const selected=kind, id=++seq;
    const from=fields.from?.value,to=fields.to?.value,month=fields.month?.value,filter=fields.filter?.value||"",year=Number(fields.year?.value);
    current=null;result.replaceChildren();updateButtons();
    if(from!==undefined && (!dateOk(from)||!dateOk(to)||from>to)){status.textContent="Seleccione un período válido.";return;}
    if(cutoff && ["income","expense","invoices","checks"].includes(selected) && from<cutoff){status.textContent="El período contable comienza el "+cutoff+". Las operaciones anteriores, si existen, requieren revisión documental.";return;}
    if(selected==="payroll" && (Date.parse(to)-Date.parse(from))/86400000>30){status.textContent="Por seguridad de rendimiento, consulte un máximo de 31 días por reporte de nómina.";return;}
    if(selected==="attendance" && (Date.parse(to)-Date.parse(from))/86400000>365){status.textContent="El historial admite hasta 366 días.";return;}
    if(["income","expense"].includes(selected) && !ctx.inFiscalRange(from,to)){status.textContent="Seleccione fechas dentro del año fiscal cargado en Finanzas.";return;}
    if(selected==="audit" && (!Number.isInteger(year)||year<1900||year>2100)){status.textContent="Seleccione un año fiscal válido.";return;}
    if(month!==undefined && !ctx.months().includes(month)){status.textContent="Seleccione un mes fiscal válido.";return;}
    busy=true;activeChoice.disabled=true;choices.querySelectorAll("button").forEach(b=>b.disabled=true);
    const startTime=performance.now();
    root.setAttribute("aria-busy","true");
    activeChoice.textContent="Generando reporte…";
    status.textContent="Consultando fuentes autorizadas…";
    const report={kind:selected,title:specs.find(s=>s[0]===selected)[1],period:month|| (historical(selected)?"Historial de transición de 2026":selected==="audit"?"Año fiscal "+year:from+" al "+to),headers:[],rows:[],money:[],note:""};
    try{
      await ctx.revalidate();
      if(!alive()||!permitted(selected)||id!==seq) return;
      const monthBudget=["summary","budget","execution"].includes(selected)?array(await ctx.monthBudget(month)):null;
      if(!alive()||!permitted(selected)||id!==seq) return;
      if(selected==="income"||selected==="expense"){
        const type=selected==="income"?"income":"expense";
        const rows=ctx.movements().filter(m=>m.record_type===type&&!m.voided_at&&m.counts_in_operating_balance!==false&&m.occurred_on>=from&&m.occurred_on<=to&&(!filter||m.category===filter)).sort((a,b)=>a.occurred_on.localeCompare(b.occurred_on));
        report.headers=["Fecha","Categoría","Concepto","Importe reconocido (USD)"];
        report.rows=rows.map(m=>[m.occurred_on,m.category,m.concept,number(m.amount)]);report.money=[3];
        report.note="Movimientos operacionales con la conciliación existente aplicada. No certifica cobro o pago bancario. Nómina calculada se consulta por separado.";
        report.summary=rows.length?"Total de movimientos reconocidos: "+money(sum(rows,"amount")):"";
      }else if(selected==="invoices"){
        const [pending,processed]=await ctx.invoices(from,to);
        const rows=[...array(pending),...array(processed)].filter(d=>["pending_review","confirmed"].includes(d.status)&&dateOk(String(d.invoice_date||"").slice(0,10))&&String(d.invoice_date).slice(0,10)>=from&&String(d.invoice_date).slice(0,10)<=to&&(filter==="all"||d.status===filter)).sort((a,b)=>String(a.invoice_date).localeCompare(String(b.invoice_date)));
        if(new Set(rows.map(d=>d.id)).size!==rows.length)throw Error("La fuente contiene documentos repetidos; no se generó un total.");
        report.headers=["Fecha","Factura","Suplidor","Propósito","Estado","Importe (USD)"];
        report.rows=rows.map(d=>[d.invoice_date,d.invoice_number,d.vendor_name,d.description,d.status==="confirmed"?"Confirmada":"Pendiente",number(d.total)]);report.money=[5];report.note="Excluye facturas rechazadas. No certifica que estén pagadas.";
        report.summary=rows.length?"Total de facturas listadas: "+money(sum(rows,"total")):"";
      }else if(selected==="checks"){
        const rows=ctx.checkRows(array(await ctx.checks()),{from,to,type:filter});
        report.headers=["Número","Fecha","Beneficiario","Tipo","Propósito","Importe (USD)"];
        report.rows=rows.map(d=>[d.check_number,d.check_date,d.payee_name,ctx.checkType(d),d.memo,number(d.amount)]);report.money=[5];report.note="Solo cheques emitidos según el filtro existente. No certifica que estén cobrados.";
        report.summary=rows.length?"Total de cheques listados: "+money(sum(rows,"amount")):"";
      }else if(selected==="payroll"){
        const data=await ctx.payroll(from,to), people=array(data?.employees);
        report.headers=["Empleado","Posición","Minutos trabajados","Minutos sobre límite","Nómina acumulada (USD)","Estado"];
        report.rows=cells(people,["name","position","worked_minutes","over_limit_minutes","actual_amount","state"]);report.money=[4];
        report.note="Resultado de payroll_actual. No representa pagos ni crea nómina. Se preservan los estados de origen.";
        report.summary=people.length?(payrollComplete(people)?"Total calculado: "+money(ctx.payrollTotal(data)):"Total no consolidado: existen importes faltantes o incidencias de nómina."):"";
      }else if(selected==="attendance"){
        const data=await ctx.attendance(from,to), people=array(data?.employees);
        report.headers=["Empleado","Fecha","Entrada","Salida almuerzo","Regreso almuerzo","Salida","Minutos regulares","Minutos adicionales aprobados","Estado","Corregida","Excluida"];
        report.rows=people.flatMap(p=>array(p.days).map(d=>[p.name,d.shift_date,prTime(d.clock_in),prTime(d.lunch_out),prTime(d.lunch_in),prTime(d.clock_out),d.regular_minutes,d.approved_overtime_minutes,d.status,d.corrected?"Sí":"No",d.shift_excluded?"Sí":"No"]));
        report.note="Historial de asistencia autorizado. Minutos y estados proceden de la función existente; no se recalculan ni se corrigen ponches.";
      }else if(historical(selected)){
        const events=array(await ctx.history());
        const classification=d=>financeReportHistoryClass(d,cutoff);
        const rows=events.filter(d=>selected==="archive"?classification(d)==="archive":classification(d)==="review"||classification(d)==="administrative");
        report.headers=["Fecha y hora (PR)","Usuario (nombre disponible o ID)","Concepto","Mes presupuestario","Anterior (USD)","Nuevo (USD)","Clasificación","ID de auditoría"];
        report.rows=rows.map(d=>[prTime(d.created_at),d.actor_name||d.user_id,d.new_value?.concept??d.old_value?.concept,d.new_value?.month??d.old_value?.month,number(d.old_value?.amount),number(d.new_value?.amount),classification(d)==="administrative"?"Reclasificación administrativa":classification(d)==="archive"?"Histórico de pruebas":"Pendiente de verificación",d.id]);report.money=[4,5];
        report.note=selected==="archive"?"Historial de pruebas excluido de reportes contables. No sumar importes históricos. La modificación presupuestaria municipal del 17 de septiembre no correspondió a un ingreso recibido, según confirmación de Dirección.":"Revisión documental de cambios de transición y reclasificaciones. No son movimientos financieros. No sumar ni restaurar importes.";
        report.note+=" Nombre actual del perfil si está disponible; de lo contrario, ID registrado. Un guion indica ausencia de actor.";
      }else if(selected==="audit"){
        const rows=array(await ctx.audit(year)).filter(d=>!cutoff||financeReportHistoryClass({...d,action:"update_finance_record"},cutoff)==="audit");
        report.headers=["Usuario","Fecha y hora (PR)","Concepto","Mes presupuestario","Anterior (USD)","Nuevo (USD)"];
        report.rows=rows.map(d=>[d.user_name,prTime(d.created_at),d.concept,d.month,number(d.old_amount),number(d.new_amount)]);report.money=[4,5];
        report.note="Hasta 250 cambios recientes del año fiscal del registro presupuestario, antes de aplicar filtros. No es un listado de transacciones ni certifica el historial completo."+ (cutoff?" Se excluyen pruebas y cambios de transición; consulte el archivo autorizado.":"");
      }else{
        const i=ctx.months().indexOf(month), budget=monthBudget, real=ctx.real(), periodRows=budget.map(r=>({...r,values:[r.values[i]]}));
        if(selected==="budget"){
          report.headers=["Tipo","Categoría","Concepto","Importe presupuestado (USD)"];
          report.rows=budget.map(r=>[r.type==="income"?"Ingreso":"Gasto",r.category,r.concept,number(r.values[i])]);report.money=[3];report.note="Solo renglones con celdas presupuestarias almacenadas para el mes seleccionado. Un renglón ausente no equivale a cero.";
        }else{
          if(cutoff&&month===cutoff.slice(0,7)&&ctx.movements().some(m=>!m.voided_at&&m.counts_in_operating_balance!==false&&m.occurred_on>=month+"-01"&&m.occurred_on<cutoff))throw Error("Hay movimientos documentados previos al inicio contable en este mes. Requieren revisión antes de presentar el balance.");
          const bt=ctx.totals(periodRows);
          const hasIncome=periodRows.some(r=>r.type==="income"&&number(r.values[0])!==null);
          const hasExpense=periodRows.some(r=>r.type==="expense"&&number(r.values[0])!==null);
          const missing=periodRows.filter(r=>number(r.values[0])===null).length;
          const allowedPayroll=ctx.permission("compensation.read")&&ctx.permission("attendance.history.read");
          let actual=null;
          if(allowedPayroll && month<=ctx.today().slice(0,7)){
            const p=await ctx.payroll(month+"-01",lastDay(month));
            const people=array(p?.employees);
            if(payrollComplete(people)) {
              actual=ctx.monthReal(real,ctx.payrollTotal(p),i);
              report.requiresPayroll=true;
            }
          }
          report.headers=["Concepto","Presupuesto registrado (USD)","Movimientos y cálculo operacional (USD)"];
          report.rows=[["Ingresos",hasIncome?bt.income:null,real.monthIncome(i)],["Gastos (incluye nómina real si disponible)",hasExpense?bt.expense:null,actual?.expense??null],["Balance provisional",hasIncome&&hasExpense?bt.net:null,actual?.net??null],["Movimientos de gasto sin nómina calculada",null,real.monthExpense(i)]];
          report.money=[1,2];
          report.note="Los totales presupuestarios usan las celdas registradas para el mes y la fórmula existente; un renglón ausente no equivale a cero. El total real de gastos y el balance requieren nómina autorizada y disponible. No es saldo bancario. No se suman facturas y cheques por separado.";
          if(cutoff&&month===cutoff.slice(0,7))report.note+=" Inicio de movimientos contables: "+cutoff+". La nómina conserva la consulta mensual vigente; su correspondencia con el inicio contable requiere revisión."
          if(month===ctx.today().slice(0,7))report.note+=" Mes en curso: la nómina mensual puede incluir salarios de todo el mes; no es un devengo exacto al día.";
          if(missing)report.note+=" Celdas sin importe en el mes: "+missing+". Los subtotales reflejan únicamente importes registrados.";
          if(selected==="execution")report.note+=" Comparación mensual; no se altera el presupuesto.";
        }
      }
      if(!alive()||!permitted(selected)||id!==seq)return;
      await ctx.revalidate();
      if(!alive()||!permitted(selected)||id!==seq||(report.requiresPayroll&&!payrollAllowed()))return;
      current=report;table(report,result,true);status.textContent="Reporte generado con los parámetros seleccionados ("+((performance.now()-startTime)/1000).toFixed(2)+" s).";updateButtons();
    }catch(e){if(alive()&&id===seq)status.textContent="No se pudo generar el reporte. No se presentan totales parciales. "+String(e?.message||"Revise su sesión o conexión.");}
    finally{busy=false;if(root.isConnected){root.setAttribute("aria-busy","false");activeChoice.textContent="Generar reporte";activeChoice.disabled=false;choices.querySelectorAll("button").forEach(b=>b.disabled=false);updateButtons();}}
  }
  function csvValue(value){
    if(value===null||value===undefined)return '""';
    let s=String(value);
    if(typeof value!=="number"&&/^[\s\u0000-\u001f]*[=+\-@]/.test(s))s="'"+s;
    return '"'+s.replace(/"/g,'""')+'"';
  }
  // Same-document print: do not open a tab or relax the sensitive module gate.
  function printReport(snapshot){
    const authorized=()=>!document.hidden && exportable() && current===snapshot;
    if(!authorized())throw Error("La sesión financiera no está disponible para imprimir.");
    const page=make("main",undefined,"finance-report-print-sheet");
    page.append(make("h2",ctx.museumName()),make("p","INSTITUVA · "+prTime(new Date())));
    table(snapshot,page);
    const body=document.body;
    const cleanup=()=>{
      page.remove();
      body.classList.remove("finance-report-printing");
      window.removeEventListener("afterprint",cleanup);
      window.removeEventListener("beforeprint",beforePrint);
      window.removeEventListener("pagehide",cleanup);
      document.removeEventListener("visibilitychange",onVisibility);
    };
    const beforePrint=()=>{if(!authorized())cleanup();};
    const onVisibility=()=>{if(document.hidden)cleanup();};
    try{
      body.append(page);
      body.classList.add("finance-report-printing");
      // Fail closed if the dedicated print stylesheet is not loaded.
      if(window.getComputedStyle(page).display!=="none")throw Error("No se cargó el formato de impresión.");
      window.addEventListener("beforeprint",beforePrint);
      window.addEventListener("afterprint",cleanup);
      window.addEventListener("pagehide",cleanup);
      document.addEventListener("visibilitychange",onVisibility);
      if(!authorized())throw Error("No se autorizó la impresión.");
      window.print();
    }finally{
      // Chrome/Edge block until print preview closes. Also clean up on cancel/error.
      cleanup();
    }
  }
  async function exportReport(type){
    if(!exportable()||busy||exporting)return;
    const snapshot=current;
    exporting=true;updateButtons();
    try{
      await ctx.revalidate();
      if(!exportable()||current!==snapshot||document.hidden)return;
      if(type==="csv"){
        const rows=[[snapshot.title],[snapshot.period],[snapshot.note],...(snapshot.summary?[[snapshot.summary]]:[]),snapshot.headers,...snapshot.rows];
        const blob=new Blob(["\uFEFF"+rows.map(r=>r.map(csvValue).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"});
        const url=URL.createObjectURL(blob),a=make("a");a.href=url;a.download="instituva-reporte-"+snapshot.kind+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
      }else if(type==="print"){
        printReport(snapshot);
      }
    }catch(e){if(alive()){if(!exportable())invalidate();status.textContent="No se autorizó la exportación o no pudo completarse.";}}
    finally{exporting=false;if(root.isConnected)updateButtons();}
  }
  form.addEventListener("submit",e=>{e.preventDefault();void generate();});
  configure("summary");
}
