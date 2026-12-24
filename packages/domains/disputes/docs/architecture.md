---
verified_against:
    v2: 'eca1d12a43082c2e7ff6f5ffdf15e2474afa7090'
---

# Architecture

## Code navigation

The tree below is relative to the domain root.

```text
disputes/
├── domain/src/
│   ├── DisputesOverview/      # List props, fields, page limits, analytics
│   ├── DisputeManagement/     # Detail props, field selection logic, upload limits
│   ├── config/                # Local defense reason/document config fallbacks
│   ├── actionNeeded.ts        # Deadline urgency rules
│   ├── translations.ts        # Reason/status/type and defense-content helpers
│   └── shared/                # Shared types and error mapping
├── vue/
│   ├── src/
│   │   ├── DisputesOverview/
│   │   │   ├── DisputesOverviewElement.ts
│   │   │   ├── components/    # Container, tabs, filters, table, management modal
│   │   │   └── composables/   # Cursor-paginated list fetching
│   │   └── DisputeManagement/
│   │       ├── DisputeManagementElement.ts
│   │       ├── components/    # Details, accept, reason selection, upload, response
│   │       └── composables/   # Detail fetching and provided flow state
│   ├── publish/src/           # Vue public export selection
│   ├── stories/               # Mocked and API-connected stories for both components
│   ├── tests/integration/     # Overview and management scenarios
│   └── translations/          # Domain source catalogs
├── publish/src/               # Domain exports consumed by the SDK
├── fixtures/                  # Customization examples, analytics, test PDF
└── mocks/                     # Endpoint paths, MSW handlers, scenario data
```

> **Note:** Generated API models live in the shared types package, not in this domain. See [boundary rules](../../../../BOUNDARIES.md).

### Where to start

| Looking for                                           | Start here                                                                                                                                                                                                                                                                                                                                        |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public exports and constructor types                  | [Publish barrel](../publish/src/index.ts), [overview Vue types](../vue/src/DisputesOverview/types.ts), [management Vue types](../vue/src/DisputeManagement/types.ts)                                                                                                                                                                              |
| Mounting and provider entry points                    | [DisputesOverviewElement.ts](../vue/src/DisputesOverview/DisputesOverviewElement.ts), [DisputeManagementElement.ts](../vue/src/DisputeManagement/DisputeManagementElement.ts)                                                                                                                                                                     |
| Balance-account loading, tabs, filters, row clicks    | [Overview container](../vue/src/DisputesOverview/components/DisputesOverviewContainer.vue), [overview](../vue/src/DisputesOverview/components/DisputesOverview.vue), [filters](../vue/src/DisputesOverview/components/DisputesFilters.vue)                                                                                                        |
| List requests and cursor pagination                   | [useDisputesList.ts](../vue/src/DisputesOverview/composables/useDisputesList.ts)                                                                                                                                                                                                                                                                  |
| Columns, sorting, responsive list, urgency            | [DisputesTable.vue](../vue/src/DisputesOverview/components/DisputesTable.vue), [sort constants](../vue/src/DisputesOverview/constants.ts), [actionNeeded.ts](../domain/src/actionNeeded.ts)                                                                                                                                                       |
| Modal lifecycle and post-action refresh               | [DisputeManagementModal.vue](../vue/src/DisputesOverview/components/DisputeManagementModal.vue)                                                                                                                                                                                                                                                   |
| Flow state, back navigation, payload, config fallback | [useDisputeFlow.ts](../vue/src/DisputeManagement/composables/useDisputeFlow.ts), [detail container](../vue/src/DisputeManagement/components/DisputeDetailsContainer.vue)                                                                                                                                                                          |
| Detail requests, action availability, alerts          | [useDisputeDetails.ts](../vue/src/DisputeManagement/composables/useDisputeDetails.ts), [DisputeData.vue](../vue/src/DisputeManagement/components/DisputeData.vue), [DisputeDataAlert.vue](../vue/src/DisputeManagement/components/DisputeDataAlert.vue)                                                                                           |
| Detail rows, custom fields, copy, evidence download   | [detailItems.ts](../domain/src/DisputeManagement/detailItems.ts), [DisputeDataProperties.vue](../vue/src/DisputeManagement/components/DisputeDataProperties.vue)                                                                                                                                                                                  |
| Acceptance                                            | [AcceptDisputeFlow.vue](../vue/src/DisputeManagement/components/AcceptDisputeFlow.vue)                                                                                                                                                                                                                                                            |
| Defense reason, upload, submission, response          | [DefendDisputeFlow.vue](../vue/src/DisputeManagement/components/DefendDisputeFlow.vue), [reason selection](../vue/src/DisputeManagement/components/DefendReasonSelection.vue), [document upload](../vue/src/DisputeManagement/components/DefendDocumentUpload.vue), [response](../vue/src/DisputeManagement/components/DefendDisputeResponse.vue) |
| File validation                                       | [DisputeFileInput.vue](../vue/src/DisputeManagement/components/DisputeFileInput.vue), [upload constants](../domain/src/DisputeManagement/constants.ts)                                                                                                                                                                                            |
| Text, defense content, errors                         | [Source translations](../vue/translations/), [translation helpers](../domain/src/translations.ts), [local config](../domain/src/config/), [error mapping](../domain/src/shared/errors.ts)                                                                                                                                                         |
| Mock requests and scenario data                       | [Handlers](../mocks/mock-server/disputes.ts), [endpoint paths](../mocks/endpoints.ts), [mock data](../mocks/mock-data/disputes.ts)                                                                                                                                                                                                                |
| Tests                                                 | [Domain unit tests](../domain/src/), [overview integration tests](../vue/tests/integration/DisputesOverview/), [management integration tests](../vue/tests/integration/DisputeManagement/)                                                                                                                                                        |

