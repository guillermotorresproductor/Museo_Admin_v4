const assert=require("node:assert/strict");
const fs=require("node:fs");
const test=require("node:test");
const source=fs.readFileSync("js/app.js","utf8");
const from=source.indexOf("function bindFinanceModule()");
const until=source.indexOf("function bindFinanceBudgetPreview()",from);
assert.ok(from>=0 && until>from);
const finance=source.slice(from,until);
test("Finance unlock does not await 12 payroll RPCs",()=>{
 const start=finance.indexOf("const syncFinanceFromSupabase = async");
 const end=finance.indexOf("const loadPayrollForExpenses = async");
 assert.ok(start>=0 && end>start);
 const sync=finance.slice(start,end);
 assert.doesNotMatch(sync,/payroll_actual/);
 assert.doesNotMatch(sync,/Promise\.all\(Array\.from\(\{ length: 12 \}/);
 assert.match(sync,/payrollRealMonths = Array\(12\)\.fill\(null\)/);
});
test("Expense payroll loads one month at a time and stops on timeout",()=>{
 const start=finance.indexOf("const loadPayrollForExpenses = async");
 const end=finance.indexOf("const renderPanel = () =>",start);
 assert.ok(start>=0 && end>start);
 const lazy=finance.slice(start,end);
 assert.match(lazy,/if \(payrollRequested \|\| payrollLoading\) return/);
 assert.match(lazy,/const limit = reportCenterEnabled \? financeMovementMonthIndex\(puertoRicoToday\(\),financeYear,fiscalYearStartMonth\)\+1 : 12;/);
 assert.match(lazy,/for \(let index = 0; index < limit; index \+= 1\)/);
 assert.match(lazy,/context\.ensure\(\);[\s\S]*?await supabasePost\("\/rest\/v1\/rpc\/payroll_actual"[\s\S]*?context\.ensure\(\);/);
 assert.match(lazy,/await supabasePost\("\/rest\/v1\/rpc\/payroll_actual"/);
 assert.match(lazy,/break; \/\/ fail without starting 11 more expensive payroll queries/);
});
test("Missing payroll is not displayed as zero, and does not corrupt real summary",()=>{
 assert.match(finance,/payrollRealMonths\[index\] === null\) return null/);
 assert.match(finance,/amount === null \? "—" : money\(amount\)/);
 assert.match(finance,/amount === null \? "—" : money\(financeMonthReal/);
 assert.match(finance,/Los totales reales que incluyen nómina se muestran cuando/);
});
test("Other finance tabs remain accessible and unchanged",()=>{
 assert.match(finance,/if \(activeTab === "facturas"\)/);
 assert.match(finance,/renderFinanceDocuments\(\)/);
 assert.match(finance,/renderFinanceChecks\(\{ canWrite: canWrite\(\) \}\)/);
 assert.match(finance,/financeApplyReconciledCheckMovements\(movementRows, reconciledCheckMovements\)/);
});

for (const reportCenterEnabled of [false, true]) {
for (const role of ["Administrador General", "Director Ejecutivo", "Gerente Administrativo"]) {
 test("Finanzas conserva la navegación y permite reintentar para " + role + " (reportes: " + reportCenterEnabled + ")", async () => {
  const vm = require("node:vm");
  const start = finance.indexOf("    const loading = module.querySelector");
  const end = finance.indexOf("    sensitiveGate.init();", start);
  assert.ok(start >= 0 && end > start);
  const elements = new Map();
  let closes=0,mounts=0;
  const context = {
    closeMembershipFinance:()=>{closes++;},
    mountMembershipFinance:async()=>{mounts++;context.closeMembershipFinance=()=>{closes++;};},
    module: {
      dataset: {},
      querySelector(key) {
        const element = { style: {}, addEventListener(event, handler) { this[event] = handler; } };
        elements.set(key, element);
        return element;
      }
    },
    gate: {}, loginForm: {}, loginMessage: {}, loginFallback: {},
    isSensitiveModuleUnlocked: () => true,
    hasPermission: permission => permission === "finance.read",
    reportCenterEnabled, performance: { now: () => 100 },
    financeLoadVersion: 0, financeCoreReady: false, financeBudgetPromise: null, financeBudgetError: "",
    payrollRealMonths: Array(12).fill(null), payrollRequested: false, payrollLoading: false, payrollLoadError: "",
    budgetReady: false, renderPanel() {}, independentTab: () => false, canExport: () => true,
    refreshCurrentPermissions: async () => {}, verifyFinanceProfile: async () => {}, setSyncStatus() {},
    syncFinanceFromSupabase: async () => { throw new Error("canceling statement due to statement timeout"); },
    bindSensitiveModuleGate(options) {
      context.unlock = options.onUnlock;
      return { showGate() { context.locked = true; } };
    }
  };
  vm.runInNewContext(finance.slice(start, end), context);
  let rejectQuery;
  let started;
  const running = new Promise(resolve => { started = resolve; });
  context.syncFinanceFromSupabase = () => new Promise((_, reject) => { rejectQuery = reject; started(); });
  const unlocking = context.unlock();
  await running;
  assert.equal(elements.get("[data-finance-loaded]").hidden, false);
  assert.equal(elements.get("[data-finance-exports]").hidden, true);
  assert.equal(context.budgetReady, false);
  assert.equal(closes,1);
  assert.equal(mounts,1);
  rejectQuery(new Error("statement timeout"));
  await unlocking;
  const retry = elements.get("[data-finance-retry]");
  const panel = elements.get("[data-finance-loaded]");
  assert.equal(context.locked, undefined);
  assert.equal(panel.hidden, false);
  assert.equal(retry.hidden, false);
  context.syncFinanceFromSupabase = async () => {};
  await retry.click();
  assert.equal(context.financeCoreReady, true);
  assert.equal(context.budgetReady, !reportCenterEnabled);
  assert.equal(elements.get("[data-finance-exports]").hidden, reportCenterEnabled);
  assert.equal(retry.hidden, true);
  assert.equal(closes,2);
  assert.equal(mounts,2);
  context.hasPermission = () => false;
  await retry.click();
  assert.equal(context.locked, true);
  assert.equal(closes,3);
  assert.equal(mounts,2);
});

}
}

test("Budget pagination retries the current cursor without losing or repeating records", async () => {
  const start = finance.indexOf("  const loadFinanceBudgetRecords = async");
  const end = finance.indexOf("  // Read the selected month", start);
  assert.ok(start >= 0 && end > start);
  const load = new Function("supabaseGet", "financeMonths", finance.slice(start,end) + "\nreturn loadFinanceBudgetRecords;");
  const ctx = { museum: "test", ensure() {} };
  const read = (get, context = ctx, month = null) => load(get, ["Septiembre"])(context, 2026, month);
  const line = { name: "Prueba", category: "Prueba", record_type: "income", counts_in_operating_balance: true };
  const all = Array.from({ length: 137 }, (_, n) => ({ id: n + 1, month: "Septiembre", year: 2026, finance_budget_lines: line }));
  let retried = false;
  const mock = async path => {
    const params = new URL(path, "https://example.test").searchParams;
    assert.equal(params.get("museum_id"), "eq.test");
    assert.equal(params.get("year"), "eq.2026");
    assert.equal(params.get("order"), "id.asc");
    const cursor = Number((params.get("id") || "gt.0").slice(3));
    const limit = Number(params.get("limit"));
    if (cursor && limit === 64 && !retried) {
      retried = true;
      throw Error("statement timeout");
    }
    return all.filter(row => row.id > cursor).slice(0, limit);
  };
  const result = await read(mock);
  assert.ok(retried);
  assert.deepEqual(result.map(row => row.id), all.map(row => row.id));
  let calls = 0;
  await assert.rejects(read(async () => { calls++; throw Error("statement timeout"); }), /statement timeout/);
  assert.equal(calls, 4);
  await assert.rejects(read(async () => { throw Error("unexpected request"); }, {museum:"test", ensure(){throw Error("Sesión financiera no autorizada.");}}), /Sesión financiera no autorizada/);
  await assert.rejects(read(async () => [{...all[0],month:"Octubre"}],ctx,"Septiembre"), /período presupuestario distinto/);
  await assert.rejects(read(async () => [{...all[0],finance_budget_lines:null}]), /renglón canónico/);
});
