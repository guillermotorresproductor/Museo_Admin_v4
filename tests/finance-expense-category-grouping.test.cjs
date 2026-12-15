const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const test = require("node:test");
const model = fs.readFileSync("js/finance-model.js","utf8");
const app = fs.readFileSync("js/app.js","utf8");
const ctx=vm.createContext({});
vm.runInContext(model,ctx);

const rows=[
  {category:"Gastos Operacionales",concept:"Agua",sortOrder:1},
  {category:"Servicios Contratados",concept:"ArtBiz",sortOrder:14},
  {category:"Gastos Operacionales",concept:"Mensajería",sortOrder:25},
  {category:"Servicios Contratados",concept:"ArteGrafiko",sortOrder:26},
  {category:"Servicios Contratados",concept:"Servicios Profesionales",sortOrder:27},
  {category:"Otros Gastos",concept:"Misceláneos",sortOrder:31}
];
test("expense categories are contiguous and ordered",()=>{
 const copy=[...rows].sort(ctx.financeRealExpenseCategoryCompare);
 assert.deepEqual(copy.map(x=>x.concept),[
  "Agua","Mensajería","ArtBiz","ArteGrafiko","Servicios Profesionales","Misceláneos"]);
 const categoryTransitions=copy.map(x=>x.category).filter((x,i,a)=>i===0||x!==a[i-1]);
 assert.deepEqual(categoryTransitions,["Gastos Operacionales","Servicios Contratados","Otros Gastos"]);
});
test("source expense cells and rows remain unchanged",()=>{
 const prior=JSON.stringify(rows);
 [...rows].sort(ctx.financeRealExpenseCategoryCompare);
 assert.equal(JSON.stringify(rows),prior);
});
test("the grouping comparator is used only for the real-expense view",()=>{
 assert.match(app,/const visibleRows = \(showReal \? \[\.\.\.rows, \.\.\.unbudgetedExpenseRows\][\s\S]*?\.sort\(financeRealExpenseCategoryCompare\)[\s\S]*?: rows\.filter\(filter\)\);/);
});


test("expense display omits redundant prefixes but preserves amounts and missing payroll",()=>{
 const start=app.indexOf("  const renderFinanceTable = ");
 const end=app.indexOf("  const renderReports = ",start);
 assert.ok(start>=0 && end>start);
 const fixture={
  rows:[{id:"fixture",type:"expense",category:"Gastos Operacionales",concept:"Concepto ficticio",budgetLineId:"fixture",values:[null,12],recordIds:[null,"fixture"]}],
  unbudgetedExpenseRows:[],financeMonths:["Mes A","Mes B"],
  financeRealExpenseCategoryCompare:()=>0,money:v=>"$"+v.toFixed(2),
  realMovements:{amount:(_,i)=>[0,12.34][i],monthExpense:i=>[0,12.34][i]},
  payrollRealMonths:[null,8.1],financeMonthReal:(r,n,i)=>({expense:r.monthExpense(i)+n}),
  safeHtml:s=>s,canWrite:()=>false
 };
 const render=vm.runInNewContext(app.slice(start,end)+"\nrenderExpenseSummaryTable();",fixture);
 assert.match(render,/Importes registrados \(USD\)/);
 assert.doesNotMatch(render,/Real \$/);
 assert.deepEqual([...render.matchAll(/\$\d+\.\d{2}|—/g)].map(m=>m[0]),["$0.00","$12.34","$0.00","$12.34","—","$8.10","—","$20.44"]);
 assert.match(render,/data-finance-expense-detail/);
 assert.match(render,/<strong>TOTAL DE GASTOS<\/strong>/);
 assert.doesNotMatch(render,/data-finance-row=/);
 const budget=vm.runInNewContext(app.slice(start,end)+"\nrenderFinanceTable('Ingresos',()=>true);",{...fixture});
 assert.match(budget,/data-finance-row=/);
 assert.doesNotMatch(budget,/Importes registrados/);
});

test("INSTITUVA legal footer is identical across administrative modules",()=>{
 const start=app.indexOf("function renderFooter() {");
 const end=app.indexOf("function bindSidebarToggle()",start);
 assert.ok(start>=0 && end>start);
 const render=(value)=>{
  const footer={dataset:{footer:value},innerHTML:""};
  vm.runInNewContext(app.slice(start,end)+"\nrenderFooter();",{document:{querySelector:()=>footer}});
  return footer.innerHTML;
 };
 const expected=render("instituva-finance");
 assert.match(expected,/© 2026 INSTITUVA\. Todos los derechos reservados\./);
 assert.match(expected,/Sistema Administrativo v4\.0/);
 assert.equal(render(""),expected);
 assert.equal(render(undefined),expected);
 assert.equal(render("other"),expected);
 assert.doesNotMatch(expected,/© 2025 Museo/);
 assert.doesNotThrow(()=>vm.runInNewContext(app.slice(start,end)+"\nrenderFooter();",{document:{querySelector:()=>null}}));
 const pages=["finanzas.html","dashboard.html","colecciones-museograficas.html","inventario.html","documentos.html","usuarios-externos.html"];
 for(const path of pages){
  const page=fs.readFileSync(path,"utf8");
  assert.match(page,/<footer class="site-footer" data-footer(?:="instituva-finance")?><\/footer>/,path);
  assert.match(page,/src="js\/app\.js\?/,path);
 }
 const finance=fs.readFileSync("finanzas.html","utf8");
 assert.match(finance,/finance=20261207-panel&amp;ui=20261214-finance-mmdpr-activation/);
});
