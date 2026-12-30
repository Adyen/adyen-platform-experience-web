---
verified_against:
    v1: 'fb0515a6d97b5ff4c0459bcd265273ef90eb4d58'
    v2: '859d89adf76432db28c49b888f6c910e8e3b15f4'
---

# Reports

The reports domain lets platform users find and download generated payout reports for financial reconciliation. It provides one component, `ReportsOverview`, with balance-account and date-range filters, cursor pagination, CSV downloads, and configurable table columns.

This domain owns the report list, filters, table, and download interaction. It does not generate reports, manage payout execution, or create authentication sessions; session handling, permissions, balance-account retrieval, and common pagination infrastructure belong to shared packages. The list currently requests only reports of type `payout`.

## Domain guides

Component guides live in [docs](docs), one folder per component. Each folder has the same three guides.

| Component         | Integration                                 | Architecture                                  | Behaviors                               |
| ----------------- | ------------------------------------------- | --------------------------------------------- | --------------------------------------- |
| `ReportsOverview` | [Integration](docs/overview/integration.md) | [Architecture](docs/overview/architecture.md) | [Behaviors](docs/overview/behaviors.md) |

| Guide        | Contents                                                                                        |
| ------------ | ----------------------------------------------------------------------------------------------- |
| Integration  | Exports, props, Core setup, mounting, and configuration examples.                               |
| Architecture | Code structure, where to start, where to make a change, and the component flows.                |
| Behaviors    | Implementation behaviors, validation and permission rules, error mapping, and public contracts. |

## Shared setup

Initialize Core as described in [Core initialization](../../../docs/architecture/core.md#initialize-core), and use [Auth session](../../../docs/architecture/auth-session.md) for session creation and refresh. Pass that Core instance to `ReportsOverview`.

### Roles decide what each component can do

| Role                               | Endpoints it exposes                                 |
| ---------------------------------- | ---------------------------------------------------- |
| `Reports Overview Component: View` | `getBalanceAccounts`, `getReports`, `downloadReport` |

The [mock role mapping](../../shared/testing/src/msw/rolesToEndpointsMapping.ts) also includes shared analytics endpoints (`sendEngageEvent`, `sendTrackEvent`). It describes the repository's test sessions, not an independent guarantee of live backend policy. The [public Reports guide](https://docs.adyen.com/platforms/components-overview/after-payment/reports-component#create-token) documents the role required by the API credential and session.

### Component availability and action permissions

The [component availability registry](../../shared/core/src/session/utils/sessionAwareComponentAvailability/helpers/componentAvailabilityRegistry.ts) defines the endpoint required to make each component available. If that endpoint is missing from the session, the component shows an availability error instead of mounting its content.

| Component         | Availability endpoint |
| ----------------- | --------------------- |
| `ReportsOverview` | `getReports`          |

Availability does not guarantee that every action or supporting endpoint is available:

- The account filter and list query also rely on balance-account retrieval through `getBalanceAccounts`.
- CSV downloads require `downloadReport`. Without it, the handler returns without sending a request; the button is not hidden by that check.

## Source layout

```text
reports/
├── domain/            # Framework-neutral props, constants, labels, errors, contract tests
├── vue/               # Element, UI, composables, stories, integration tests, translations
├── publish/           # Domain exports consumed by the SDK
├── fixtures/          # Customization examples and test helpers
└── mocks/             # Endpoint paths, MSW handlers, and report data
```

## Cross-cutting behaviors

- Shared Core owns sessions, localization, appearance, and analytics infrastructure.
- Reports use UTC for filter bounds and displayed dates, not balance-account time zones. See [overview behaviors](docs/overview/behaviors.md#dates-are-always-utc).
- The list requests payout reports only; generating reports and configuring payout execution remain outside this domain.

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
