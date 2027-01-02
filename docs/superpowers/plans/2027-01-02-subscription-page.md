# Subscription & Plans page: implementation plan

**Goal:** a `/subscription` page matching the approved design, with working Billing API buttons.
**Design:** [short design](../specs/2027-01-02-subscription-page-design.md) and its image. Read both first.
**Architecture:** pure rules in `src/subscription/`, Shopify calls in `billing.ts`, two server actions, a client
component for the cards. The plan is read from Shopify on each load; nothing is stored.
**Stack:** Next.js 16 server actions, React 19, Tailwind `form-*` tokens, Shopify Admin GraphQL, Vitest.

```mermaid
flowchart LR
    T1[1 Plan rules] --> T2[2 Shopify calls] --> T3[3 Server actions] --> T5[5 Cards]
    T1 --> T4[4 Button rules and small parts] --> T5 --> T6[6 Page and menu]
```

```mermaid
flowchart LR
    Page[subscription/page] --> Billing[billing.ts] --> Shopify[(Shopify)]
    Page --> State[planState.ts]
    Page --> Cards[SubscriptionPlans] --> Actions[subscriptionActions] --> Billing
```

## Rules for every task

- Code rules in `docs/coding-guidelines.md` are lint errors: 3+ letter noun names, verb function names, at most
  2 parameters (else one object) and 2 branches, nothing read or called from outside a function. Add a private
  helper as an injected parameter when lint needs one; exported names below stay as written.
- Test first: write the test, see it fail, then write the code.
- One pull request per task, into `dev`, at most 200 changed lines, never stacked. If it depends on an open one,
  carry its commits and title it "Includes #N". Never push to `main`.
- Each task bumps the patch version in `package.json` and `package-lock.json`.
- Before each commit: `npx vitest run && npx tsc --noEmit && npm run lint && npm run build` all pass.
- Copy text exactly. No AI attribution anywhere.

## Review focus

1. Approval declined or abandoned: the page shows the previous plan (task 1).
2. A button clicked twice: one charge only (task 5).
3. A development store turned into a real one keeps a test subscription: it shows Free (task 2).
4. Shopify refuses the charge: its message shows and nothing changes (tasks 2 and 5).
5. Already downgraded in another tab: downgrading again succeeds and the page refreshes (task 3).

## Task 1: plan rules

Files: `src/subscription/plans.ts`, `src/subscription/planState.ts`, `tests/subscription/planState.test.ts`.

`plans.ts`: type `BillingCycle = 'monthly' | 'annual'`; `SUBSCRIPTION_NAME = 'Smooth Discounts Paid'`;
`TRIAL_DAYS = 7`; `PRICE_BY_CYCLE = { monthly: 9.99, annual: 99 }`;
`INTERVAL_BY_CYCLE = { monthly: 'EVERY_30_DAYS', annual: 'ANNUAL' }`; `isBillingCycle(value: unknown)`;
`FREE_FEATURES` and `PAID_FEATURES` as `{ label, isIncluded }[]`. Labels in order: "1 active Mix and match
deals" (paid: "Unlimited Mix and match deals"), "Multiple tiers per deal", "Product page widget", "Product card
discount badges", "Cart nudge", "Reporting", "Timed flash deals", "POS". Free excludes the last four.

`planState.ts`:
- `SubscriptionRecord { id, status, createdAt, interval }` (strings)
- `PlanState { subscriptionId: string | null; cycle: BillingCycle | null; trialDaysLeft: number }`; null cycle = Free
- `countTrialDaysLeft({ firstApprovedAt: string | null, nowMs: number }): number`: 7 less whole days since, never below 0
- `summarizePlan({ records, nowMs, countDaysLeft }): PlanState`: the `ACTIVE` record is the plan; the trial counts
  from the earliest `ACTIVE`, `CANCELLED` or `FROZEN` record

