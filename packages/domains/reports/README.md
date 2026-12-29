---
verified_against:
    v1: 'fb0515a6d97b5ff4c0459bcd265273ef90eb4d58'
    v2: 'eca1d12a43082c2e7ff6f5ffdf15e2474afa7090'
---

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

Start with [SDK Engineering Principles](../../../docs/architecture/sdk-engineering-principles.md); the guides below cover the shared patterns this domain builds on.

| Guide                                                                                                                             | Contents                                                        |
| --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| [Domains and subcomponents](../../../docs/architecture/domains-and-subcomponents.md) and [boundary rules](../../../BOUNDARIES.md) | Package ownership, component structure, and dependencies.       |
| [Core](../../../docs/architecture/core.md) and [Auth session](../../../docs/architecture/auth-session.md)                         | Lifecycle, providers, sessions, and shared state.               |
| [Coding standards](../../../docs/coding-standards/README.md)                                                                      | Components, composables, public API, translations, and styling. |
| [Stories and tests](../../../docs/coding-standards/testing.md)                                                                    | Storybook scenarios, mocks, and test conventions.               |
| [Local development](../../../README.md#development)                                                                               | Environment setup and running Storybook.                        |

## Public documentation

| Documentation                                                                                                   | Contents                                                                                                                       |
| --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| [Reports component guide](https://docs.adyen.com/platforms/components-overview/after-payment/reports-component) | Requirements, authentication, initialization, filters, and customization. The current source is authoritative for version 2.x. |
| [Balance Platform Payout report](https://docs.adyen.com/platforms/reports-and-fees/payout-report/)              | What the underlying report contains and how to set up generation.                                                              |
| [Session Authentication API](https://docs.adyen.com/api-explorer/sessionauthentication/latest/overview)         | Backend session contract.                                                                                                      |
| [Component libraries overview](https://docs.adyen.com/platforms/components-overview/)                           | Integration model and platform/browser support.                                                                                |
