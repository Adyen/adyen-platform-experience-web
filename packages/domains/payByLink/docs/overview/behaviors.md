---
verified_against:
    v2: '859d89adf76432db28c49b888f6c910e8e3b15f4'
---

# Payment links overview: implementation behaviors

Behaviors to keep in mind when changing this component, with the surrounding code and flows in [architecture](architecture.md); they reflect current choices and can change with future requirements. Items marked **public contract** would affect the external public API in a non-backwards-compatible way and must stay intact.

## Tabs change the query

The tabs are the **status groups** of the list. They sit above the filters and always drive the `statusGroup` query parameter.

| Tab      | Id         | Default | Shows                                                             |
| -------- | ---------- | ------- | ----------------------------------------------------------------- |
| Active   | `active`   | Yes     | Links that are still live (typically `active`, `paymentPending`). |
| Inactive | `inactive` | No      | Links that are finished (typically `completed`, `expired`).       |

> **Note:** Which statuses belong to which tab is decided by the backend through the `payByLinkFilters` endpoint; the statuses above are what the mock server returns ([PAY_BY_LINK_FILTERS](../../mocks/mock-data/payByLink.ts)).

- The tab ids and labels are defined in [constants.ts](../../domain/src/PaymentLinksOverview/constants.ts) (`PAYMENT_LINK_STATUS_GROUPS`).
- The component always opens on **Active**. There is no prop to change the initial tab or to hide a tab.
- Switching tabs updates the highlighted tab immediately but waits 500 ms before fetching, so rapid clicks produce one request. The table shows its loading state during that wait.
- Switching tabs **clears the selected statuses**, because the allowed statuses differ per group. Every other filter (stores, date range, link types, merchant reference, payment link ID) keeps its value.
- Any change to the query (tab or filter) returns the list to the first page.

## Filters

The filter bar renders the filters in this order. A filter that cannot be shown is left out.

| Filter             | Control                 | Default                         | Shown when                                                     | Query parameter                |
| ------------------ | ----------------------- | ------------------------------- | -------------------------------------------------------------- | ------------------------------ |
| Stores             | Multi-select checkboxes | Nothing selected (all stores)   | More than one store is available, or the stores request failed | `storeIds`                     |
| Creation date      | Date range picker       | Last 30 days                    | Always                                                         | `createdSince`, `createdUntil` |
| Type               | Multi-select checkboxes | Nothing selected (all types)    | The filters endpoint returned link types, or it failed         | `linkTypes`                    |
| Status             | Multi-select checkboxes | Nothing selected (all statuses) | The active tab has statuses, or the filters endpoint failed    | `statuses`                     |
| Merchant reference | Text input              | Empty                           | Always                                                         | `merchantReference`            |
| Payment link ID    | Text input              | Empty                           | Always                                                         | `paymentLinkId`                |

- An empty multi-select never sends its parameter, so "nothing selected" means "no restriction". Selections are sorted before use, so the order in which options are ticked does not change the request.
- A failure loading stores or filter options does not block the list. It shows a dismissible critical alert and disables the affected filter.
- In the compact layout (container narrower than `xs`) the filters collapse into an **All filters** button that opens them in a modal; selections keep driving the query.

### Stores filter

