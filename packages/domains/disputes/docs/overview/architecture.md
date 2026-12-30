---
verified_against:
    v2: '859d89adf76432db28c49b888f6c910e8e3b15f4'
---

# Disputes overview: architecture

The flows below rely on the rules in [behaviors](behaviors.md); props and setup are in [integration](integration.md).

## Code navigation

The tree is relative to `vue/src/DisputesOverview/`.

```text
DisputesOverview/
├── DisputesOverviewElement.ts      # Public element
├── types.ts                        # External and component props
├── constants.ts                    # Default tab and sort configuration
├── components/                     # Container, tabs, filters, table, management modal
└── composables/useDisputesList.ts   # Cursor-paginated list fetching
```

List prop types, fields, page limits, and analytics live in [domain/src/DisputesOverview](../../domain/src/DisputesOverview/); deadline urgency is in [actionNeeded.ts](../../domain/src/actionNeeded.ts).

## Where to start

| Looking for                                        | Start here                                                                                                                                                                                                                                          |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public exports and constructor types               | [Publish barrel](../../publish/src/index.ts), [overview Vue types](../../vue/src/DisputesOverview/types.ts)                                                                                                                                         |
| Mounting and provider entry points                 | [DisputesOverviewElement.ts](../../vue/src/DisputesOverview/DisputesOverviewElement.ts)                                                                                                                                                             |
| Balance-account loading, tabs, filters, row clicks | [Overview container](../../vue/src/DisputesOverview/components/DisputesOverviewContainer.vue), [overview](../../vue/src/DisputesOverview/components/DisputesOverview.vue), [filters](../../vue/src/DisputesOverview/components/DisputesFilters.vue) |
| List requests and cursor pagination                | [useDisputesList.ts](../../vue/src/DisputesOverview/composables/useDisputesList.ts)                                                                                                                                                                 |
| Columns, sorting, responsive list, urgency         | [DisputesTable.vue](../../vue/src/DisputesOverview/components/DisputesTable.vue), [sort constants](../../vue/src/DisputesOverview/constants.ts), [actionNeeded.ts](../../domain/src/actionNeeded.ts)                                                |
| Modal lifecycle and post-action refresh            | [DisputeManagementModal.vue](../../vue/src/DisputesOverview/components/DisputeManagementModal.vue)                                                                                                                                                  |
| Translations                                       | [Source translations](../../vue/translations/), [translation helpers](../../domain/src/translations.ts)                                                                                                                                             |
| Mock requests and scenario data                    | [Handlers](../../mocks/mock-server/disputes.ts), [endpoint paths](../../mocks/endpoints.ts), [mock data](../../mocks/mock-data/disputes.ts)                                                                                                         |
| Tests                                              | [Domain unit tests](../../domain/src/), [overview integration tests](../../vue/tests/integration/DisputesOverview/), [management integration tests](../../vue/tests/integration/DisputeManagement/)                                                 |

## Where to make a change

Use the shared [Stories and tests](../../../../../docs/coding-standards/testing.md) guide for scenario design and test conventions; the table below lists Disputes-specific locations and coverage.

| Change                    | Start here                                                                                                                                                                                                                                                                                                      | Cover                                                                                                                                                                                                               |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| List, filters, or sorting | [DisputesFilters](../../vue/src/DisputesOverview/components/DisputesFilters.vue), [useDisputesList](../../vue/src/DisputesOverview/composables/useDisputesList.ts), [DisputesTable](../../vue/src/DisputesOverview/components/DisputesTable.vue), [sort constants](../../vue/src/DisputesOverview/constants.ts) | Every tab and both container layouts                                                                                                                                                                                |
| Custom data               | [Customization fixtures](../../fixtures/), [stories](../../vue/stories/DisputesOverview/)                                                                                                                                                                                                                       | List fields and `onDataRetrieve`; management customization has its own guide                                                                                                                                        |
| Public API                | [Publish barrel](../../publish/src/index.ts), [Vue publish barrel](../../vue/publish/src/index.ts)                                                                                                                                                                                                              | Update prop types and barrels together; follow the [public API standards](../../../../../docs/coding-standards/components-and-composables.md#public-api) and [publish boundary rules](../../../../../BOUNDARIES.md) |
| Translations              | [Source translations](../../vue/translations/)                                                                                                                                                                                                                                                                  | Follow the shared [translation workflow](../../../../../docs/coding-standards/translations.md#where-does-the-copy-live)                                                                                             |
| Modal lifecycle           | [DisputeManagementModal](../../vue/src/DisputesOverview/components/DisputeManagementModal.vue)                                                                                                                                                                                                                  | Successful action, close without action, hidden chargebacks tab, and host-controlled navigation                                                                                                                     |

## List disputes

```mermaid
flowchart TD
    Element["DisputesOverviewElement"] --> Container["DisputesOverviewContainer"]
    Container -->|"balance accounts fail"| Shell["Shared error shell"]
    Container --> Overview["DisputesOverview"]
    Overview --> Tabs["Status group tabs"]
    Overview --> Filters["DisputesFilters"]
    Overview --> Table["DisputesTable"]
    Filters -->|"filters initialized"| List["useDisputesList"]
    List --> Endpoint["getDisputeList"]
    Table -->|"sort, page, limit, refresh"| List
    Tabs -->|"status group change, sorting reset"| List
```

- Fetching waits for initialized filters and an available `getDisputeList` endpoint.
- `useCursorPaginatedRecords` owns cursors, page limits, and refresh.
- Switching tabs resets sorting because supported sort fields differ per status group.

## Open a dispute

```mermaid
flowchart TD
    Click["Row click: disputePspReference"] --> Callback{"onRecordSelection provided?"}
    Callback -->|"no"| BuiltIn["Built-in modal"]
    Callback -->|"yes"| HostChoice["Host decides"]
    HostChoice -->|"route with id"| OwnPage["Host mounts DisputeManagement"]
    HostChoice -->|"call showDetails()"| BuiltIn
    BuiltIn --> Container["DisputeDetailsContainer"]
```

- The dispute `id` is the selected row's `disputePspReference`, not the payment PSP reference.
- The modal lazy-loads the management container in the existing provider context. Loading details and action flows are covered in the [management architecture](../management/architecture.md).
- Successful actions mark the modal for list refresh when it closes; see [overview behaviors](behaviors.md#the-list-refreshes-after-a-successful-action).
