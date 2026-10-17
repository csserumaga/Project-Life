import {
  KEY,
  day,
  addDays,
  days,
  initial,
  migrate,
  schedule,
  forecast,
  allowance,
  scenario,
  parseExpenses,
  validState,
} from "./finance.js";
const $ = (s) => document.querySelector(s),
  esc = (x) =>
    String(x ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
let state,
  notice = "",
  page = "overview",
  offset = 16,
  draft = [];
try {
  const saved = localStorage.getItem(KEY);
  const legacy = localStorage.getItem("project-life-v2");
  state = saved
    ? JSON.parse(saved)
    : legacy
      ? migrate(JSON.parse(legacy))
      : initial();
  if (!validState(state)) throw Error("Invalid stored data");
} catch {
  state = initial();
  notice =
    "Saved data could not be read. Export or recover your previous browser storage before saving.";
}
const money = (n) =>
  state.privacy ? "UGX ••••••" : "UGX " + Math.round(n).toLocaleString("en-UG");
const date = (d) =>
  d
    ? new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
      })
    : "Date needed";
const uid = () => crypto.randomUUID();
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    notice = "Saved on this device";
  } catch {
    notice = "Storage full or unavailable. Export a backup now.";
  }
  render();
}
function metric(label, value, sub, cls = "") {
  return `<article class="metric ${cls}"><span class="eyebrow">${label}</span><strong>${value}</strong><small>${sub}</small></article>`;
}
function briefing() {
  const a = allowance(state),
    over = schedule(state).filter((e) => e.date < day());
  if (over.length)
    return "Reconcile overdue items before trusting the forecast. Expected income is never added to your actual cash automatically.";
  if (a.amount < state.daily)
    return `Your daily plan exceeds your cash runway. Keep spending below ${money(a.amount)} until the next expected income.`;
  return `Keep ${money(state.debts.filter((d) => d.due && d.balance > 0).reduce((n, d) => n + d.balance, 0))} reserved for dated repayments. Record income only when it arrives.`;
}
function overview() {
  const a = allowance(state),
    debt = state.debts.reduce((n, d) => n + d.balance, 0),
    f = forecast(state, { horizon: addDays(day(), 30) }),
    bank = state.debts.filter((d) => d.id !== "ojok"),
    original = bank.reduce((n, d) => n + d.original, 0),
    remaining = bank.reduce((n, d) => n + d.balance, 0),
    progress = original
      ? Math.max(0, Math.round((1 - remaining / original) * 100))
      : 100;
  return `<div class="section-heading"><div><span class="eyebrow">YOUR PERSONAL COMMAND CENTER</span><h1>A clearer today.<br><em>A stronger tomorrow.</em></h1></div><span class="mode">${a.amount < state.daily || state.cash < 50000 ? "● Survival mode" : remaining ? "● Stabilise mode" : "● Build mode"}</span></div>
<div class="dashboard"><section class="balance panel"><span class="eyebrow">AVAILABLE RIGHT NOW</span><div class="cash">${money(state.cash)}</div><p>Actual cash · updated by your recorded transactions</p><div class="button-row"><button class="primary" data-action="transaction">＋ Add transaction</button><button data-action="scenario">Can I afford it? ↗</button></div><div class="runway"><span>Until next expected income</span><b>${a.next ? a.count + " days" : "No income scheduled"}</b></div></section><section class="brief panel"><span class="eyebrow">✦ YOUR DAILY BRIEFING</span><h2>Give every shilling<br>a purpose.</h2><p>${briefing()}</p><small>Local planning assistant · no AI service connected</small></section></div>
<div class="metrics">${metric("DAILY CASH LIMIT", money(a.amount), a.next ? "Cash spread until " + date(a.next.date) : "30-day fallback; add expected income", "mint")}${metric("TOTAL DEBT", money(debt), "Includes undated balances")}${metric("30-DAY LOW POINT", money(f.minimum), "Projected with daily living costs", f.minimum < 0 ? "red" : "")}</div>
<div class="dashboard"><section class="panel"><div class="heading"><h2>Your next moves</h2><span class="tag">TODAY</span></div><div class="move"><span>01</span><div><b>Protect your runway</b><p>Daily living budget: ${money(state.daily)}. Keep new borrowing out of the plan.</p></div></div><div class="move"><span>02</span><div><b>Ring-fence loan repayments</b><p>${schedule(state).find((e) => e.kind === "debt" && e.date >= day()) ? "Next planned repayment: " + esc(schedule(state).find((e) => e.kind === "debt" && e.date >= day()).name) + " on " + date(schedule(state).find((e) => e.kind === "debt" && e.date >= day()).date) + "." : "Add or confirm your next repayment date."} Confirm fees with each lender.</p></div></div><div class="move"><span>03</span><div><b>Complete the picture</b><p>${state.rentConfirmed ? "Review your rent bill and income dates." : "Add rent and its due date."} Confirm Ojok’s balance and repayment date.</p></div></div></section><section class="panel"><div class="heading"><h2>Debt escape</h2><span class="tag mint">${progress}% repaid</span></div><p class="muted">Dated bank and mobile loans</p><div class="progress"><i style="width:${progress}%"></i></div>${state.debts.map((d) => `<div class="line"><div><b>${esc(d.name)}</b><small>${d.due ? date(d.due) : "Unscheduled"}${d.estimated ? " · confirm balance" : ""}</small></div><b>${money(d.balance)}</b></div>`).join("")}<button class="text-button" data-page="plan">Manage your plan →</button></section></div>`;
}
function future() {
  const f = forecast(state),
    p = f.points[Math.min(offset, f.points.length - 1)],
    min = Math.min(0, ...f.points.map((p) => p.cash)),
    max = Math.max(1, ...f.points.map((p) => p.cash)),
    y = (n) => 160 - ((n - min) / (max - min)) * 130;
  const poly = f.points
    .map((p, i) => `${(i / (f.points.length - 1)) * 800},${y(p.cash)}`)
    .join(" ");
  return `<div class="section-heading"><div><span class="eyebrow">SEE YOUR DECISIONS AHEAD</span><h1>Meet Future You.</h1><p class="muted">A projection from today's cash, scheduled events, and daily living budget.</p></div><button data-action="scenario">＋ Test a purchase</button></div><section class="panel"><div class="heading"><h2>${date(p.date)} ${p.date.slice(0, 4)}</h2><span class="tag">${offset} days ahead</span></div><svg viewBox="0 0 800 180" role="img" aria-label="Projected cash balance over 180 days"><line x1="0" x2="800" y1="${y(0)}" y2="${y(0)}" stroke="#69746d" stroke-dasharray="5 5"/><polyline points="${poly}" fill="none" stroke="#b7e5a0" stroke-width="3"/><circle cx="${(offset / 180) * 800}" cy="${y(p.cash)}" r="6" fill="#fff"/></svg><label for="future-range">Move through your future</label><input id="future-range" type="range" min="0" max="180" value="${offset}"><div class="heading muted"><span>${date(day())}</span><span>${date(addDays(day(), 180))}</span></div></section><div class="metrics">${metric("PROJECTED CASH", money(p.cash), "After daily costs", p.cash < 0 ? "red" : "mint")}${metric("PLANNED DEBT REMAINING", money(p.debt), "Assumes scheduled payments occur")}${metric("PROJECTED NET WORTH", money(p.net), "Cash + goal savings − debt")}</div><section class="panel"><h2>What this forecast assumes</h2><p class="muted">${money(state.daily)} spent each day, including today. Expected income is credited before bills on its scheduled day. No recurring income is invented. Goal savings are held separately from cash. Negative cash means the plan cannot fund its commitments; debt payments shown after that point are hypothetical.</p><p class="warning">${!state.rentConfirmed ? "Rent is not confirmed. " : ""}${f.overdue.length ? f.overdue.length + " overdue item(s) are excluded; reconcile them in Your plan. " : ""}Undated debts stay outstanding. Dates marked estimated may move. This is a plan, not a guarantee.</p><h3>Coming up</h3>${
    schedule(state)
      .filter((e) => e.date >= day() && e.date <= p.date)
      .map(
        (e) =>
          `<div class="line"><span>${date(e.date)} · ${esc(e.name)} ${e.estimated ? "≈" : ""}</span><b>${e.kind === "income" ? "+" : "−"}${money(e.amount)}</b></div>`,
      )
      .join("") || '<p class="muted">No scheduled events before this date.</p>'
  }</section>`;
}
function plan() {
  return `<div class="section-heading"><div><span class="eyebrow">TURN INTENTIONS INTO A PLAN</span><h1>Your money, assigned.</h1></div><button class="primary" data-action="event">＋ Income or bill</button></div><section class="panel"><h2>Debts</h2>${state.debts.map((d) => `<div class="line"><div><b>${esc(d.name)}</b><small>${d.due ? date(d.due) : "Add a repayment date"}${d.estimated ? " · balance unconfirmed" : ""}</small></div><div class="inline"><b>${money(d.balance)}</b><button data-edit-debt="${esc(d.id)}">Edit</button>${d.balance > 0 ? `<button data-pay="${esc(d.id)}">Repay</button>` : ""}</div></div>`).join("")}<button class="text-button" data-action="debt">＋ Add debt</button></section><section class="panel"><h2>Expected income & bills</h2><p class="muted">Mark received or paid only after money moves. Forecast events do not alter actual cash.</p>${
    state.events
      .filter((e) => !e.done)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(
        (e) =>
          `<div class="line"><div><b>${esc(e.name)}</b><small>${date(e.date)} ${e.estimated ? "· Estimated" : ""} ${e.date < day() ? "· Overdue" : ""}</small></div><div class="inline"><b>${e.kind === "income" ? "+" : "−"}${money(e.amount)}</b><button data-edit-event="${esc(e.id)}">Edit</button><button data-settle="${esc(e.id)}">${e.kind === "income" ? "Receive" : "Pay"}</button></div></div>`,
      )
      .join("") || "<p>No pending income or bills.</p>"
  }</section><section class="panel"><div class="heading"><h2>Goals</h2><button data-action="goal">＋ Add goal</button></div>${state.goals.map((g) => `<div class="line"><div><b>${esc(g.name)}</b><small>${money(g.saved)} of ${money(g.target)}</small></div><button data-fund="${esc(g.id)}">Fund</button></div>`).join("")}</section>`;
}
function activity() {
  return `<div class="section-heading"><div><span class="eyebrow">THE REAL STORY</span><h1>Every move matters.</h1></div><button data-action="transaction">＋ Add transaction</button></div><section class="panel">${
    state.tx
      .slice()
      .reverse()
      .map(
        (t) =>
          `<div class="line"><div><b>${esc(t.name)}</b><small>${date(t.date)} · ${esc(t.kind)}</small></div><b class="${t.kind === "income" ? "positive" : ""}">${t.kind === "income" ? "+" : "−"}${money(t.amount)}</b></div>`,
      )
      .join("") ||
    '<div class="empty"><h2>A fresh chapter.</h2><p>Record your first transaction. Your cash and forecast will update together.</p></div>'
  }</section>`;
}
function settings() {
  return `<div class="section-heading"><div><span class="eyebrow">YOUR DATA, YOUR CONTROL</span><h1>Make it yours.</h1></div></div><section class="panel"><h2>Planning settings</h2><form id="settings-form"><label>Actual cash available (UGX)<input name="cash" type="number" min="0" step="1" required value="${state.cash}"></label><label>Daily living budget (UGX)<input name="daily" type="number" min="0" step="1" required value="${state.daily}"></label><button class="primary">Save settings</button></form><p class="muted">A cash correction replaces your balance; it does not create income.</p></section><section class="panel"><h2>Storage & backups</h2><p>Data is saved in this browser. Cloud sync is disabled because the existing server uses a shared, unauthenticated record. No private financial data is sent to it.</p><div class="button-row"><button data-action="export">Export JSON backup</button><label class="file-button">Restore backup<input id="import" type="file" accept="application/json"></label></div><h3>October 17 update</h3><p>Apply UGX 30,000 cash, UGX 1m DFCU and UGX 180k MTN due November 2, and estimated October 31 income. Ojok’s UGX 1.2m remains unconfirmed. This replaces your plan; export first.</p><button data-action="reset">Apply October 17 snapshot</button></section>`;
}
function render() {
  const titles = {
    overview: "Overview",
    future: "Future Me",
    plan: "Your plan",
    activity: "Activity",
    settings: "Settings",
  };
  $("#app").innerHTML =
    `<aside><a class="brand" href="#overview"><span class="logo">L</span> project life<span class="brand-dot">●</span></a><span class="eyebrow nav-label">YOUR SPACE</span><nav>${Object.entries(
      titles,
    )
      .map(
        ([id, title], i) =>
          `<button data-page="${id}" class="${page === id ? "active" : ""}"><span>${["◈", "↗", "◎", "≋", "⚙"][i]}</span>${title}</button>`,
      )
      .join(
        "",
      )}</nav><div class="sidebar-footer"><span class="local-dot">●</span> Local & private<small>Build a life with breathing room.</small></div></aside><main><header><span>${new Date().toLocaleDateString("en-GB", { timeZone: "Africa/Kampala", weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span><div class="inline"><button data-action="privacy" aria-label="Toggle balance privacy">${state.privacy ? "Show" : "Hide"} balances</button><span class="avatar">C</span></div></header>${state.migrated ? '<div class="banner">Your earlier data was preserved. Review migrated debt dates and duplicate bills in Your plan. Apply the October update in Settings when ready.</div>' : ""}<div class="content">${{ overview, future, plan, activity, settings }[page]()}<footer>PROJECT LIFE <span>Small decisions. A different future.</span></footer></div></main><button class="assistant-button" data-action="assistant">✦ Talk to Life</button><div class="toast" role="status">${esc(notice)}</div><dialog id="modal"></dialog>`;
}
function modal(title, body) {
  const d = $("#modal");
  d.innerHTML = `<div class="heading"><h2>${title}</h2><button data-action="close" aria-label="Close dialog">✕</button></div>${body}`;
  d.showModal();
}
const input = (label, name, type = "text", value = "", extra = "") =>
  `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${extra} required></label>`;
