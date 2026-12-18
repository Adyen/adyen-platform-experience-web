# Reports

The reports domain lets platform users find and download generated payout reports for financial reconciliation. It provides one component, `ReportsOverview`, with balance-account and date-range filters, cursor pagination, CSV downloads, and configurable table columns.

This domain owns the report list, filters, table, and download interaction. It does not generate reports, manage payout execution, or create authentication sessions; session handling, permissions, balance-account retrieval, and common pagination infrastructure belong to shared packages. The list currently requests only reports of type `payout`.

## Domain guides

Domain-specific guides live in [docs](docs).

| Guide                                | Contents                                                                        |
| ------------------------------------ | ------------------------------------------------------------------------------- |
| [Integration](docs/integration.md)   | Exports, initialization, pagination, and data customization.                    |
| [Architecture](docs/architecture.md) | Code structure, report flows (fetch and download), and where to make a change.  |
| [Behaviors](docs/behaviors.md)       | UTC dates, query clamping, type labels, download rules, responsive layout, etc. |

## Internal guides

Internal guidance starts with the repository [AGENTS.md](../../../AGENTS.md); the guides below cover the patterns this domain builds on.

| Guide                                                                                                                                                                                                 | Contents                                          |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| [Source layout](../../../.agents/patterns/source-overview.md) and [boundary rules](../../../BOUNDARIES.md)                                                                                            | Package ownership and dependencies.               |
| [Component architecture](../../../.agents/patterns/component-architecture.md), [Core runtime](../../../.agents/patterns/core-runtime.md), and [composables](../../../.agents/patterns/composables.md) | Lifecycle, providers, sessions, and shared state. |
| [i18n](../../../.agents/patterns/i18n.md) and [design tokens](../../../.agents/patterns/design-tokens.md)                                                                                             | Translation and styling conventions.              |
| [Storybook](../../../.agents/patterns/storybook.md), [mock data](../../../.agents/patterns/mock-data.md), and [integration testing](../../../.agents/testing/integration.md)                          | Development scenarios and test infrastructure.    |
| [Unit test guidelines](../../../.agents/testing/unit-tests/general_testing_guidelines.md)                                                                                                             | Unit-test conventions.                            |

> **Note:** Some internal guides still show legacy paths or examples. Use the code map in [architecture](docs/architecture.md) for current Reports locations and verify examples against the Vue implementation.

## Public documentation

| Documentation                                                                                                   | Contents                                                                                                                       |
| --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| [Reports component guide](https://docs.adyen.com/platforms/components-overview/after-payment/reports-component) | Requirements, authentication, initialization, filters, and customization. The current source is authoritative for version 2.x. |
| [Balance Platform Payout report](https://docs.adyen.com/platforms/reports-and-fees/payout-report/)              | What the underlying report contains and how to set up generation.                                                              |
| [Session Authentication API](https://docs.adyen.com/api-explorer/sessionauthentication/latest/overview)         | Backend session contract.                                                                                                      |
| [Component libraries overview](https://docs.adyen.com/platforms/components-overview/)                           | Integration model and platform/browser support.                                                                                |
