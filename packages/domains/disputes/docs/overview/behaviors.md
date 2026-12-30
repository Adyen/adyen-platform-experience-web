---
verified_against:
    v2: '859d89adf76432db28c49b888f6c910e8e3b15f4'
---

# Disputes overview: implementation behaviors

Behaviors to keep in mind when changing this component, with the surrounding code and flows in [architecture](architecture.md); they reflect current choices and can change with future requirements. Items marked **public contract** would affect the external public API in a non-backwards-compatible way and must stay intact.

## Dates use balance-account time zones

The default range is the last 90 days. Filters and table dates (opened and respond-by) use the selected balance account's time zone. Keep each view's date handling consistent to avoid off-by-one-day errors.

- With multiple accounts, the selector includes **All accounts**; in that mode, filtering and table formatting fall back to the first available account's time zone, not each row's account.
- With one account, the selector is omitted and that account is selected automatically.
- The configured earliest date is May 22, 2025. Current browser-local normalization can derive May 21 in browsers west of UTC, affecting the picker minimum and query lower bound; the intended May 22 lower bound is not guaranteed there.

## Tabs change the query and UI together

Each tab is a status group: the active tab's id is always sent as the query's `statusGroup` filter, and the tab decides which columns are visible, which sorts the API supports, and whether the reason-category filter is sent.

| Tab                  | Distinct desktop columns                    | Supported API sort fields | Reason-category filter            |
| -------------------- | ------------------------------------------- | ------------------------- | --------------------------------- |
| `CHARGEBACKS`        | Respond by, dispute reason, disputed amount | `dueDate`, `createdAt`    | Shown                             |
| `FRAUD_ALERTS`       | Fraud reason, total payment amount          | `createdAt`               | Hidden and omitted from the query |
| `ONGOING_AND_CLOSED` | Status, dispute reason, disputed amount     | `createdAt`               | Shown                             |

- Opened date and payment method are common columns; the separate currency column appears when the current records contain multiple currencies.
- Switching tabs resets sorting because supported sort fields differ per status group.
- The balance-account selector drives the query the same way: choosing an account adds `balanceAccountId` to the query, while **All accounts** selects a sentinel value that drops the key entirely, so the endpoint returns disputes across every balance account the session can access.
- Hiding tabs always leaves an active visible tab; hiding every tab is ignored and all tabs are restored.

## Responsive layout follows container size

The layout follows the width of the component's own container, not the viewport. When the container is narrower than the `xs` breakpoint (`containerQueries.down.xs`):

- The toolbar and filters switch to their compact variant; filter selections keep driving the query.
- The table drops the desktop and custom columns for two fixed columns: a merged `dateAndPaymentMethod` column and an amount column (`disputedAmount`, or `totalPaymentAmount` on fraud alerts).
- The merged column shows and sorts by `dueDate` on chargebacks and `createdAt` on the other tabs; urgent chargeback deadlines are highlighted in it.

## Deadline urgency is status-sensitive

Only `UNDEFENDED` and `UNRESPONDED` disputes need action. [actionNeeded.ts](../../domain/src/actionNeeded.ts) assigns:

| Level    | When                                            |
| -------- | ----------------------------------------------- |
| Soon     | deadline more than 10 days away, or no due date |
| Urgently | within 10 days of the deadline                  |
| Now      | within 24 hours of the deadline, or overdue     |

- These thresholds use browser-local calendar arithmetic: the deadline's local date minus 10 days, and its local hour minus 24 hours. Across daylight-saving transitions, these are not necessarily exact elapsed durations.
- Expired-deadline tooltips show the date rather than a negative countdown.

## The list refreshes after a successful action

The built-in modal refreshes the list only when closed after a successful accept or defend action. It returns to `CHARGEBACKS` if that tab is visible; otherwise it refreshes the current tab. A host that mounts management separately owns its list refresh and navigation.

## Shared behaviors

- Shared appearance settings can hide the title.
- Landed-page events use category `Dispute component` and subcategory `Disputes overview`; the names are **public contract** for analytics consumers.