function transaction() {
  modal(
    "Record a transaction",
    `<form id="transaction-form"><label>Type<select name="kind"><option value="expense">Expense</option><option value="income">Income</option></select></label>${input("Description", "name")}${input("Amount (UGX)", "amount", "number", "", 'min="1" step="1"')}${input("Date", "date", "date", day(), `max="${day()}"`)}<button class="primary">Record transaction</button></form>`,
  );
}
function eventForm(id) {
  const e = state.events.find((x) => x.id === id);
  modal(
    e ? "Edit scheduled event" : "Plan income or a bill",
    `<form id="event-form" data-id="${esc(id || "")}">${input("Name", "name", "text", e?.name || "")}<label>Type<select name="kind"><option value="income" ${e?.kind === "income" ? "selected" : ""}>Expected income</option><option value="bill" ${e?.kind === "bill" ? "selected" : ""}>Bill</option></select></label>${input("Amount (UGX)", "amount", "number", e?.amount || "", 'min="1" step="1"')}${input("Date", "date", "date", e?.date || day())}<label class="check"><input name="estimated" type="checkbox" ${!e || e.estimated ? "checked" : ""}> Date or amount is estimated</label><label class="check"><input name="rent" type="checkbox" ${e?.rent ? "checked" : ""}> This is my rent commitment</label><button class="primary">Save event</button></form>`,
  );
}
function debtForm(id) {
  const d = state.debts.find((x) => x.id === id);
  modal(
    d ? "Edit debt" : "Add debt",
    `<form id="debt-form" data-id="${esc(id || "")}">${input("Lender", "name", "text", d?.name || "")}${input("Outstanding balance (UGX)", "balance", "number", d?.balance ?? "", 'min="0" step="1"')}<label>Due date (optional)<input name="due" type="date" value="${d?.due || ""}"></label><p class="muted">Editing the balance does not spend cash. Use Repay for an actual payment.</p><button class="primary">Save debt</button></form>`,
  );
}
function assistant() {
  modal(
    "Talk to Life",
    `<p class="muted">A local spending parser and planning assistant. Try “I spent 10k fuel and 15k on lunch”, “Can I buy shoes for 150k?”, or “What should I do today?”</p><form id="assistant-form"><label>Your message<textarea name="message" required placeholder="I spent 10k fuel and 15k on lunch"></textarea></label><button class="primary">Review →</button></form><div id="assistant-result" aria-live="polite"></div>`,
  );
}
function scenarioForm() {
  modal(
    "Can I afford it?",
    `<p class="muted">Test a purchase over the next 45 days. No cash will be changed.</p><form id="scenario-form">${input("Purchase amount (UGX)", "amount", "number", "", 'min="1" step="1"')}<button class="primary">Run forecast ↗</button></form><div id="scenario-result" aria-live="polite"></div>`,
  );
}
function scenarioResult(amount) {
  const r = scenario(state, amount);
  return `<div class="result ${r.minimum < 0 ? "risk" : "safe"}"><span class="eyebrow">${r.minimum < 0 ? "PRESSURE ON YOUR PLAN" : "FITS THE ENTERED PLAN"}</span><h3>${r.minimum < 0 ? "Wait before spending." : "Your forecast stays above zero."}</h3><p>Lowest projected cash: <b>${money(r.minimum)}</b></p><p>Without this purchase: ${money(r.baseMinimum)}. ${r.shortfall ? "First shortfall: " + date(r.shortfall) + "." : ""}</p><p>${r.safeDate ? "First date that keeps this 45-day forecast nonnegative: " + date(r.safeDate) + "." : "No safe purchase date found in the next 45 days."}</p><small>Through ${date(r.end)}. Estimated income, incomplete rent, undated debts, and overdue items can change this result. It is not a guarantee.</small></div>`;
}
function record(kind, name, amount, date = day()) {
  state.cash += kind === "income" ? amount : -amount;
  state.tx.push({ id: uid(), date, name, amount, kind });
}
function confirmForm(title, description, formId, id, amount) {
  modal(
    title,
    `<p>${description}</p><form id="${formId}" data-id="${esc(id)}">${input("Amount (UGX)", "amount", "number", amount, 'min="1" step="1"')}<button class="primary">Confirm actual payment</button></form>`,
  );
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.page) {
    page = b.dataset.page;
    notice = "";
    render();
    window.scrollTo(0, 0);
    return;
  }
  const action = b.dataset.action;
  if (action === "close") $("#modal").close();
  if (action === "privacy") {
    state.privacy = !state.privacy;
    save();
  }
  if (action === "transaction") transaction();
  if (action === "event") eventForm();
  if (action === "debt") debtForm();
  if (action === "scenario") scenarioForm();
  if (action === "assistant") assistant();
  if (action === "goal")
    modal(
      "Add a goal",
      `<form id="goal-form">${input("Goal name", "name")}${input("Target (UGX)", "target", "number", "", 'min="1" step="1"')}<button class="primary">Create goal</button></form>`,
    );
  if (b.dataset.editEvent) eventForm(b.dataset.editEvent);
  if (b.dataset.editDebt) debtForm(b.dataset.editDebt);
  if (b.dataset.pay) {
    const d = state.debts.find((x) => x.id === b.dataset.pay);
    confirmForm(
      "Repay " + esc(d.name),
      "Only record money you have actually sent.",
      "repay-form",
      d.id,
      d.balance,
    );
  }
  if (b.dataset.fund) {
    const g = state.goals.find((x) => x.id === b.dataset.fund);
    confirmForm(
      "Fund " + esc(g.name),
      "This transfers spendable cash into separate goal savings.",
      "fund-form",
      g.id,
      Math.max(1, g.target - g.saved),
    );
  }
  if (b.dataset.settle) {
    const x = state.events.find((x) => x.id === b.dataset.settle);
    modal(
      x.kind === "income" ? "Record received income" : "Record paid bill",
      `<p>${esc(x.name)} · ${money(x.amount)}</p><p>Confirm that this money has actually moved. This updates cash and removes the event from future projections.</p><form id="settle-form" data-id="${esc(x.id)}"><button class="primary">Confirm ${x.kind === "income" ? "received" : "paid"}</button></form>`,
    );
  }
  if (action === "confirm-expenses") {
    if (draft.reduce((n, t) => n + t.amount, 0) > state.cash) {
      $("#assistant-result").innerHTML +=
        '<p class="warning">These expenses exceed available cash. Correct your cash in Settings first.</p>';
      return;
    }
    draft.forEach((t) => record("expense", t.name, t.amount));
    draft = [];
    save();
  }
  if (action === "export") {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "project-life-" + day() + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  if (action === "reset")
    modal(
      "Replace your current plan?",
      `<p>This applies the October 17 snapshot and clears this version’s transaction history. Export a backup first. Older v2 storage remains untouched.</p><button data-action="confirm-reset" class="primary">Replace with October 17 snapshot</button>`,
    );
  if (action === "confirm-reset") {
    state = initial();
    save();
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "future-range") {
    offset = Number(e.target.value);
    render();
    $("#future-range").focus();
  }
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  const form = e.target,
    fd = new FormData(form),
    v = Object.fromEntries(fd),
    id = form.dataset.id;
  const amount = Number(v.amount);
  if (v.amount && (!Number.isSafeInteger(amount) || amount <= 0)) return;
  if (form.id === "assistant-form") {
    const message = v.message.trim();
    if (/afford|buy|purchase/i.test(message)) {
      const amounts = parseExpenses(message);
      $("#assistant-result").innerHTML = amounts.length
        ? scenarioResult(amounts[0].amount)
        : "<p>Add a price, for example “Can I buy shoes for 150k?”</p>";
      return;
    }
    if (/spent|paid|expense/i.test(message)) {
      draft = parseExpenses(message);
      $("#assistant-result").innerHTML = draft.length
        ? `<h3>Review before recording</h3>${draft.map((t) => `<div class="line"><span>${esc(t.name)}</span><b>${money(t.amount)}</b></div>`).join("")}<p>Total: ${money(draft.reduce((n, t) => n + t.amount, 0))}</p><button data-action="confirm-expenses" class="primary">Confirm ${draft.length} expense(s)</button>`
        : "<p>Try “I spent 10k on fuel”. No money was changed.</p>";
      return;
    }
    $("#assistant-result").innerHTML =
      `<p>${briefing()}</p><p class="muted">I can parse expenses and test purchase amounts. This is a local rules-based assistant.</p>`;
    return;
  }
  if (form.id === "scenario-form") {
    $("#scenario-result").innerHTML = scenarioResult(amount);
    return;
  }
  if (form.id === "settings-form") {
    if (
      ![Number(v.cash), Number(v.daily)].every(
        (n) => Number.isSafeInteger(n) && n >= 0,
      )
    )
      return formError(form, "Enter valid whole-shilling amounts.");
    state.cash = Number(v.cash);
    state.daily = Number(v.daily);
    state.asOf = day();
  }
  if (form.id === "transaction-form") {
    if (v.kind === "expense" && amount > state.cash)
      return formError(
        form,
        "Expense exceeds available cash. Correct your balance first.",
      );
    record(v.kind, v.name, amount, v.date);
  }
  if (form.id === "event-form") {
    const item = {
      id: id || uid(),
      name: v.name,
      kind: v.kind,
      amount,
      date: v.date,
      estimated: !!v.estimated,
      rent: !!v.rent,
    };
    if (id) state.events = state.events.map((x) => (x.id === id ? item : x));
    else state.events.push(item);
    state.rentConfirmed = state.events.some((x) => x.rent);
  }
  if (form.id === "debt-form") {
    if (!Number.isSafeInteger(Number(v.balance)) || Number(v.balance) < 0)
      return formError(form, "Enter a valid whole-shilling balance.");
    const prior = state.debts.find((x) => x.id === id),
      balance = Number(v.balance);
    const item = {
      id: id || uid(),
      name: v.name,
      balance,
      original: Math.max(prior?.original || 0, balance),
      due: v.due,
    };
    if (id) state.debts = state.debts.map((x) => (x.id === id ? item : x));
    else state.debts.push(item);
  }
  if (form.id === "repay-form") {
    const d = state.debts.find((x) => x.id === id);
    if (amount > state.cash || amount > d.balance)
      return formError(form, "Payment exceeds your cash or outstanding debt.");
    d.balance -= amount;
    record("expense", d.name + " repayment", amount);
  }
  if (form.id === "fund-form") {
    const g = state.goals.find((x) => x.id === id);
    if (amount > state.cash)
      return formError(form, "Not enough available cash.");
    g.saved += amount;
    record("transfer", "Fund " + g.name, amount);
  }
  if (form.id === "settle-form") {
    const x = state.events.find((x) => x.id === id);
    if (x.kind === "bill" && x.amount > state.cash)
      return formError(form, "Not enough cash to pay this bill.");
    record(x.kind === "income" ? "income" : "expense", x.name, x.amount);
    x.done = true;
  }
  if (
    form.id === "goal-form" &&
    Number.isSafeInteger(Number(v.target)) &&
    Number(v.target) > 0
  )
    state.goals.push({
      id: uid(),
      name: v.name,
      target: Number(v.target),
      saved: 0,
    });
  save();
});
function formError(form, message) {
  let p = form.querySelector(".form-error");
  if (!p) {
    p = document.createElement("p");
    p.className = "form-error warning";
    p.setAttribute("role", "alert");
    form.append(p);
  }
  p.textContent = message;
}
document.addEventListener("change", async (e) => {
  if (e.target.id !== "import") return;
  try {
    const data = JSON.parse(await e.target.files[0].text());
    if (!validState(data)) throw Error("Invalid backup");
    if (!confirm("Replace this device’s plan with the imported backup?"))
      return;
    state = data;
    save();
  } catch {
    notice = "Could not restore: invalid Project Life v4 backup.";
    render();
  }
});
render();
// Old workers cache private API responses and can serve stale UI. Retire them.
if ("serviceWorker" in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((rs) => rs.forEach((r) => r.unregister()))
    .catch(() => {});
}