- [ ] Tests, with `NOW = new Date('2027-01-10T12:00:00Z').getTime()`:
  - days left: `null` → 7; `'2027-01-10T11:00:00Z'` → 7; `'2027-01-07T11:00:00Z'` → 4; `'2026-12-01T00:00:00Z'` → 0
  - `[]` → `{ subscriptionId: null, cycle: null, trialDaysLeft: 7 }`
  - only `DECLINED`, `EXPIRED`, `PENDING` records → the same
  - `ACTIVE` `ANNUAL` from `'2027-01-09T12:00:00Z'` → its id, `'annual'`, 6
  - `CANCELLED` from `'2027-01-01…'` plus `ACTIVE` `EVERY_30_DAYS` → `'monthly'`, 0
  - `FROZEN` from `'2027-01-05T12:00:00Z'` → `null`, `null`, 2
- [ ] Implement, check, commit `feat: add the subscription plan rules (0.23.204)`

## Task 2: Shopify calls

Files: `src/subscription/billing.ts`, `tests/subscription/billing.test.ts`.

- `ShopQuery` = the shape of `shopifyQuery(query, variables?)`
- `ChargeResult = { ok: true; confirmationUrl } | { ok: false; message }`; `CancelResult = { ok: true } | { ok: false; message }`
- `readBilling({ query }): Promise<{ records, isTestStore }>`: `shop.plan.partnerDevelopment` and
  `currentAppInstallation.allSubscriptions(first: 50, reverse: true)` with `id status test createdAt` and the
  recurring line item's `interval`. When not a development store, drop `test` records.
- `createCharge({ query, cycle, trialDays, isTest, returnUrl }): Promise<ChargeResult>`: `appSubscriptionCreate`,
  price in `USD`, `replacementBehavior: APPLY_IMMEDIATELY`
- `cancelCharge({ query, subscriptionId }): Promise<CancelResult>`: `appSubscriptionCancel`, `prorate: true`
- `buildReturnUrl({ shop, clientId })` → `https://{shop}/admin/apps/{clientId}/subscription`

- [ ] Tests, with a fake `query`:
  - a development store keeps test records and reads `interval`; another store drops them
  - create sends `name`, `returnUrl`, `test: true`, `trialDays: 4`, one line with `99`, `USD`, `ANNUAL`
  - the create text has `APPLY_IMMEDIATELY`; the cancel text has `prorate: true` and sends `{ id }`
  - `userErrors` messages come back joined with `. `; no address and no error →
    `'Shopify did not return an approval address.'`
- [ ] Implement, check, commit `feat: read, create and cancel subscriptions (0.23.205)`

The field names were read from Shopify's 2027-01 reference; the app calls 2025-10. The first test charge confirms them.

## Task 3: server actions

Files: `src/actions/subscriptionActions.ts`, `tests/actions/subscriptionActions.test.ts`. Wire it like
`src/actions/saveSettings.ts`.

- `startSubscriptionAction(cycle: BillingCycle): Promise<ChargeResult>`
- `cancelSubscriptionAction(): Promise<CancelResult>`

Both read Shopify again; neither trusts an id or trial length from the browser.

- [ ] Tests (fake `shopifyQuery`, `getRequestShop`, `revalidatePath`):
  - `'weekly'` → `'Unknown billing cycle.'`, Shopify not called
  - the cycle already active → `'You are already on this plan.'`, no charge
  - a new development store → `test: true`, `trialDays: 7`, the return address
  - cancel sends the active id and calls `revalidatePath('/subscription')`
  - cancel with nothing active → `{ ok: true }`, no cancel call, still revalidates
- [ ] Implement, check, commit `feat: add the subscribe and downgrade actions (0.23.206)`

## Task 4: button rules and small parts

Files: `src/subscription/cardButtons.ts`, `src/subscription/components/FeatureList.tsx` and `CycleToggle.tsx`,
`tests/subscription/cardButtons.test.ts`, `tests/subscription/parts.test.tsx`.

