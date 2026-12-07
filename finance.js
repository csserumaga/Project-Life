export const KEY = "project-life-v4";
export const day = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Kampala",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export const addDays = (date, n) =>
  new Date(Date.parse(date + "T12:00:00Z") + n * 86400000)
    .toISOString()
    .slice(0, 10);
export const days = (a, b) =>
  Math.round(
    (Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 86400000,
  );
export function historicalSnapshot() {
  return {
    version: 4,
    cash: 30000,
    daily: 2000,
    asOf: "2026-10-17",
    privacy: false,
    tx: [],
    debts: [
      {
        id: "dfcu",
        name: "DFCU",
        balance: 1000000,
        original: 1000000,
        due: "2026-11-02",
      },
      {
        id: "mtn",
        name: "MTN",
        balance: 180000,
        original: 180000,
        due: "2026-11-02",
      },
      {
        id: "ojok",
        name: "Ojok",
        balance: 1200000,
        original: 1200000,
        due: "",
        estimated: true,
      },
    ],
    events: [
      {
        id: "salary",
        name: "October income",
        amount: 1600000,
        date: "2026-10-31",
        kind: "income",
        estimated: true,
      },
      {
        id: "extra",
        name: "Expected payment",
        amount: 180000,
        date: "2026-10-31",
        kind: "income",
        estimated: true,
      },
    ],
    goals: [
      { id: "reserve", name: "Emergency reserve", target: 500000, saved: 0 },
    ],
    rentConfirmed: false,
  };
}
export function initial() {
  return {version:4,cash:0,daily:0,asOf:day(),privacy:false,tx:[],debts:[],events:[],goals:[],rentConfirmed:false};
}
export function migrate(old) {
  return {
    ...initial(),
    cash: old.cash,
    daily: old.daily ?? 2000,
    asOf: day(),
    privacy: !!old.privacy,
    tx: (old.tx || []).map((x, i) => ({
      id: "old-" + i,
      date: x.d,
      name: x.n,
      amount: x.a,
      kind: x.t,
    })),
    debts: (old.debts || []).map((x, i) => ({
      id: "debt-" + i,
      name: x.n,
      balance: x.a,
      original: x.original || x.a,
      due: "",
    })),
    events: (old.events || []).map((x, i) => ({
      id: "event-" + i,
      name: x.n,
      amount: x.a,
      date: x.d,
      kind: x.kind === "in" ? "income" : "bill",
      estimated: x.confidence !== "confirmed",
    })),
    goals: (old.goals || []).map((x, i) => ({
      id: "goal-" + i,
      name: x.n,
      target: x.target,
      saved: x.saved,
    })),
    migrated: true,
  };
}
export function schedule(s) {
  return [
    ...s.events.filter((e) => !e.done),
    ...s.debts
      .filter((d) => d.balance > 0 && d.due)
      .map((d) => ({
        id: d.id,
        name: d.name + " repayment",
        amount: d.balance,
        date: d.due,
        kind: "debt",
      })),
  ].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (a.kind === "income" ? 0 : 1) - (b.kind === "income" ? 0 : 1),
  );
}
export function forecast(
  s,
  {
    start = day(),
    horizon = addDays(start, 180),
    purchase = 0,
    purchaseDate = start,
  } = {},
) {
  const scheduled = schedule(s);
  let cash = s.cash,
    debt = s.debts.reduce((n, d) => n + d.balance, 0),
    minimum = cash;
  const points = [];
  let shortfall = null;
  for (let date = start; date <= horizon; date = addDays(date, 1)) {
    const entries = scheduled.filter((e) => e.date === date);
    for (const e of entries) {
      cash += e.kind === "income" ? e.amount : -e.amount;
      if (e.kind === "debt") debt -= e.amount;
    }
    cash -= s.daily;
    if (date === purchaseDate) cash -= purchase;
    minimum = Math.min(minimum, cash);
    if (cash < 0 && !shortfall) shortfall = date;
    points.push({
      date,
      cash,
      debt,
      net: cash + s.goals.reduce((a, g) => a + g.saved, 0) - debt,
      entries,
    });
  }
  return {
    points,
    minimum,
    shortfall,
    overdue: scheduled.filter((e) => e.date < start),
  };
}
export function allowance(s, start = day()) {
  const next = schedule(s).find((e) => e.kind === "income" && e.date > start);
  const count = next ? Math.max(1, days(start, next.date)) : 30;
  const committed = schedule(s)
    .filter(
      (e) => e.kind !== "income" && e.date < (next?.date || addDays(start, 30)),
    )
    .reduce((n, e) => n + e.amount, 0);
  return {
    amount: Math.max(0, Math.floor((s.cash - committed) / count)),
    count,
    next,
  };
}
export function scenario(s, amount, start = day()) {
  const end = addDays(start, 45),
    base = forecast(s, { start, horizon: end }),
    changed = forecast(s, { start, horizon: end, purchase: amount });
  let safeDate = null;
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const f = forecast(s, {
      start,
      horizon: end,
      purchase: amount,
      purchaseDate: d,
    });
    if (f.minimum >= 0 && !f.overdue.length) {
      safeDate = d;
      break;
    }
  }
  return { ...changed, baseMinimum: base.minimum, safeDate, end };
}
export function parseExpenses(text) {
  const result = [];
  const pattern =
    /(\d+(?:,\d{3})*(?:\.\d+)?)\s*(k|m)?\b\s*(?:on\s+)?([^\d]*?)(?=\s+(?:and\s+)?\d|$)/gi;
  let match;
  while ((match = pattern.exec(text))) {
    const amount =
      Number(match[1].replaceAll(",", "")) *
      (match[2]?.toLowerCase() === "k"
        ? 1000
        : match[2]?.toLowerCase() === "m"
          ? 1000000
          : 1);
    const name =
      match[3]
        .replace(/\s+and\s*$/i, "")
        .replace(/[.,]+$/, "")
        .trim() || "Expense";
    if (amount > 0 && Number.isFinite(amount)) result.push({ amount, name });
  }
  return result;
}
export function validState(s) {
  const number = (x) => Number.isSafeInteger(x) && x >= 0;
  const date = (x) =>
    typeof x === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(x) &&
    !Number.isNaN(Date.parse(x + "T12:00:00Z")) &&
    new Date(x + "T12:00:00Z").toISOString().slice(0, 10) === x;
  const records = (key, check) =>
    Array.isArray(s[key]) &&
    new Set(s[key].map((x) => x?.id)).size === s[key].length &&
    s[key].every(
      (x) =>
        x && typeof x.id === "string" && typeof x.name === "string" && check(x),
    );
  return (
    !!s &&
    s.version === 4 &&
    number(s.cash) &&
    number(s.daily) &&
    records(
      "tx",
      (x) =>
        number(x.amount) &&
        date(x.date) &&
        ["income", "expense", "transfer"].includes(x.kind),
    ) &&
    records(
      "debts",
      (x) =>
        number(x.balance) &&
        number(x.original) &&
        (x.due === "" || date(x.due)),
    ) &&
    records(
      "events",
      (x) =>
        number(x.amount) && date(x.date) && ["income", "bill"].includes(x.kind),
    ) &&
    records("goals", (x) => number(x.target) && x.target > 0 && number(x.saved))
  );
}
