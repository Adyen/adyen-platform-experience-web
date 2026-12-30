---
verified_against:
    v2: '859d89adf76432db28c49b888f6c910e8e3b15f4'
---

# Pay by Link

The Pay by Link (PBL) domain provides four components that let platform users create, monitor, expire, and brand payment links from a host portal.

1. **`PaymentLinksOverview`**
    - Filtered, paginated list of payment links, split into **Active** and **Inactive** tabs.
    - Opens details, creation, and settings in modals by default.

2. **`PaymentLinkCreation`**
    - Step-by-step form (store, payment, customer, summary) that creates one payment link.
    - Can also be mounted standalone.

3. **`PaymentLinkDetails`**
    - Details, activity history, and the "expire now" action for one payment link.
    - Can also be mounted standalone.

4. **`PaymentLinkSettings`**
    - Per-store branding (theme) and terms and conditions.
    - Can also be mounted standalone.

This domain owns the link list, filters, the creation wizard and its validation, link details, manual expiration, and store theme and terms settings. It does not create authentication sessions, decide which fields a store may use (the backend configuration endpoint does), send links to shoppers, or process the shopper's payment.

## Domain guides

Component guides live in [docs](docs), one folder per component. Each folder has the same three guides.

| Component              | Integration                                 | Architecture                                  | Behaviors                               |
| ---------------------- | ------------------------------------------- | --------------------------------------------- | --------------------------------------- |
| `PaymentLinksOverview` | [Integration](docs/overview/integration.md) | [Architecture](docs/overview/architecture.md) | [Behaviors](docs/overview/behaviors.md) |
| `PaymentLinkCreation`  | [Integration](docs/creation/integration.md) | [Architecture](docs/creation/architecture.md) | [Behaviors](docs/creation/behaviors.md) |
| `PaymentLinkDetails`   | [Integration](docs/details/integration.md)  | [Architecture](docs/details/architecture.md)  | [Behaviors](docs/details/behaviors.md)  |
| `PaymentLinkSettings`  | [Integration](docs/settings/integration.md) | [Architecture](docs/settings/architecture.md) | [Behaviors](docs/settings/behaviors.md) |

| Guide        | Contents                                                                                        |
| ------------ | ----------------------------------------------------------------------------------------------- |
| Integration  | Exports, props, Core setup, mounting, and configuration examples.                               |
| Architecture | Code structure, where to start, where to make a change, and the component flows.                |
| Behaviors    | Implementation behaviors, validation and permission rules, error mapping, and public contracts. |

## Shared setup

