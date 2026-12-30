---
verified_against:
    v2: '859d89adf76432db28c49b888f6c910e8e3b15f4'
---

# Payment links overview: architecture

The flows below rely on the rules in [behaviors](behaviors.md); props and setup are in [integration](integration.md).

## Code navigation

The tree is relative to `vue/src/PaymentLinksOverview/`.

```text
PaymentLinksOverview/
├── PaymentLinksOverviewElement.ts   # Public element
├── components/
│   ├── PaymentLinksOverviewContainer.vue   # Loads stores and filter options
│   ├── PaymentLinksOverview.vue            # Tabs, filters, list state, modals
│   ├── PaymentLinksFilters.vue             # Filter bar (regular and compact)
│   ├── PaymentLinksTable.vue               # Columns, row rendering, empty/error states
│   ├── PaymentLinkDetailsModal.vue         # Lazy-loads PaymentLinkDetails
│   └── PaymentLinkOverviewModal.vue        # Lazy-loads Creation or Settings
├── composables/
│   ├── usePaymentLinksList.ts              # Cursor-paginated list fetching
│   ├── useStores.ts                        # Stores + storeIds-filtered subset
│   ├── usePaymentLinkFilterOptions.ts      # Allowed link types and statuses
│   └── usePaymentLinkLabels.ts
└── utils/                                  # Error metadata and error-content mapping
```

Domain-level constants live in [domain/src/PaymentLinksOverview](../../domain/src/PaymentLinksOverview/).

## Where to start

| Looking for                                    | Start here                                                                                                                                                                                                                 |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public exports and props types                 | [Publish barrel](../../publish/src/index.ts), [Vue types](../../vue/src/PaymentLinksOverview/types.ts), [domain types](../../domain/src/PaymentLinksOverview/types.ts)                                                     |
| Mounting and provider entry point              | [PaymentLinksOverviewElement.ts](../../vue/src/PaymentLinksOverview/PaymentLinksOverviewElement.ts), [container](../../vue/src/PaymentLinksOverview/components/PaymentLinksOverviewContainer.vue)                          |
| Tabs, filter state, modals, refresh            | [PaymentLinksOverview.vue](../../vue/src/PaymentLinksOverview/components/PaymentLinksOverview.vue)                                                                                                                         |
| Filters and date range                         | [PaymentLinksFilters.vue](../../vue/src/PaymentLinksOverview/components/PaymentLinksFilters.vue), [constants](../../domain/src/PaymentLinksOverview/constants.ts)                                                          |
| List request, store scoping, cursor pagination | [usePaymentLinksList.ts](../../vue/src/PaymentLinksOverview/composables/usePaymentLinksList.ts)                                                                                                                            |
| Columns, tags, mobile layout, redaction        | [PaymentLinksTable.vue](../../vue/src/PaymentLinksOverview/components/PaymentLinksTable.vue), [fields.ts](../../domain/src/PaymentLinksOverview/fields.ts)                                                                 |
| Expiration urgency                             | [actionLevel.ts](../../domain/src/actionLevel.ts)                                                                                                                                                                          |
| Error content                                  | [getPaymentLinksErrorMessage.ts](../../vue/src/PaymentLinksOverview/utils/getPaymentLinksErrorMessage.ts), [error.ts](../../vue/src/PaymentLinksOverview/utils/error.ts)                                                   |
| Mock requests and scenario data                | [Handlers](../../mocks/mock-server/payByLink.ts), [endpoint paths](../../mocks/endpoints.ts), [mock data](../../mocks/mock-data/payByLink.ts)                                                                              |
| Stories and tests                              | [Stories](../../vue/stories/PaymentLinksOverview/), [integration tests](../../vue/tests/integration/PaymentLinksOverview/), [composable tests](../../vue/src/PaymentLinksOverview/composables/usePaymentLinksList.test.ts) |

## Where to make a change

Follow the shared [Stories and tests guide](../../../../../docs/coding-standards/testing.md) when adding coverage.

