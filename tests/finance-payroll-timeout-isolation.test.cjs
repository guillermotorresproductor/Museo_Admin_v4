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
 assert.match(lazy,/for \(let index = 0; index < 12; index \+= 1\)/);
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

test("A timed-out Finance read can be retried within the confirmed session", async () => {
  const vm = require("node:vm");
  const start = finance.indexOf("    const loading = module.querySelector");
  const end = finance.indexOf("    sensitiveGate.init();", start);
  assert.ok(start >= 0 && end > start);
  const elements = new Map();
  const context = {
    module: {
      querySelector(key) {
        const element = { style: {}, addEventListener(event, handler) { this[event] = handler; } };
        elements.set(key, element);
        return element;
      }
    },
    gate: {}, loginForm: {}, loginMessage: {}, loginFallback: {},
    isSensitiveModuleUnlocked: () => true,
    hasPermission: () => true,
    loadFinancePanel: async () => { throw new Error("canceling statement due to statement timeout"); },
    bindSensitiveModuleGate(options) {
      context.unlock = options.onUnlock;
      return { showGate() { context.locked = true; } };
    }
  };
  vm.runInNewContext(finance.slice(start, end), context);
  await context.unlock();
  const retry = elements.get("[data-finance-retry]");
  const panel = elements.get("[data-finance-loaded]");
  assert.equal(context.locked, undefined);
  assert.equal(panel.style.display, "none");
  assert.equal(retry.hidden, false);
  context.loadFinancePanel = async () => {};
  await retry.click();
  assert.equal(panel.style.display, "");
  assert.equal(retry.hidden, true);
  context.hasPermission = () => false;
  await retry.click();
  assert.equal(context.locked, true);
});

test("Budget pagination retries the current cursor without losing or repeating records", async () => {
  const start = finance.indexOf("    const records = [];", finance.indexOf("const syncFinanceFromSupabase"));
  const end = finance.indexOf("    rows = rowsFromFinanceRecords", start);
  const read = new Function("supabaseGet", "currentProfile", "financeYear",
    "return (async () => {" + finance.slice(start, end) + "return records;})()");
  const line = { name: "Prueba", category: "Prueba", record_type: "income", counts_in_operating_balance: true };
  const all = Array.from({ length: 137 }, (_, n) => ({ id: n + 1, finance_budget_lines: line }));
  let retried = false;
  const mock = async path => {
    const params = new URL(path, "https://example.test").searchParams;
    const cursor = Number((params.get("id") || "gt.0").slice(3));
    const limit = Number(params.get("limit"));
    if (cursor && limit === 64 && !retried) {
      retried = true;
      throw Error("statement timeout");
    }
    return all.filter(row => row.id > cursor).slice(0, limit);
  };
  const result = await read(mock, { museum_id: "test" }, 2026);
  assert.ok(retried);
  assert.deepEqual(result.map(row => row.id), all.map(row => row.id));
  let calls = 0;
  await assert.rejects(read(async () => { calls++; throw Error("statement timeout"); }, { museum_id: "test" }, 2026));
  assert.equal(calls, 4);
});
