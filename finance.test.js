import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  forecast,
  allowance,
  parseExpenses,
  scenario,
  migrate,
} from "./finance.js";
const start = "2027-01-01";
function fixture(){
 return {...initial(),cash:40000,daily:2000,debts:[{id:"a",name:"Sample loan",balance:800000,original:800000,due:"2027-01-17"},{id:"b",name:"Sample second loan",balance:100000,original:100000,due:"2027-01-17"},{id:"c",name:"Undated sample loan",balance:200000,original:200000,due:""}],events:[{id:"income-a",name:"Sample income",amount:1200000,date:"2027-01-15",kind:"income"},{id:"income-b",name:"Sample bonus",amount:100000,date:"2027-01-15",kind:"income"}]};
}
test("snapshot and daily runway use the synthetic fixture", () => {
  const s = fixture();
  assert.equal(s.cash, 40000);
  assert.equal(
    s.debts.reduce((n, d) => n + d.balance, 0),
    1100000,
  );
  assert.deepEqual(
    { ...allowance(s, start), next: null },
    { amount: 2857, count: 14, next: null },
  );
});
test("forecast includes daily costs, both incomes and November repayments without mutating actual cash", () => {
  const s = fixture();
  const f = forecast(s, { start, horizon: "2027-01-17" });
  assert.equal(f.points.at(-1).cash, 406000);
  assert.equal(f.points.at(-1).debt, 200000);
  assert.equal(f.minimum, 12000);
  assert.equal(s.cash, 40000);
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
  const s = fixture(),
    r = scenario(s, 150000, start);
  assert.equal(r.shortfall, start);
  assert.equal(r.safeDate, "2027-01-15");
  assert.equal(r.minimum, -138000);
});
test("past income is not silently counted and undated debts stay outstanding", () => {
  const s = fixture(),
    f = forecast(s, { start: "2027-01-18", horizon: "2027-01-18" });
  assert.equal(f.points[0].cash, 38000);
  assert.equal(f.overdue.length, 4);
  assert.equal(f.points[0].debt, 1100000);
});
test("recorded events are excluded from forecasts", () => {
  const s = fixture();
  s.events[0].done = true;
  assert.equal(
    forecast(s, { start, horizon: "2027-01-17" }).points.at(-1).cash,
    -794000,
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
  assert.equal(validState(fixture()), true);
  for (const modify of [
    (s) => (s.events[0].date = "2026-02-31"),
    (s) => (s.debts[0].balance = -1),
    (s) => (s.goals = [{}]),
    (s) => (s.tx = [null]),
    (s) => (s.cash = NaN),
  ]) {
    const s = fixture();
    modify(s);
    assert.equal(validState(s), false);
  }
});

test("new users start with no personal financial records",()=>{const s=initial();assert.equal(s.cash,0);assert.equal(s.debts.length,0);assert.equal(s.events.length,0);});