### Where to make a change

Use the shared [Stories and tests](../../../../docs/coding-standards/testing.md) guide for scenario design and test conventions; the table below lists Disputes-specific locations and coverage.

| Change                     | Start here                                                                                                                                                                                                                                                                                          | Cover                                                                                                                                                                                                              |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| List, filters, or sorting  | [DisputesFilters](../vue/src/DisputesOverview/components/DisputesFilters.vue), [useDisputesList](../vue/src/DisputesOverview/composables/useDisputesList.ts), [DisputesTable](../vue/src/DisputesOverview/components/DisputesTable.vue), [sort constants](../vue/src/DisputesOverview/constants.ts) | Every tab and both container layouts                                                                                                                                                                               |
| Detail rows or eligibility | [detailItems.ts](../domain/src/DisputeManagement/detailItems.ts), [DisputeData](../vue/src/DisputeManagement/components/DisputeData.vue), [DisputeDataProperties](../vue/src/DisputeManagement/components/DisputeDataProperties.vue)                                                                | Chargeback, RFI, NOF, auto-defended, expired, and externally managed states                                                                                                                                        |
| Acceptance or defense      | [AcceptDisputeFlow](../vue/src/DisputeManagement/components/AcceptDisputeFlow.vue), [DefendDisputeFlow](../vue/src/DisputeManagement/components/DefendDisputeFlow.vue), [useDisputeFlow](../vue/src/DisputeManagement/composables/useDisputeFlow.ts)                                                | Back navigation, reason changes, required/one-or-more/optional files, duplicate submission, success callbacks, failure retry with re-upload, and modal-close refresh                                               |
| Custom data                | [Customization fixtures](../fixtures/), [stories](../vue/stories/)                                                                                                                                                                                                                                  | Different list and detail callback shapes; reserved detail fields cannot be replaced by custom values                                                                                                              |
| Translations or config     | [Source translations](../vue/translations/), [local config](../domain/src/config/)                                                                                                                                                                                                                  | Follow the shared [translation workflow](../../../../docs/coding-standards/translations.md#where-does-the-copy-live); preserve the [defense-config fallback](behaviors.md#defense-content-has-an-offline-fallback) |
| Public API                 | [Publish barrel](../publish/src/index.ts), [Vue publish barrel](../vue/publish/src/index.ts)                                                                                                                                                                                                        | Update prop types and barrels together; follow the [public API standards](../../../../docs/coding-standards/components-and-composables.md#public-api) and [publish boundary rules](../../../../BOUNDARIES.md)      |

## Dispute flows

These flows rely on behaviors documented in [behaviors](behaviors.md).

### List disputes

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

### Inspect a dispute

```mermaid
flowchart TD
    subgraph Open["Open the dispute"]
        Click["Row click: disputePspReference"] --> Callback{"onRecordSelection provided?"}
        Callback -->|"no"| BuiltIn["Built-in modal"]
        Callback -->|"yes"| HostChoice["Host decides"]
        HostChoice -->|"route to own page with id"| OwnPage["Own page mounts DisputeManagementElement"]
        HostChoice -->|"call showDetails()"| BuiltIn
    end

    subgraph Load["Load the dispute details"]
        Container["DisputeDetailsContainer: provides useDisputeFlow"] --> DetailsView["DisputeDetails: loads defense config"]
        DetailsView --> Data["DisputeData via useDisputeDetails"]
        Data --> Fetch["getDisputeDetail"]
    end

    BuiltIn --> Container
    OwnPage --> Container
```

- The dispute `id` is the selected row's `disputePspReference`.
- Dispute evidence download error and retry is tracked per document.

### Manage a dispute

The accept and defend flows share one state machine, built on `DisputeFlowState` in [useDisputeFlow.ts](../vue/src/DisputeManagement/composables/useDisputeFlow.ts).

```mermaid
stateDiagram-v2
    [*] --> Details
    Details --> Accept: accept action
    Details --> DefendReasonSelection: defend action
    Accept --> Details: go back
    Accept --> Accepted: acceptDispute succeeds
    DefendReasonSelection --> Details: go back
    DefendReasonSelection --> UploadDefenseFiles: documents retrieved
    UploadDefenseFiles --> DefendReasonSelection: go back
    UploadDefenseFiles --> DefenseSubmitResponse: submit defense
    DefenseSubmitResponse --> Defended: defendDispute succeeds
    DefenseSubmitResponse --> UploadDefenseFiles: failure, retry
    Accepted --> Details: show details
    Defended --> Details: show details
```

- **Accept:** requires the user agreement checkbox to be checked before proceeding.
- **Defend:** (labelled **Submit information** for RFIs) expects a defense reason to be selected, and can only proceed to the upload view when `getApplicableDefenseDocuments` returns documents for that reason.
- **Defense submit:** requires that every `REQUIRED` document and at least one `ONE_OR_MORE` document be sent as `multipart/form-data`; subject to applicable defense documents. `OPTIONAL` documents can be added or skipped.
