---
verified_against:
    v1: 'fb0515a6d97b5ff4c0459bcd265273ef90eb4d58'
    v2: 'eca1d12a43082c2e7ff6f5ffdf15e2474afa7090'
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

Domain-specific guides live in [docs](docs).

| Guide                                | Contents                                                                                                   |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| [Integration](docs/integration.md)   | Exports, standalone management, tabs, pagination, and data customization.                                  |
| [Architecture](docs/architecture.md) | Code structure, dispute flows (list, detail, accept, and defend), and where to make a change.              |
| [Behaviors](docs/behaviors.md)       | Balance-account time zones, tab rules, deadline urgency, action permissions, flow state, file limits, etc. |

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
