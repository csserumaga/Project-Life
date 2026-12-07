import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  historicalSnapshot,
  forecast,
  allowance,
  parseExpenses,
  scenario,
  migrate,
} from "./finance.js";
const start = "2026-10-17";
test("snapshot and daily runway use the October update", () => {
  const s = historicalSnapshot();
  assert.equal(s.cash, 30000);
  assert.equal(
    s.debts.reduce((n, d) => n + d.balance, 0),
    2380000,
  );
  assert.deepEqual(
    { ...allowance(s, start), next: null },
    { amount: 2142, count: 14, next: null },
  );
});
test("forecast includes daily costs, both incomes and November repayments without mutating actual cash", () => {
  const s = historicalSnapshot();
  const f = forecast(s, { start, horizon: "2026-11-02" });
  assert.equal(f.points.at(-1).cash, 596000);
  assert.equal(f.points.at(-1).debt, 1200000);
  assert.equal(f.minimum, 2000);
  assert.equal(s.cash, 30000);
});
test("multiple colloquial amounts are parsed independently", () => {
  assert.deepEqual(parseExpenses("I spent 10k fuel and 15k on lunch"), [
    { amount: 10000, name: "fuel" },
    { amount: 15000, name: "lunch" },
  ]);
  assert.equal(parseExpenses("Can I buy shoes for 150k?")[0].amount, 150000);
  assert.equal(parseExpenses("I spent 1.5k on tea")[0].amount, 1500);
  assert.equal(parseExpenses("I spent 10,000 on fuel")[0].amount, 10000);
});
test("purchase shortfall and delay account for the entire horizon", () => {
  const s = historicalSnapshot(),
    r = scenario(s, 150000, start);
  assert.equal(r.shortfall, start);
  assert.equal(r.safeDate, "2026-10-31");
  assert.equal(r.minimum, -148000);
});
test("past income is not silently counted and undated debts stay outstanding", () => {
  const s = historicalSnapshot(),
    f = forecast(s, { start: "2026-11-03", horizon: "2026-11-03" });
  assert.equal(f.points[0].cash, 28000);
  assert.equal(f.overdue.length, 4);
  assert.equal(f.points[0].debt, 2380000);
});
test("recorded events are excluded from forecasts", () => {
  const s = historicalSnapshot();
  s.events[0].done = true;
  assert.equal(
    forecast(s, { start, horizon: "2026-11-02" }).points.at(-1).cash,
    -1004000,
  );
});
test("migration preserves old balances and transactions", () => {
  const s = migrate({
    cash: 123,
    daily: 5,
    tx: [{ d: start, n: "Fuel", a: 20, t: "expense" }],
    debts: [{ n: "Loan", a: 500, original: 600 }],
    events: [],
    goals: [],
  });
  assert.equal(s.cash, 123);
  assert.equal(s.debts[0].balance, 500);
  assert.equal(s.tx[0].amount, 20);
  assert.equal(s.migrated, true);
});

test("backup validation rejects malformed dates, amounts and collections", async () => {
  const { validState } = await import("./finance.js");
  assert.equal(validState(historicalSnapshot()), true);
  for (const modify of [
    (s) => (s.events[0].date = "2026-02-31"),
    (s) => (s.debts[0].balance = -1),
    (s) => (s.goals = [{}]),
    (s) => (s.tx = [null]),
    (s) => (s.cash = NaN),
  ]) {
    const s = historicalSnapshot();
    modify(s);
    assert.equal(validState(s), false);
  }
});

test("new users start with no personal financial records",()=>{const s=initial();assert.equal(s.cash,0);assert.equal(s.debts.length,0);assert.equal(s.events.length,0);});
