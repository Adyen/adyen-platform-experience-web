---
verified_against:
    v2: 'f753d2da7bb0deca08e2cec218780aa7bf5f0ddc'
---

# Transactions

The transactions domain provides two components that let platform users review transactions and refund eligible payments from a host portal.

1. **`TransactionsOverview`**
    - Filtered, paginated transaction list with account balances, CSV export, and an **Insights** view of incoming and outgoing totals.
    - Selecting a transaction opens the details component in a modal by default.

2. **`TransactionDetails`**
    - Details, amount breakdown, timeline, and refund flow for one transaction.
    - Can also be mounted standalone.

This domain owns the transaction list, filters, balances and totals presentation, export, detail presentation, and refund submission interactions. It does not create authentication sessions, process or settle transactions, or decide refund outcomes. Shared packages own balance-account retrieval, localization, and pagination infrastructure.

## Domain guides

Component guides live in [docs](docs), one folder per component. Each folder has the same three guides.

| Component              | Integration                                 | Architecture                                  | Behaviors                               |
| ---------------------- | ------------------------------------------- | --------------------------------------------- | --------------------------------------- |
| `TransactionsOverview` | [Integration](docs/overview/integration.md) | [Architecture](docs/overview/architecture.md) | [Behaviors](docs/overview/behaviors.md) |
| `TransactionDetails`   | [Integration](docs/details/integration.md)  | [Architecture](docs/details/architecture.md)  | [Behaviors](docs/details/behaviors.md)  |

| Guide        | Contents                                                                                        |
| ------------ | ----------------------------------------------------------------------------------------------- |
| Integration  | Exports, props, Core setup, mounting, and configuration examples.                               |
| Architecture | Code structure, where to start, where to make a change, and the component flows.                |
| Behaviors    | Implementation behaviors, validation and permission rules, error mapping, and public contracts. |

## Shared setup

Initialize Core as described in [Core initialization](../../../docs/architecture/core.md#initialize-core), and use [Auth session](../../../docs/architecture/auth-session.md) for session creation and refresh. Both components can share one Core instance.

### Roles decide what each component can do

| Role                                              | Endpoints it exposes                                                                                                     |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `Transactions Overview Component: View`           | `getBalanceAccounts`, `getBalances`, `getTransaction`, `getTransactionTotals`, `getTransactions`, `downloadTransactions` |
| `Transactions Overview Component: Manage Refunds` | All endpoints of the View role, plus `initiateRefund`                                                                    |

The [mock role mapping](../../shared/testing/src/msw/rolesToEndpointsMapping.ts) also includes shared analytics endpoints (`sendEngageEvent`, `sendTrackEvent`). It describes the repository's test sessions, not an independent guarantee of live backend policy. The [public Transactions guide](https://docs.adyen.com/platforms/components-overview/after-payment/transactions-component) documents the roles required by the API credential and session.

### Component availability and action permissions

The [component availability registry](../../shared/core/src/session/utils/sessionAwareComponentAvailability/helpers/componentAvailabilityRegistry.ts) defines the endpoint required to make each component available. If that endpoint is missing from the session, the component shows an availability error instead of mounting its content.

| Component              | Availability endpoint |
| ---------------------- | --------------------- |
| `TransactionsOverview` | `getTransactions`     |
| `TransactionDetails`   | `getTransaction`      |

These are the public element gates. The overview's built-in details modal uses its provider context and still needs `getTransaction` to fetch details.

Availability does not guarantee that every action or supporting endpoint is available:

- The overview's account filter, balances, and totals rely on `getBalanceAccounts`, `getBalances`, and `getTransactionTotals`.
- **Export** appears only when `downloadTransactions` is available.
- **Refund** appears only when `initiateRefund` is available and the transaction is refundable with a refundable amount above zero. A refund lock disables it.

Refund capability does not make every transaction refundable; see [details behaviors](docs/details/behaviors.md#refund-capability-and-eligibility-are-separate).

## Source layout

```text
transactions/
├── domain/            # Props, fields, refund modes, translations helpers, errors, contract tests
├── vue/               # Both elements, UI, composables, stories, tests, translations
├── publish/           # Domain exports consumed by the SDK
├── fixtures/          # Customization examples and integration-test helpers
└── mocks/             # Endpoint paths, MSW handlers, and transaction data
```

### How the components relate

```mermaid
flowchart TD
    Overview["TransactionsOverview: selected transaction id"] --> Callback{"onRecordSelection provided?"}
    Callback -->|"no"| Modal["Built-in details modal"]
    Callback -->|"yes"| Host["Host controls navigation"]
    Host -->|"showDetails()"| Modal
    Host -->|"id"| Standalone["Standalone TransactionDetails"]
    Modal --> Container["TransactionDetailsContainer"]
    Standalone --> Container
```

By default, selecting a row opens the details container in a modal using the overview's provider context. Providing `onRecordSelection` intercepts that opening: the host can call `showDetails()` or mount `TransactionDetails` on its own page with `id` set to the transaction ID, not a PSP reference.

The overview forwards `dataCustomization.details` and `onContactSupport` to its modal. A standalone host passes its own options and owns navigation. See the [overview](docs/overview/integration.md) and [details](docs/details/integration.md) integration guides.

## Cross-cutting behaviors

- Dates use balance-account time zones, but the account source differs: [overview filters and rows](docs/overview/behaviors.md#dates-use-balance-account-time-zones) use the selected account; [details](docs/details/behaviors.md#dates-follow-the-transactions-balance-account) use the transaction's own account, both embedded and standalone.
- Category, status, transaction-type, and refund-reason label helpers fall back to raw API values for unknown translations.
- Shared Core owns sessions, localization, appearance, and analytics infrastructure. Refund rules are described in [details behaviors](docs/details/behaviors.md).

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

| Documentation                                                                                                       | Contents                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| [Transaction components](https://docs.adyen.com/platforms/components-overview/after-payment/transactions-component) | Requirements, roles, filters, export, refunds, and data customization. The current source is authoritative for version 2.x. |
| [Session authentication API](https://docs.adyen.com/api-explorer/sessionauthentication/latest/overview)             | Backend session contract.                                                                                                   |
| [Component libraries](https://docs.adyen.com/platforms/components-overview/)                                        | Integration model and platform/browser support.                                                                             |