- `CardButton { label: string; isOff: boolean }`
- `pickFreeButton({ isPaid })`; `pickPaidButton({ currentCycle, selectedCycle, trialDaysLeft })`
- `FeatureList({ features })`: check icon if included, else a dash and hidden text "Not included"
- `CycleToggle({ cycle, onCycleChange })`: "Monthly" and "Annual" with `aria-pressed`, badge "Save 17%"

- [ ] Tests, as (current, selected, days) → label:
  - `(null, annual, 7)` "Start 7-day free trial"; `(null, monthly, 3)` "Start 3-day free trial";
    `(null, annual, 0)` "Upgrade to Paid"
  - `(annual, annual, 0)` "Current Plan", off; `(annual, monthly, 0)` "Switch to monthly";
    `(monthly, annual, 5)` "Switch to annual"
  - free card: not paid → "Current Plan", off; paid → "Downgrade to Free"
  - the list marks excluded items; the toggle reports the clicked cycle
- [ ] Implement, check, commit `feat: add the plan card parts (0.23.207)`

## Task 5: cards

Files: `FreeCard.tsx`, `PaidCard.tsx`, `SubscriptionPlans.tsx` in `src/subscription/components/`,
`tests/subscription/subscriptionPlans.test.tsx`.

`SubscriptionPlans({ currentCycle, trialDaysLeft, startAction, cancelAction, openTop })`. `openTop(url)` defaults,
inside the component, to `window.open(url, '_top')` so approval leaves the app's frame. Selected cycle starts at
`currentCycle ?? 'annual'`. Both buttons are off while an action runs. Cards: two columns from `md`, one below.
"Active Plan" pill on the Free card when free, on the Paid card when the current cycle is selected. Prices "$0 / month", "$9.99 / month", "$99 / year"; Free text
"A real taste—ideal for a single multibuy deal."; trial pill "N-day free trial" only when free and N > 0.

- [ ] Tests:
  - free: "$99 / year" and "Start 7-day free trial"; "Monthly" shows "$9.99 / month"
  - the trial button calls `startAction('annual')`, then `openTop` with the address
  - a refusal shows as an alert and `openTop` is not called; a thrown error shows
    "Could not reach Shopify. Try again."
  - two clicks while it runs call `startAction` once
  - paid: "Downgrade to Free" first asks "Downgrade to Free? Paid billing stops and unused time is refunded.";
    only "Yes, downgrade" calls `cancelAction`; "Keep Paid" does not
- [ ] Implement, check, commit `feat: add the plan cards (0.23.208)`

## Task 6: page and menu

Files: `src/app/subscription/page.tsx`, `src/components/AppNav.tsx`, `tests/components/appNav.test.tsx`,
`tests/app/subscription.test.tsx`.

The page reads billing, summarizes it and renders inside `FormPage`: title "Subscription & Plans"; subtitle
"Simple, predictable pricing. Your price never goes up as you grow. No order or revenue limits."; the cards;
then "All plans are billed in USD via the Shopify App Store. Upgrade or downgrade anytime." The layout already
prints the version. The menu gains `Subscription` → `/subscription` after Settings.

- [ ] Tests: menu links are Discounts, Settings, Subscription; the page shows title, subtitle, both cards and the
  billing note, with the buttons matching the fake Shopify answer
- [ ] Implement, check, commit `feat: add the Subscription & Plans page (0.23.209)`
- [ ] Compare with the design image at desktop and 375px width (temporary local route, not committed)

## Test on the development store (owner, after merge and deploy to dev)

**Only a development store gets a test charge. On any other store the charge is real money.**

1. On the Plus development store open Smooth Discount, then Subscription.
2. Start the trial, approve, and check the app returns to this page showing Paid.
3. Switch to monthly, then back. Downgrade. Open the trial again and decline: the page stays on Free.
4. If Shopify refuses the first charge, the app is likely set to Shopify App Pricing in the Partner Dashboard.
