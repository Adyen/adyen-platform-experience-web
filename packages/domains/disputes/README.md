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

Internal guidance starts with the repository [AGENTS.md](../../../AGENTS.md); the guides below cover the patterns this domain builds on.

| Guide                                                                                                                                                                                                 | Contents                                          |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| [Source layout](../../../.agents/patterns/source-overview.md) and [boundary rules](../../../BOUNDARIES.md)                                                                                            | Package ownership and dependencies.               |
| [Component architecture](../../../.agents/patterns/component-architecture.md), [Core runtime](../../../.agents/patterns/core-runtime.md), and [composables](../../../.agents/patterns/composables.md) | Lifecycle, providers, sessions, and shared state. |
| [i18n](../../../.agents/patterns/i18n.md) and [design tokens](../../../.agents/patterns/design-tokens.md)                                                                                             | Translation and styling conventions.              |
| [Storybook](../../../.agents/patterns/storybook.md), [mock data](../../../.agents/patterns/mock-data.md), and [integration testing](../../../.agents/testing/integration.md)                          | Development scenarios and test infrastructure.    |
| [Unit test guidelines](../../../.agents/testing/unit-tests/general_testing_guidelines.md)                                                                                                             | Unit-test conventions.                            |

> **Note:** Some internal guides still show legacy paths or examples. Use the code map in [architecture](docs/architecture.md) for current Disputes locations and verify examples against the Vue implementation.

## Public documentation

| Documentation                                                                                               | Contents                                                                                                    |
| ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| [Dispute components](https://docs.adyen.com/platforms/components-overview/after-payment/disputes-component) | Eligibility, authentication, actions, and limitations. The current source is authoritative for version 2.x. |
| [Dispute flow](https://docs.adyen.com/risk-management/understanding-disputes/dispute-process-and-flow/)     | Chargeback stages, issuer decisions, RFIs, and fraud notifications beyond the component flows.              |
| [Session authentication API](https://docs.adyen.com/api-explorer/sessionauthentication/latest/overview)     | Backend session contract.                                                                                   |
| [Component libraries](https://docs.adyen.com/platforms/components-overview/)                                | Integration model and platform/browser support.                                                             |
