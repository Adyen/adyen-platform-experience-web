---
verified_against:
    v2: '859d89adf76432db28c49b888f6c910e8e3b15f4'
---

# Dispute management: architecture

The flows below rely on the rules in [behaviors](behaviors.md); props and setup are in [integration](integration.md).

## Code navigation

The tree is relative to `vue/src/DisputeManagement/`.

```text
DisputeManagement/
├── DisputeManagementElement.ts           # Public element
├── types.ts                              # External and component props
├── components/
│   ├── DisputeDetailsContainer.vue       # Provides the flow state
│   ├── DisputeDetails.vue                # Loads defense config
│   ├── DisputeData.vue, DisputeDataAlert.vue, DisputeDataProperties.vue   # Details, alerts, rows
│   ├── AcceptDisputeFlow.vue
│   ├── DefendDisputeFlow.vue, DefendReasonSelection.vue, DefendDocumentUpload.vue, DefendDisputeResponse.vue
│   ├── DisputeFileInput.vue              # File validation
│   └── DisputeIssuerComments.vue, DisputeSkeleton.vue, DisputeStatusTag.vue, SelectDropdown.vue
└── composables/
    ├── useDisputeDetails.ts              # Detail fetching
    └── useDisputeFlow.ts                 # Provided flow state
```

Domain-level detail props, field selection logic, and upload limits live in [domain/src/DisputeManagement](../../domain/src/DisputeManagement/); local defense configuration lives in [domain/src/config](../../domain/src/config/).

## Where to start

| Looking for                                           | Start here                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public exports and constructor types                  | [Publish barrel](../../publish/src/index.ts), [Vue types](../../vue/src/DisputeManagement/types.ts), [domain types](../../domain/src/DisputeManagement/types.ts)                                                                                                                                                                                              |
| Mounting and provider entry point                     | [DisputeManagementElement.ts](../../vue/src/DisputeManagement/DisputeManagementElement.ts)                                                                                                                                                                                                                                                                    |
| Flow state, back navigation, payload, config fallback | [useDisputeFlow.ts](../../vue/src/DisputeManagement/composables/useDisputeFlow.ts), [detail container](../../vue/src/DisputeManagement/components/DisputeDetailsContainer.vue)                                                                                                                                                                                |
| Detail requests, action availability, alerts          | [useDisputeDetails.ts](../../vue/src/DisputeManagement/composables/useDisputeDetails.ts), [DisputeData.vue](../../vue/src/DisputeManagement/components/DisputeData.vue), [DisputeDataAlert.vue](../../vue/src/DisputeManagement/components/DisputeDataAlert.vue)                                                                                              |
| Detail rows, custom fields, copy, evidence download   | [detailItems.ts](../../domain/src/DisputeManagement/detailItems.ts), [DisputeDataProperties.vue](../../vue/src/DisputeManagement/components/DisputeDataProperties.vue)                                                                                                                                                                                        |
| Acceptance                                            | [AcceptDisputeFlow.vue](../../vue/src/DisputeManagement/components/AcceptDisputeFlow.vue)                                                                                                                                                                                                                                                                     |
| Defense reason, upload, submission, response          | [DefendDisputeFlow.vue](../../vue/src/DisputeManagement/components/DefendDisputeFlow.vue), [reason selection](../../vue/src/DisputeManagement/components/DefendReasonSelection.vue), [document upload](../../vue/src/DisputeManagement/components/DefendDocumentUpload.vue), [response](../../vue/src/DisputeManagement/components/DefendDisputeResponse.vue) |
| File validation                                       | [DisputeFileInput.vue](../../vue/src/DisputeManagement/components/DisputeFileInput.vue), [upload constants](../../domain/src/DisputeManagement/constants.ts)                                                                                                                                                                                                  |
| Text, defense content, errors                         | [Source translations](../../vue/translations/), [translation helpers](../../domain/src/translations.ts), [local config](../../domain/src/config/), [error mapping](../../domain/src/shared/errors.ts)                                                                                                                                                         |
| Mock requests and scenario data                       | [Handlers](../../mocks/mock-server/disputes.ts), [endpoint paths](../../mocks/endpoints.ts), [mock data](../../mocks/mock-data/disputes.ts)                                                                                                                                                                                                                   |
| Stories and tests                                     | [Stories](../../vue/stories/DisputeManagement/), [integration tests](../../vue/tests/integration/DisputeManagement/), [domain unit tests](../../domain/src/)                                                                                                                                                                                                  |

