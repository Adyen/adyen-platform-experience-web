---
verified_against:
    v1: 'fb0515a6d97b5ff4c0459bcd265273ef90eb4d58'
    v2: '859d89adf76432db28c49b888f6c910e8e3b15f4'
---

# Disputes

The disputes domain provides two components that let platform users monitor disputes and respond to them from a host portal.

1. **`DisputesOverview`**
    - Filtered, paginated list of disputes categorized by: **Chargebacks**, **Fraud alerts**, and **Ongoing & closed**.
    - Selecting a dispute opens the management component in a modal by default.

2. **`DisputeManagement`**
    - Details and action flows for one dispute.
    - Can also be mounted standalone.

This domain owns the dispute list, filters, detail presentation, acceptance, defense-document selection/upload, and evidence download interactions. It does not create authentication sessions, decide dispute outcomes, change split-chargeback handling, or implement the full scheme dispute lifecycle.

## Domain guides

Component guides live in [docs](docs), one folder per component. Each folder has the same three guides.

| Component           | Integration                                   | Architecture                                    | Behaviors                                 |
| ------------------- | --------------------------------------------- | ----------------------------------------------- | ----------------------------------------- |
| `DisputesOverview`  | [Integration](docs/overview/integration.md)   | [Architecture](docs/overview/architecture.md)   | [Behaviors](docs/overview/behaviors.md)   |
| `DisputeManagement` | [Integration](docs/management/integration.md) | [Architecture](docs/management/architecture.md) | [Behaviors](docs/management/behaviors.md) |

| Guide        | Contents                                                                                        |
| ------------ | ----------------------------------------------------------------------------------------------- |
| Integration  | Exports, props, Core setup, mounting, and configuration examples.                               |
| Architecture | Code structure, where to start, where to make a change, and the component flows.                |
| Behaviors    | Implementation behaviors, validation and permission rules, error mapping, and public contracts. |

## Shared setup

Initialize Core as described in [Core initialization](../../../docs/architecture/core.md#initialize-core), and use [Auth session](../../../docs/architecture/auth-session.md) for session creation and refresh. Both components can share one Core instance.

### Roles decide what each component can do

| Role                         | Endpoints it exposes                                                                                                                                     |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Disputes Component: Manage` | `getBalanceAccounts`, `getDisputeList`, `getDisputeDetail`, `acceptDispute`, `getApplicableDefenseDocuments`, `defendDispute`, `downloadDefenseDocument` |

The [mock role mapping](../../shared/testing/src/msw/rolesToEndpointsMapping.ts) also includes shared analytics endpoints (`sendEngageEvent`, `sendTrackEvent`). It describes the repository's test sessions, not an independent guarantee of live backend policy. The [public Disputes guide](https://docs.adyen.com/platforms/components-overview/after-payment/disputes-component#create-token) documents the role required by the API credential and session.

### Component availability and action permissions

The [component availability registry](../../shared/core/src/session/utils/sessionAwareComponentAvailability/helpers/componentAvailabilityRegistry.ts) defines the endpoint required to make each component available. If that endpoint is missing from the session, the component shows an availability error instead of mounting its content.

| Component           | Availability endpoint |
| ------------------- | --------------------- |
| `DisputesOverview`  | `getDisputeList`      |
| `DisputeManagement` | `getDisputeDetail`    |

These are the public element gates. The overview's built-in management modal uses its provider context and still needs `getDisputeDetail` to fetch details.

Availability does not guarantee that every action or supporting endpoint is available:

- Overview filters and date formatting also rely on account retrieval through `getBalanceAccounts`.
- **Accept** appears only when `acceptDispute` is available and the dispute is business-eligible.
- **Defend** appears only when `getApplicableDefenseDocuments` is available and the dispute is business-eligible. Submission separately requires `defendDispute`; its handler skips the request when that endpoint is missing.
- Evidence downloads require `downloadDefenseDocument`. Without it, the handler skips the request; this endpoint check does not hide the download button.

Action capability does not make every dispute actionable; see [management behaviors](docs/management/behaviors.md#actions-require-both-business-eligibility-and-session-capability).

## Source layout

```text
disputes/
├── domain/            # List/detail props, fields, urgency rules, defense config, errors
├── vue/               # Both elements, UI, composables, stories, tests, translations
├── publish/           # Domain exports consumed by the SDK
├── fixtures/          # Customization examples, analytics fixtures, and test files
└── mocks/             # Endpoint paths, MSW handlers, and dispute data
```

### How the components relate

```mermaid
flowchart TD
    Overview["DisputesOverview: selected disputePspReference"] --> Callback{"onRecordSelection provided?"}
    Callback -->|"no"| Modal["Built-in management modal"]
    Callback -->|"yes"| Host["Host controls navigation"]
    Host -->|"showDetails()"| Modal
    Host -->|"id"| Standalone["Standalone DisputeManagement"]
    Modal --> Container["DisputeDetailsContainer"]
    Standalone --> Container
```

By default, selecting a row opens the management container in a modal using the overview's provider context. Providing `onRecordSelection` intercepts that opening: the host can call `showDetails()` or mount `DisputeManagement` on its own page with `id` set to the dispute PSP reference, not the payment PSP reference.

The built-in modal refreshes the overview after a successful action when closed. A standalone host owns navigation and list refresh. See the [overview](docs/overview/integration.md) and [management](docs/management/integration.md) integration guides.

## Cross-cutting behaviors

- Dates use balance-account time zones, but the account source differs: [overview filters and rows](docs/overview/behaviors.md#dates-use-balance-account-time-zones) use the selected account (or the first account for **All accounts**); [management details](docs/management/behaviors.md#dates-use-the-disputes-balance-account-time-zone) use the dispute's own account, both embedded and standalone.
- Reason, status, and type label helpers fall back to raw API values for unknown translations.
- Shared Core owns sessions, localization, appearance, and analytics infrastructure. Defense configuration and action rules are described in [management behaviors](docs/management/behaviors.md).

## Internal guides

Start with [SDK Engineering Principles](../../../docs/architecture/sdk-engineering-principles.md); the guides below cover the shared patterns this domain builds on.

| Guide                                                                                                                             | Contents                                                        |
| --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| [Domains and subcomponents](../../../docs/architecture/domains-and-subcomponents.md) and [boundary rules](../../../BOUNDARIES.md) | Package ownership, component structure, and dependencies.       |
| [Core](../../../docs/architecture/core.md) and [Auth session](../../../docs/architecture/auth-session.md)                         | Lifecycle, providers, sessions, and shared state.               |
| [Coding standards](../../../docs/coding-standards/README.md)                                                                      | Components, composables, public API, translations, and styling. |
| [Stories and tests](../../../docs/coding-standards/testing.md)                                                                    | Storybook scenarios, mocks, and test conventions.               |
| [Local development](../../../README.md#development)                                                                               | Environment setup and running Storybook.                        |

## Public documentation

| Documentation                                                                                               | Contents                                                                                                    |
| ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| [Dispute components](https://docs.adyen.com/platforms/components-overview/after-payment/disputes-component) | Eligibility, authentication, actions, and limitations. The current source is authoritative for version 2.x. |
| [Dispute flow](https://docs.adyen.com/risk-management/understanding-disputes/dispute-process-and-flow/)     | Chargeback stages, issuer decisions, RFIs, and fraud notifications beyond the component flows.              |
| [Session authentication API](https://docs.adyen.com/api-explorer/sessionauthentication/latest/overview)     | Backend session contract.                                                                                   |
| [Component libraries](https://docs.adyen.com/platforms/components-overview/)                                | Integration model and platform/browser support.                                                             |