Initialize Core as described in [Core initialization](../../../docs/architecture/core.md#initialize-core), and use [Auth session](../../../docs/architecture/auth-session.md) for session creation and refresh. All four components can share one Core instance.

### Roles decide what each component can do

Components do not check roles by name. They check session endpoints both to determine component availability and to enable individual actions. The session therefore needs the roles below. The endpoint sets exported by [rolesToEndpointsMapping.ts](../../shared/testing/src/msw/rolesToEndpointsMapping.ts) match these roles for mocks; they are not an independent guarantee of live backend policy.

| Role                                     | Endpoints it exposes                                                                                                                                          |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Pay By Link Component: View`            | `getPaymentLinks`, `getPayByLinkStores`, `payByLinkFilters`, `getPayByLinkPaymentLinkById`                                                                    |
| `Pay By Link Component: Manage Links`    | Everything in View, plus `createPBLPaymentLink`, `getPayByLinkConfiguration`, `countries`, `currencies`, `expirePayByLinkPaymentLink`, `getPayByLinkSettings` |
| `Pay By Link Component: Manage Settings` | `getPayByLinkStores`, `getPayByLinkSettings`, `savePayByLinkSettings`, `getPayByLinkTheme`, `updatePayByLinkTheme`                                            |

### Component availability and action permissions

The [component availability registry](../../shared/core/src/session/utils/sessionAwareComponentAvailability/helpers/componentAvailabilityRegistry.ts) defines the endpoint required to make each component available. If that endpoint is missing from the session, the component shows an availability error instead of mounting its content.

| Component              | Availability endpoint         |
| ---------------------- | ----------------------------- |
| `PaymentLinksOverview` | `getPaymentLinks`             |
| `PaymentLinkCreation`  | `getPayByLinkConfiguration`   |
| `PaymentLinkDetails`   | `getPayByLinkPaymentLinkById` |
| `PaymentLinkSettings`  | `savePayByLinkSettings`       |

Availability does not guarantee that every action or supporting endpoint is available. Individual controls have their own endpoint checks:

- Overview shows the **Create** button when `createPBLPaymentLink` is available, independently of Creation's availability check for `getPayByLinkConfiguration`.
- Overview shows the **Settings** button when `savePayByLinkSettings` is available.
- Details shows **Expire now** only when `expirePayByLinkPaymentLink` is available and the link is neither expired nor completed.

## Source layout

```text
payByLink/
├── domain/src/                # Framework-free logic: types, constants, validation, field config
│   ├── PaymentLinkCreation/   # Steps, field config, zod schema, payload building, summary
│   ├── PaymentLinkDetails/    # List-item building, status/activity mapping, error content
│   ├── PaymentLinkSettings/   # Menu items, upload limits, type guards, URL validation
│   ├── PaymentLinksOverview/  # Table fields, status groups, filter constants
│   ├── config/                # Local fallbacks for CDN-delivered config (invalid fields, T&C requirements)
│   ├── actionLevel.ts         # Deadline urgency rules (used for expiration dates)
│   ├── constants.ts           # Redaction markers
│   └── shared/                # Translation key type, error resolver
├── vue/
│   ├── src/                   # One folder per component: element, components, composables
│   ├── publish/src/           # Vue public export selection
│   ├── stories/               # Mocked and API-connected stories per component
│   ├── tests/integration/     # Playwright scenarios per component
│   └── translations/          # Domain source catalogs (one JSON per locale)
├── publish/src/               # Domain exports consumed by the SDK
├── fixtures/                  # Story IDs, analytics constants, test images
└── mocks/                     # Endpoint paths, MSW handlers, scenario data
```

> **Note:** Generated API models live in the shared types package, not in this domain. See [boundary rules](../../../BOUNDARIES.md).

### How the components relate

```mermaid
flowchart TD
    Overview["PaymentLinksOverview"] -->|"row click (default)"| DetailsModal["Details modal"]
    Overview -->|"Create button"| CreationModal["Creation modal"]
    Overview -->|"Settings button"| SettingsModal["Settings modal"]
    DetailsModal --> Details["PaymentLinkDetails"]
    CreationModal --> Creation["PaymentLinkCreation"]
    SettingsModal --> Settings["PaymentLinkSettings"]
    Creation -->|"after success, Show details"| Details
    Creation -->|"selected store has no terms and conditions set"| Settings
```

- The Overview loads Creation, Settings, and Details lazily inside modals; each can also be mounted on its own.
- Creation embeds Details after a successful submit, and embeds Settings (terms and conditions only) when the selected store has no terms yet.

## Cross-cutting behaviors

- **Capability by endpoint:** missing endpoints can block an entire component or hide individual controls. See [component availability and action permissions](#component-availability-and-action-permissions).
- **Store scoping:** `PaymentLinksOverview`, `PaymentLinkCreation`, and `PaymentLinkSettings` accept `storeIds` (`string` or `string[]`) to restrict the stores they show.
    - Overview and Settings show `WRONG_STORE_IDS` when no configured store matches, and `ACCOUNT_MISCONFIGURATION` when the account has no stores.
    - Creation filters the available stores but does not raise `WRONG_STORE_IDS` when none match. It shows an account-misconfiguration alert when the account has no stores.
    - Details retrieves a specific payment link by `id` and does not accept `storeIds`.
- **Redacted data:** the backend marks redacted values with `***REDACTED***`; the UI shows `********`. See [constants.ts](domain/src/constants.ts).
- **Remote config with local fallback:** the invalid-field mapping (`invalidFieldsConfig`) and the terms requirements (`termsRequirementsConfig`) are requested from the CDN under `payByLink`, and fall back to the [local JSON](domain/src/config/) when unavailable. The country dataset is requested from the CDN by locale and falls back to an empty list.
- **Analytics:** landed-page events use category `Payment link component`, with subcategories `Payment links overview`, `Payment link creation`, `Payment link details`, and `Payment link settings`. Treat the names as a **public contract** for analytics consumers. See [analyticsConstants.ts](domain/src/PaymentLinksOverview/analyticsConstants.ts).
- **Titles:** shared appearance settings can hide component titles; titles are also omitted when a component renders inside a modal.

## Internal guides

The shared developer guides cover the architecture and conventions this domain builds on.

| Guide                                                                                                                             | Contents                                            |
| --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| [SDK Engineering Principles](../../../docs/architecture/sdk-engineering-principles.md)                                            | Shared SDK engineering principles.                  |
| [Domains and subcomponents](../../../docs/architecture/domains-and-subcomponents.md) and [boundary rules](../../../BOUNDARIES.md) | Package ownership and component architecture.       |
| [Core](../../../docs/architecture/core.md) and [Auth session](../../../docs/architecture/auth-session.md)                         | Shared runtime, providers, sessions, and state.     |
| [Coding standards](../../../docs/coding-standards/README.md)                                                                      | Components, composables, translations, and styling. |
| [Stories and tests](../../../docs/coding-standards/testing.md)                                                                    | Storybook scenarios and test conventions.           |
| [Root README — Development](../../../README.md#development)                                                                       | Local development setup and commands.               |

## Public documentation

| Documentation                                                                                                         | Contents                                                                                                        |
| --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| [Pay by Link components](https://docs.adyen.com/marketplaces/components-overview/after-payment/pay-by-link-component) | Public description of the Overview and Details components. The current source is authoritative for version 2.x. |
| [Session authentication API](https://docs.adyen.com/api-explorer/sessionauthentication/latest/overview)               | Backend session contract.                                                                                       |
| [Component libraries](https://docs.adyen.com/platforms/components-overview/)                                          | Integration model and platform/browser support.                                                                 |
