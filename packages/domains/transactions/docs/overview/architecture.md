---
verified_against:
    v2: 'f753d2da7bb0deca08e2cec218780aa7bf5f0ddc'
---

# Transactions overview: architecture

The flows below rely on the rules in [behaviors](behaviors.md); props and setup are in [integration](integration.md).

## Code navigation

The tree is relative to `vue/src/TransactionsOverview/`.

```text
TransactionsOverview/
├── TransactionsOverviewElement.ts   # Public element and Bento toast setup
├── types.ts                         # External and component props, filter shape
├── constants.ts                     # Categories and export columns
├── components/                      # Container, overview, filters, table, balances, totals, insights, export, details modal
└── composables/                     # Overview state, list, totals, currencies, view switching, and colocated unit tests
```

List prop types, table fields, date-range limits, and analytics live in [domain/src/TransactionsOverview](../../domain/src/TransactionsOverview/); shared error configuration lives in [domain/src/shared](../../domain/src/shared/). Real-API checks live in [domain/tests/contract](../../domain/tests/contract/).

## Where to start

| Looking for                                   | Start here                                                                                                                                                                                                                                                               |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public exports and constructor types          | [Publish barrel](../../publish/src/index.ts), [Vue types](../../vue/src/TransactionsOverview/types.ts), [domain props](../../domain/src/TransactionsOverview/types.ts)                                                                                                   |
| Mounting and provider entry point             | [TransactionsOverviewElement.ts](../../vue/src/TransactionsOverview/TransactionsOverviewElement.ts)                                                                                                                                                                      |
| Balance-account loading and failures          | [TransactionsOverviewContainer.vue](../../vue/src/TransactionsOverview/components/TransactionsOverviewContainer/TransactionsOverviewContainer.vue)                                                                                                                       |
| Shared state, views, and request coordination | [useTransactionsOverviewState.ts](../../vue/src/TransactionsOverview/composables/useTransactionsOverviewState.ts), [useTransactionsViewSwitcher.ts](../../vue/src/TransactionsOverview/composables/useTransactionsViewSwitcher.ts)                                       |
| Filters, date bounds, and resets              | [TransactionsFilters.vue](../../vue/src/TransactionsOverview/components/TransactionFilters/TransactionsFilters.vue), [TransactionPspReferenceFilter.vue](../../vue/src/TransactionsOverview/components/TransactionFilters/TransactionPspReferenceFilter.vue)             |
| List requests, pagination, and custom columns | [useTransactionsList.ts](../../vue/src/TransactionsOverview/composables/useTransactionsList.ts), [TransactionsTable.vue](../../vue/src/TransactionsOverview/components/TransactionsTable/TransactionsTable.vue)                                                          |
| Totals, insights, and currencies              | [useTransactionsTotals.ts](../../vue/src/TransactionsOverview/composables/useTransactionsTotals.ts), [useCurrenciesLookup.ts](../../vue/src/TransactionsOverview/composables/useCurrenciesLookup.ts)                                                                     |
| Export                                        | [TransactionsExport.vue](../../vue/src/TransactionsOverview/components/TransactionsExport/TransactionsExport.vue), [constants.ts](../../vue/src/TransactionsOverview/constants.ts)                                                                                       |
| Row clicks and the details modal              | [TransactionsOverview.vue](../../vue/src/TransactionsOverview/components/TransactionsOverview/TransactionsOverview.vue), [TransactionDetailsModal.vue](../../vue/src/TransactionsOverview/components/TransactionsOverview/TransactionDetailsModal.vue)                   |
| User-facing text                              | [Source translations](../../vue/translations/)                                                                                                                                                                                                                           |
| Example states and mock requests              | [Mocked stories](../../vue/stories/TransactionsOverview/mocked.stories.ts), [handlers](../../mocks/mock-server/transactions.ts), [endpoint paths](../../mocks/endpoints.ts), [mock data](../../mocks/mock-data/transactions.ts)                                          |
| Verification                                  | [List unit tests](../../vue/src/TransactionsOverview/composables/useTransactionsList.test.ts), [totals unit tests](../../vue/src/TransactionsOverview/composables/useTransactionsTotals.test.ts), [integration tests](../../vue/tests/integration/TransactionsOverview/) |

## Where to make a change

Use the shared [Stories and tests](../../../../../docs/coding-standards/testing.md) guide for scenario design and test conventions; the table below lists Transactions-specific locations and coverage.

