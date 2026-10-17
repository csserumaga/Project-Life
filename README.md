# Project Life

A local-first personal money command center, built with native JavaScript modules.

## Develop

Node 24 was used for validation.

```sh
npm install --package-lock=false
npm run dev
npm test
```

The development server binds to `127.0.0.1:3000`; override `PORT` when necessary. No frontend build is required. Vercel can continue serving the static files and `api/` handlers.

## Included

- October 17, 2026 starting plan: UGX 30,000 cash, DFCU UGX 1m and MTN UGX 180k due November 2; estimated income of UGX 1.6m and UGX 180k on October 31. Ojok UGX 1.2m is explicitly unconfirmed.
- Daily cash limit, actual transaction recording, income/bill settlement, partial debt repayments, goal funding, and editable cash and living budget.
- 180-day forecast slider and 45-day purchase simulation. Daily expenses include today. Incoming events precede outgoing events on the same day. No recurring income is assumed. Past unrecorded events are flagged and excluded; undated debt remains outstanding.
- Local assistant parsing multiple expenses (`I spent 10k fuel and 15k on lunch`) with confirmation, plus purchase questions. It is rules-based, not connected to an LLM.
- Browser persistence, balance hiding, JSON export/restore, mobile layout, and migration from `project-life-v2`. Migration preserves balances and history; review old bill/debt duplication before forecasting. Applying the new October snapshot is an explicit replacement action.

## Limits

Amounts and dates are a plan, not financial guarantees. Add rent and verify expected income and loan settlement amounts. Future projections do not automatically change actual cash. A negative forecast cannot fund the repayments it projects. Voice recognition and career/study/health modules are not implemented.

The UI does not call the existing cloud state endpoint: it uses one unauthenticated shared `primary` record. Authenticated per-user data access must be implemented before enabling cloud sync. Existing API handlers remain for compatibility and require Neon configuration; this local UI requires no credentials. Do not expose the old state endpoint with real financial data. Data is stored in localStorage, not encrypted; use a trusted browser and export backups. Balance hiding is a visual control, not access control.

The previous service worker is retired to prevent stale UI and cached financial API responses. Offline reload is not supported in this version. Previously loaded clients may need one online reload to pick up the worker retirement.

## Validation

`npm test` exercises runway, forecast accounting, expense parsing, purchase timing, overdue events, settlement exclusion, and legacy migration. Browser smoke validation also covers recording expenses, persistence after reload, the slider, receiving income, repaying debt, purchase simulation, and mobile overflow.
