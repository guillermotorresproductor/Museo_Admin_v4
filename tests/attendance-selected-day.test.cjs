const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { JSDOM } = require("jsdom");

test("daily attendance loads the selected date and ignores late responses", async () => {
  const { document, Event } = new JSDOM(fs.readFileSync("reportes.html", "utf8")).window;
  const app = fs.readFileSync("js/app.js", "utf8");
  const source = app.slice(app.indexOf("function bindAttendanceHistory()"), app.indexOf("function bindTodayStaffStatus()"));
  const pending = [];
  const context = {
    document, puertoRicoToday: () => "2026-12-06", hasPermission: () => true,
    attendancePeriodBounds: (kind, date) => ({ from: date, to: date }),
    safeHtml: String, formatPortalDate: String,
    fetchAttendanceHistory: (from, to, former) => new Promise(resolve => pending.push({ from, to, former, resolve }))
  };
  vm.runInNewContext(source + "\nbindAttendanceHistory()", context);
  const anchor = document.querySelector("[name=anchor]");
  const today = document.querySelector("[data-today-staff]");
  const body = document.querySelector("[data-history-body]");
  const select = date => {
    anchor.value = date;
    anchor.dispatchEvent(new Event("change"));
  };
  assert.equal(today.hidden, false);
  select("2026-12-03");
  select("2026-12-04");
  assert.equal(today.hidden, true);
  assert.deepEqual(pending.map(({from, to, former}) => [from, to, former]), [
    ["2026-12-03", "2026-12-03", false], ["2026-12-04", "2026-12-04", false]
  ]);
  pending[1].resolve({ employees: [{ employee_id: "1", name: "Prueba", days: [
    { shift_date: "2026-12-04", clock_in: "08:00", regular_minutes: 480, status: "COMPLETA" }
  ] }] });
  await new Promise(setImmediate);
  pending[0].resolve({ employees: [] });
  await new Promise(setImmediate);
  assert.match(body.textContent, /Prueba.*08:00.*8 h 00 min.*Completa/);
  assert.match(document.querySelector("[data-period-label]").textContent, /4.*2026/);
  select("2026-12-06");
  assert.equal(today.hidden, false);
  assert.equal(document.querySelector("[data-attendance-history]").hidden, true);
});