| Change                          | Start here                                                                                                                                                                                                                      | Cover                                                                                                                                                                                                               |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Filters or date bounds          | [TransactionsFilters](../../vue/src/TransactionsOverview/components/TransactionFilters/TransactionsFilters.vue), [useTransactionsOverviewState](../../vue/src/TransactionsOverview/composables/useTransactionsOverviewState.ts) | Account changes, time zones, compact filters, single account and single currency                                                                                                                                    |
| List requests or custom columns | [useTransactionsList](../../vue/src/TransactionsOverview/composables/useTransactionsList.ts), [TransactionsTable](../../vue/src/TransactionsOverview/components/TransactionsTable/TransactionsTable.vue)                        | Unit tests, empty and failed lists, and the data-customization integration scenario                                                                                                                                 |
| Totals, balances, or currencies | [useTransactionsTotals](../../vue/src/TransactionsOverview/composables/useTransactionsTotals.ts), [useCurrenciesLookup](../../vue/src/TransactionsOverview/composables/useCurrenciesLookup.ts)                                  | Unit tests and the balances and totals error scenarios                                                                                                                                                              |
| Export                          | [TransactionsExport](../../vue/src/TransactionsOverview/components/TransactionsExport/TransactionsExport.vue)                                                                                                                   | Missing endpoint, column selection, failed download, and reopen                                                                                                                                                     |
| Custom data                     | [Customization fixtures](../../fixtures/data/TransactionsOverview.ts), [stories](../../vue/stories/TransactionsOverview/)                                                                                                       | Table fields and `onDataRetrieve`; details customization has its own guide                                                                                                                                          |
| Translations                    | [Source translations](../../vue/translations/)                                                                                                                                                                                  | Follow the shared [translation workflow](../../../../../docs/coding-standards/translations.md#where-does-the-copy-live)                                                                                             |
| Public API                      | [Publish barrel](../../publish/src/index.ts), [Vue publish barrel](../../vue/publish/src/index.ts)                                                                                                                              | Update prop types and barrels together; follow the [public API standards](../../../../../docs/coding-standards/components-and-composables.md#public-api) and [publish boundary rules](../../../../../BOUNDARIES.md) |

## Internal wiring

- `TransactionsOverviewContainer` loads accounts through shared `useBalanceAccounts` and passes `balanceAccounts` and `isLoadingBalanceAccount` to the overview. These are internal props, not constructor options.
- The overview also accepts an internal `hideInsights` prop that forces the transactions view.
- `useTransactionsOverviewState` provides one shared state to filters, balances, list, insights, and export. Keep a single provider around those children.

## Fetch transactions and insights

```mermaid
flowchart TD
    Element["TransactionsOverviewElement"] --> Container["TransactionsOverviewContainer"]
    Container -->|"balance accounts fail"| Shell["Shared error shell"]
    Container --> Overview["TransactionsOverview: useTransactionsOverviewState"]
    Overview --> Filters["TransactionsFilters"]
    Filters -->|"account, time-zone date bounds, filters"| State["Shared overview state"]
    State --> Balances["useAccountBalances: getBalances"]
    State -->|"transactions view"| List["useTransactionsList: getTransactions"]
    State -->|"transactions view"| Totals["useTransactionsTotals: getTransactionTotals"]
    State -->|"insights view: account and dates only"| Insights["useTransactionsTotals: getTransactionTotals"]
```

- List and totals requests wait for a selected balance account and run only for the active view.
- Shared `useCursorPaginatedRecords` manages cursors, page limits, and refresh; the list sorts newest first.
- `useCurrenciesLookup` merges balances and totals into the currencies offered by filters and insights.

## Open a transaction

```mermaid
flowchart TD
    Click["Row click: transaction id"] --> Callback{"onRecordSelection provided?"}
    Callback -->|"no"| BuiltIn["Built-in modal"]
    Callback -->|"yes"| HostChoice["Host decides"]
    HostChoice -->|"route with id"| OwnPage["Host mounts TransactionDetails"]
    HostChoice -->|"call showDetails()"| BuiltIn
    BuiltIn --> Container["TransactionDetailsContainer"]
```

- The modal lazy-loads the details container in the existing provider context, with the selected ID, details customization, and support callback. Loading details and refunds are covered in the [details architecture](../details/architecture.md).
- Closing the modal clears the selected ID.

## Export filtered transactions

```mermaid
flowchart TD
    Button["Export button"] --> Popover["Column selection popover"]
    Popover -->|"download"| Download["downloadTransactions: current filters and columns"]
    Download --> Save["downloadBlob saves the CSV"]
    Download -->|"failure"| Toast["Error toast"]
    Popover -->|"close"| Reset["Columns reset to defaults"]
```

- Export uses the current filters, not the table's field customization.
- Reopening the popover dismisses the previous error toast; see [export behaviors](behaviors.md#export-selection-is-independent-of-the-table).