## Where to make a change

Use the shared [Stories and tests](../../../../../docs/coding-standards/testing.md) guide for scenario design and test conventions; the table below lists component-specific locations and coverage.

| Change                     | Start here                                                                                                                                                                                                                                                    | Cover                                                                                                                                                                                                               |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Detail rows or eligibility | [detailItems.ts](../../domain/src/DisputeManagement/detailItems.ts), [DisputeData](../../vue/src/DisputeManagement/components/DisputeData.vue), [DisputeDataProperties](../../vue/src/DisputeManagement/components/DisputeDataProperties.vue)                 | Chargeback, RFI, NOF, auto-defended, expired, and externally managed states                                                                                                                                         |
| Acceptance or defense      | [AcceptDisputeFlow](../../vue/src/DisputeManagement/components/AcceptDisputeFlow.vue), [DefendDisputeFlow](../../vue/src/DisputeManagement/components/DefendDisputeFlow.vue), [useDisputeFlow](../../vue/src/DisputeManagement/composables/useDisputeFlow.ts) | Back navigation, reason changes, required/one-or-more/optional files, duplicate submission, success callbacks, and failure retry with re-upload                                                                     |
| Custom data                | [Customization fixtures](../../fixtures/data/DisputeManagement.ts), [stories](../../vue/stories/DisputeManagement/)                                                                                                                                           | Different detail callback shapes; reserved detail fields cannot be replaced by custom values                                                                                                                        |
| Translations               | [Source translations](../../vue/translations/)                                                                                                                                                                                                                | Follow the shared [translation workflow](../../../../../docs/coding-standards/translations.md#where-does-the-copy-live)                                                                                             |
| Defense config             | [Local config](../../domain/src/config/)                                                                                                                                                                                                                      | Preserve the [defense-config fallback](behaviors.md#defense-content-has-an-offline-fallback)                                                                                                                        |
| Public API                 | [Publish barrel](../../publish/src/index.ts), [Vue publish barrel](../../vue/publish/src/index.ts)                                                                                                                                                            | Update prop types and barrels together; follow the [public API standards](../../../../../docs/coding-standards/components-and-composables.md#public-api) and [publish boundary rules](../../../../../BOUNDARIES.md) |

## Load a dispute

```mermaid
flowchart TD
    Host["Host page"] --> Element["DisputeManagementElement"]
    Element --> Container["DisputeDetailsContainer: provides useDisputeFlow"]
    Modal["Overview modal"] --> Container
    Container --> DetailsView["DisputeDetails: loads defense config"]
    DetailsView --> Data["DisputeData via useDisputeDetails"]
    Data --> Fetch["getDisputeDetail"]
```

- How the component is opened from the list is covered in the [overview architecture](../overview/architecture.md#open-a-dispute).
- Standalone mounting uses the element's availability gate. The overview modal loads the container directly in its existing provider context.
- Dispute evidence download error and retry is tracked per document.

## Manage a dispute

The accept and defend flows share one state machine, built on `DisputeFlowState` in [useDisputeFlow.ts](../../vue/src/DisputeManagement/composables/useDisputeFlow.ts).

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
    UploadDefenseFiles --> DefenseSubmitResponse: defendDispute settles, files cleared
    DefenseSubmitResponse --> Details: success, show details
    DefenseSubmitResponse --> UploadDefenseFiles: failure, retry
    Accepted --> Details: show details
```

- **Accept:** requires the user agreement checkbox to be checked before proceeding.
- **Defend:** (labelled **Submit information** for RFIs) expects a defense reason to be selected, and can only proceed to the upload view when `getApplicableDefenseDocuments` returns documents for that reason.
- **Defense submit:** requires that every `REQUIRED` document and at least one `ONE_OR_MORE` document be sent as `multipart/form-data`; subject to applicable defense documents. `OPTIONAL` documents can be added or skipped.
