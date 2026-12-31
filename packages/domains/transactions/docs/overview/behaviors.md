---
verified_against:
    v2: 'f753d2da7bb0deca08e2cec218780aa7bf5f0ddc'
---

# Transactions overview: implementation behaviors

Behaviors to keep in mind when changing this component, with the surrounding code and flows in [architecture](architecture.md); they reflect current choices and can change with future requirements. Items marked **public contract** would affect the external public API in a non-backwards-compatible way and must stay intact.

## Record selection gives the host control

**Public contract:** `onRecordSelection` receives `{ id, showDetails }`. Supplying it replaces automatic modal opening; ignoring `showDetails` must not open the modal as a side effect. Without the callback, selecting a row opens built-in details for that transaction ID.

The call site is [TransactionsOverview.onRowClick](../../vue/src/TransactionsOverview/components/TransactionsOverview/TransactionsOverview.vue). It records a viewed-details event when the transaction has a category before handing control to the host.

## Dates use balance-account time zones

[TransactionsFilters](../../vue/src/TransactionsOverview/components/TransactionFilters/TransactionsFilters.vue) uses shared `useDateRangeFilterState` to derive query bounds in the selected account's time zone and cap `createdUntil` at the current time. The default is the last 180 days. The date picker allows dates back two years, controlled by [TRANSACTION_DATE_RANGE_MAX_YEARS](../../domain/src/TransactionsOverview/dateRange.ts).

Quick ranges include the last 7, 30, and 180 days, this and last week, this and last month, and year to date. [TransactionsTable](../../vue/src/TransactionsOverview/components/TransactionsTable/TransactionsTable.vue) formats dates in the active account's time zone, falling back to the i18n time zone.

## List filters do not redefine insights

Initial statuses are `['Booked']`; categories and currencies start empty. Status is not a user-facing filter. Type choices cover ATM, Capital, Chargeback, Correction, Payment, Refund, Transfer, and Other.

The first balance account is auto-selected; account selection is hidden for a single account. Currency selection is hidden for a single currency. Changing accounts clears the list currency filter and the insights currency selection.

Insights requests use only account and date bounds. The insights currency selector is independent of the list currency filter and automatically selects its first available currency. Do not forward list category or PSP-reference filters into totals accidentally.

[TransactionPspReferenceFilter](../../vue/src/TransactionsOverview/components/TransactionFilters/TransactionPspReferenceFilter.vue) normalizes to uppercase alphanumeric input and requires exactly 16 characters before applying. Other filters still constrain the result.

## Currency presentation follows the account and available data

[useCurrenciesLookup](../../vue/src/TransactionsOverview/composables/useCurrenciesLookup.ts) merges balances and transaction totals, fills missing amounts with zero, sorts currencies, and puts the account's default currency first.

The table shows a currency column for multiple currencies; for a single currency the amount labels include the currency. At narrow container widths it switches to combined payment-method/date and gross-amount columns. Compact filters depend on container width, not the browser viewport.

## Export selection is independent of the table

[TransactionsExport](../../vue/src/TransactionsOverview/components/TransactionsExport/TransactionsExport.vue) is available only in the transactions view and is hidden without `downloadTransactions`. The overview disables export when there are no records and no previous page.

Exportable fields are `id`, `balanceAccountId`, `createdAt`, `status`, `paymentMethod`, `category`, `paymentPspReference`, `currency`, `netAmount`, and `amountBeforeDeductions`. The default selection is `createdAt`, `paymentMethod`, `category`, `currency`, `netAmount`, and `amountBeforeDeductions`. Closing resets selection to those defaults; choosing no fields disables download. Reopening clears the previous download error toast.

Table customization does not define CSV columns. The table's `amount` field alias maps to `netAmount` through the [field definitions](../../domain/src/TransactionsOverview/fields.ts).

## Failures stay local to the affected data

Account retrieval failures use the overview container's shell. List errors use [getTransactionsErrorConfig](../../domain/src/shared/errors.ts); an empty list has its own empty state rather than an error.

Balances and totals failures show a warning with refresh. Retrying keeps previous figures visible rather than replacing them with zero. [useTransactionsTotals](../../vue/src/TransactionsOverview/composables/useTransactionsTotals.ts) aborts obsolete work and avoids fetching again for an unchanged key; explicit refresh remains available.

## Shared behaviors

The [analytics constants](../../domain/src/TransactionsOverview/analyticsConstants.ts) use category `Transaction component` and subcategories `Transactions list`, `Transactions insights`, and `Transaction details`. PSP-reference filter updates record the value as `null`, and reset events omit it; do not send the user's reference. `Completed export` fires when export starts, not after download success, with `exportedFields` classified as `All`, `Default`, or `Custom`.

The element's shared Core event subcategory is `Overview`, separate from those domain analytics values. Translation and appearance infrastructure follow the [shared Core guide](../../../../../docs/architecture/core.md).