- It is a **multi-select** (checkbox group). Each option shows the store code, with the store description underneath when there is one.
- **Nothing is selected initially, which shows the links of all stores first.** The user narrows the list by ticking one or more stores; clearing the selection returns to all stores.
- The filter lists only the stores allowed by the `storeIds` prop. With the prop set, "nothing selected" means all **scoped** stores, not every store of the account (see [store scoping](#store-scoping-controls-what-is-queried)).
- With a single available store the filter is hidden and the store column in the table is hidden too.
- If the store list changes and a selected store disappears, it is dropped from the selection so the list never queries a store that is no longer available. With one store or fewer the selection is cleared.

### Creation date filter

The filter filters by the date the link was **created**.

| Setting       | Value                                                                                                                                                                      |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Default       | **Last 30 days**: 29 days before today, from 00:00, through today up to the current time (30 calendar days including today).                                               |
| Earliest date | **90 days before today, from 00:00** ([`EARLIEST_PAYMENT_LINK_DATE_DAYS`](../../domain/src/PaymentLinksOverview/constants.ts)). Earlier days are disabled in the calendar. |
| Latest date   | **Today.** Future days are disabled.                                                                                                                                       |
| Calendar      | One month visible; any start and end day between the earliest and latest date can be picked as a custom range.                                                             |

Quick-select options, in the order shown:

| Option       | Range                                                    |
| ------------ | -------------------------------------------------------- |
| Last 7 days  | 6 days before today through today.                       |
| Last 30 days | 29 days before today through today. This is the default. |
| This week    | Monday of the current week through today.                |
| Last week    | The previous Monday through the previous Sunday.         |
| This month   | The 1st of the current month through today.              |
| Last month   | The 1st through the last day of the previous month.      |
| Custom       | Any range picked in the calendar.                        |

- The range is sent as `createdSince` and `createdUntil` (ISO 8601 timestamps). `createdSince` is never earlier than the earliest date and `createdUntil` is never later than the current time, even if a quick-select range or a hand-edited value would go beyond them.
- No time zone is passed to the range, so day boundaries (00:00 and 23:59:59) follow the **browser's local time zone** and are sent as UTC instants.
- An empty or invalid range falls back to the default (last 30 days).
- When a range that ends today is active and the list is refreshed after creating or expiring a link, `createdUntil` moves to the current time so new links are included (see [modal refresh rules](#modal-refresh-rules)).
- The calendar's latest date is calculated when the component mounts. A page that stays open past midnight keeps the old latest date until the component is mounted again.
- To change the earliest date or the default, edit [`EARLIEST_PAYMENT_LINK_DATE_DAYS`](../../domain/src/PaymentLinksOverview/constants.ts) and `defaultValue` in [PaymentLinksFilters.vue](../../vue/src/PaymentLinksOverview/components/PaymentLinksFilters.vue), and check that the backend still serves links that old.

### Type and Status filters

| Filter | Options                                                                                                                   | Source                                                        |
| ------ | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Type   | **Open** (`open`), **Single use** (`singleUse`)                                                                           | `linkTypes` from the `payByLinkFilters` endpoint.             |
| Status | Per tab: **Active**, **Payment pending**, **Completed**, **Expired** (`active`, `paymentPending`, `completed`, `expired`) | `statuses[statusGroup]` from the `payByLinkFilters` endpoint. |

- Only the options the endpoint returns are shown; labels come from the `payByLink.common.statuses.*` and `payByLink.common.linkType.*` translations, and an unknown value is shown as its raw id.
- The status selection is reset whenever the tab changes.

### Text filters

- **Merchant reference** and **Payment link ID** are free-text inputs; an empty value removes the parameter.
- An unknown or malformed payment link ID makes the backend answer with `29_001` on `paymentLinkId`. The list shows this as an empty result instead of an error (see [errors](#errors-and-empty-states)).

## Store scoping controls what is queried

`getEffectiveStoreIds` in [usePaymentLinksList.ts](../../vue/src/PaymentLinksOverview/composables/usePaymentLinksList.ts) decides the `storeIds` sent to the backend:

- No `storeIds` prop: the stores selected in the filter are sent; with no selection, no `storeIds` key is sent and the backend returns every store the session can access.
- `storeIds` prop set, no store selected in the filter: all scoped stores are sent.
- `storeIds` prop set, stores selected in the filter: only the selected stores that are inside the scope are sent; if none of them are in scope, all scoped stores are sent.

The prop scopes the filter list too, so integrators cannot widen the scope from the UI.

## Responsive layout follows container size

The layout follows the width of the component's container, not the viewport. Below the `xs` breakpoint:

- Filters switch to the compact variant, and the Create button becomes an icon button.
- The table shows two columns: payment link ID (with the expiration date underneath) and amount.

On desktop the table columns are `paymentLinkId`, `merchantReference`, `storeCode`, `currency`, `amount`, `status`, `expirationDate`, `creationDate`, `linkType`, and `shopperEmail`. The store column is visible only when more than one store is available.

## Rows

- Status is shown as a tag: `completed` green, `active` blue, `paymentPending` orange, `expired` grey.
- A redacted shopper email (`***REDACTED***`) is shown as `********`.
- An expiration date within 10 days shows a tooltip with the time left (an "expires today" or "expires in N days" message, built from the `payByLink.overview.actionNeeded.*` translations). The thresholds come from [actionLevel.ts](../../domain/src/actionLevel.ts).
- There is no data customization (custom columns or fields) on this table; columns are fixed by [fields.ts](../../domain/src/PaymentLinksOverview/fields.ts).

## Action buttons depend on endpoints

- The **Settings** button appears only when `savePayByLinkSettings` is available.
- The **Create payment link** button appears only when `createPBLPaymentLink` is available.
- With neither, the header shows no actions.

## Modal refresh rules

- **Creation:** the list refreshes when the modal is **closed** after at least one successful creation, not at the moment of creation. The refresh moves a "today" end date to the current time so the new link falls inside the range.
- **Details:** the list refreshes on close only if the details component reported an update, which today means a successful manual expiration.
- Closing a modal without a change does not refetch.

## Errors and empty states

[getPaymentLinksErrorMessage.ts](../../vue/src/PaymentLinksOverview/utils/getPaymentLinksErrorMessage.ts) maps errors:

| Condition                                                  | Result                                                                                     |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| No stores configured (`ACCOUNT_MISCONFIGURATION`)          | "Something went wrong" with account-configuration text and the contact-support action.     |
| `storeIds` matches no configured store (`WRONG_STORE_IDS`) | "Something went wrong" with store-ID text and the contact-support action.                  |
| `29_001` on `paymentLinkId`                                | Treated as **no results**, not an error: empty list, no pagination.                        |
| `29_001` on any other field                                | "Could not load links" with retry text.                                                    |
| `00_500` or no error code                                  | "Could not load links" with a refresh action.                                              |
| Any other code                                             | Generic message with a refresh action and the contact-support action, plus the request ID. |

## Shared behaviors

- Landed-page events use category `Payment link component` and subcategory `Payment links overview`; the names are **public contract** for analytics consumers.
- The `id` passed to `onRecordSelection` is the `paymentLinkId`; passing it to `PaymentLinkDetails` is **public contract**.