| Change                         | Start here                                                                                                                                                                                                                                                                                 | Cover                                                                                                                                       |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Filters, tabs, or sorting      | [PaymentLinksFilters](../../vue/src/PaymentLinksOverview/components/PaymentLinksFilters.vue), [usePaymentLinksList](../../vue/src/PaymentLinksOverview/composables/usePaymentLinksList.ts), [PaymentLinksOverview](../../vue/src/PaymentLinksOverview/components/PaymentLinksOverview.vue) | Both tabs, compact filters, store scoping, fetch key and query params                                                                       |
| Columns or row rendering       | [PaymentLinksTable](../../vue/src/PaymentLinksOverview/components/PaymentLinksTable.vue), [fields.ts](../../domain/src/PaymentLinksOverview/fields.ts)                                                                                                                                     | Desktop and mobile layouts, multiple-store column, redacted email, status tags                                                              |
| Modals and post-action refresh | [PaymentLinksOverview](../../vue/src/PaymentLinksOverview/components/PaymentLinksOverview.vue), [PaymentLinkOverviewModal](../../vue/src/PaymentLinksOverview/components/PaymentLinkOverviewModal.vue)                                                                                     | Refresh after creation and after expiration, modal title changes                                                                            |
| Errors and empty states        | [getPaymentLinksErrorMessage](../../vue/src/PaymentLinksOverview/utils/getPaymentLinksErrorMessage.ts)                                                                                                                                                                                     | `ACCOUNT_MISCONFIGURATION`, `WRONG_STORE_IDS`, `29_001`, `00_500`, unknown codes                                                            |
| Public API                     | [Publish barrel](../../publish/src/index.ts), [Vue publish barrel](../../vue/publish/src/index.ts)                                                                                                                                                                                         | Update prop types and barrels together; [publish boundary rules](../../../../../BOUNDARIES.md), including `pnpm run check-publish-contract` |
| Translations                   | [Source catalogs](../../vue/translations/), [where copy lives](../../../../../docs/coding-standards/translations.md#where-does-the-copy-live)                                                                                                                                              | Update source copy and English instructions; run the translation checks                                                                     |

## Internal creation-modal options

The internal `PaymentLinksOverviewComponentProps` in [Vue types](../../vue/src/PaymentLinksOverview/types.ts) adds `paymentLinkCreation` (`{ onCreate?, fieldsConfig? }`) and forwards it to the creation modal. It is not part of the public `PaymentLinksOverviewProps`. Stories and integration tests use it; check the [v2 migration notes](../../../../tools/cli/skills/adyen-platform-experience-migrate-v2/references/payment-links-overview.md) before changing it.

## Load the list

```mermaid
flowchart TD
    Element["PaymentLinksOverviewElement"] --> Container["PaymentLinksOverviewContainer"]
    Container --> Stores["useStores: getPayByLinkStores"]
    Container --> Options["usePaymentLinkFilterOptions: payByLinkFilters"]
    Container --> Overview["PaymentLinksOverview"]
    Overview --> Tabs["Status group tabs (debounced)"]
    Overview --> Filters["PaymentLinksFilters"]
    Overview --> List["usePaymentLinksList"]
    Filters -->|"value change"| List
    Tabs -->|"statusGroup"| List
    List --> Endpoint["getPaymentLinks"]
    List --> Table["PaymentLinksTable"]
```

- Fetching waits for at least one available store, an available `getPaymentLinks` endpoint, and the tab debounce to settle.
- `useCursorPaginatedRecords` owns cursors, page limits, and refresh. The fetch key is the sorted filter state plus a refresh timestamp, so reordering a selection does not refetch.

## Open details, creation, and settings

```mermaid
flowchart TD
    Click["Row click: paymentLinkId"] --> Callback{"onRecordSelection provided?"}
    Callback -->|"no"| Modal["Details modal"]
    Callback -->|"yes"| Host["Host decides"]
    Host -->|"own page with id"| Own["Own page mounts PaymentLinkDetails"]
    Host -->|"showDetails()"| Modal
    Create["Create button"] --> CreationModal["Creation modal"]
    Cog["Settings button"] --> SettingsModal["Settings modal"]
```
