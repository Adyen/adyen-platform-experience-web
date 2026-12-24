---
verified_against:
    v2: 'eca1d12a43082c2e7ff6f5ffdf15e2474afa7090'
---

# Implementation behaviors

Implementation behaviors to keep in mind when changing this domain, grouped by component; they reflect current choices and can change with future requirements. Items marked **public contract** would affect the external public API in a non-backwards-compatible way and must stay intact. See [architecture](architecture.md) for the surrounding components and their code locations.

## Disputes overview

### Dates use balance-account time zones

The default range is the last 90 days. Filters and table dates (opened and respond-by) use the selected balance account's time zone. Detail dates use the balance account's time zone returned in the dispute's payment data. Keep each view's date handling consistent to avoid off-by-one-day errors.

- With multiple accounts, the selector includes **All accounts**; in that mode, filtering and table formatting fall back to the first available account's time zone, not each row's account.
- With one account, the selector is omitted and that account is selected automatically.
- The earliest selectable date is May 22, 2025.

### Tabs change the query and UI together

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

### Responsive layout follows container size

The layout follows the width of the component's own container, not the viewport. When the container is narrower than the `xs` breakpoint (`containerQueries.down.xs`):

- The toolbar and filters switch to their compact variant; filter selections keep driving the query.
- The table drops the desktop and custom columns for two fixed columns: a merged `dateAndPaymentMethod` column and an amount column (`disputedAmount`, or `totalPaymentAmount` on fraud alerts).
- The merged column shows and sorts by `dueDate` on chargebacks and `createdAt` on the other tabs; urgent chargeback deadlines are highlighted in it.

### Deadline urgency is status-sensitive

Only `UNDEFENDED` and `UNRESPONDED` disputes need action. [actionNeeded.ts](../domain/src/actionNeeded.ts) assigns:

| Level    | When                                            |
| -------- | ----------------------------------------------- |
| Soon     | deadline more than 10 days away, or no due date |
| Urgently | within 10 days of the deadline                  |
| Now      | within 24 hours of the deadline, or overdue     |

- Expired-deadline tooltips show the date rather than a negative countdown.

## Dispute management

### Actions require both business eligibility and session capability

- Defend requires `DEFENDABLE` and a callable `getApplicableDefenseDocuments` endpoint; submission separately checks `defendDispute`.
- Accept requires `ACCEPTABLE` or `DEFENDABLE` and a callable `acceptDispute` endpoint.
- Contact support requires a host `onContactSupport` callback and the applicable defensibility/type (`ACCEPTABLE`, `DEFENDABLE_EXTERNALLY`, or NOF).
- Alerts distinguish auto-defense, non-actionable cases, external support, and expired/lost undefended cases.

### Flow state and files stay tied to the current dispute and reason

- Changing `id` clears state and returns to `Details`.
- Changing the defense reason rebuilds the payload and invalidates previously applicable documents.
- Going back from upload clears files but keeps the reason.
- Upload success and failure both clear files; evidence is not retained across these transitions.

### Defense content has an offline fallback

- Core requests `disputes/defenseReasonConfig` and `disputes/defenseDocumentConfig` from the CDN; [local JSON](../domain/src/config/) is used initially and whenever the remote configuration is unavailable.
- Reason, status, and type label helpers fall back to raw API values for unknown translations.

### File limits are per file and MIME type

| Format          | Maximum size             |
| --------------- | ------------------------ |
| PDF             | 2 MB (2,097,152 bytes)   |
| JPEG, JPG, TIFF | 10 MB (10,485,760 bytes) |

### Success callbacks and modal refresh are separate

- Accept/defend callbacks fire once per successful flow instance, not for errors or final dispute resolution; the once-only success semantics is **public contract**.
- The modal refreshes the list only when closed after a successful action: it returns to `CHARGEBACKS` if that tab is visible, otherwise it refreshes the current tab.

### Detail customization respects reserved fields

- Custom button values become action-bar buttons, not detail rows.
- Reserved detail fields cannot be replaced by custom values (**public contract**).
- Copy buttons for dispute, payment, and merchant references keep distinct accessible names.

## Shared behaviors

- Shared appearance settings can hide titles; management also hides its detail title inside the modal.
- Landed-page events use category `Dispute component`, with subcategories `Disputes overview` and `Dispute details`; the category names are **public contract** for analytics consumers. Detail analytics waits for dispute data.
