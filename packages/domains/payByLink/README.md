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
| `PaymentLinkDetails`   | [Integration](docs/detail/integration.md)   | [Architecture](docs/detail/architecture.md)   | [Behaviors](docs/detail/behaviors.md)   |
| `PaymentLinkSettings`  | [Integration](docs/settings/integration.md) | [Architecture](docs/settings/architecture.md) | [Behaviors](docs/settings/behaviors.md) |

| Guide        | Contents                                                                                        |
| ------------ | ----------------------------------------------------------------------------------------------- |
| Integration  | Exports, props, Core setup, mounting, and configuration examples.                               |
| Architecture | Code structure, where to start, where to make a change, and the component flows.                |
| Behaviors    | Implementation behaviors, validation and permission rules, error mapping, and public contracts. |

## Shared setup

All four components share one Core instance (session and runtime). Initialize it once and pass it to every component. The [Overview guide](docs/overview/integration.md#1-initialize-core) has the full snippet.

### Roles decide what each component can do

Components do not check roles by name. They check whether the session exposes the endpoint they need, and hide or disable the matching UI when it does not. The session therefore needs the roles below, which the mock mapping in [rolesToEndpointsMapping.ts](../../shared/testing/src/msw/rolesToEndpointsMapping.ts) mirrors.

| Role                                     | Endpoints it exposes                                                                                                                                          |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Pay By Link Component: View`            | `getPaymentLinks`, `getPayByLinkStores`, `payByLinkFilters`, `getPayByLinkPaymentLinkById`                                                                    |
| `Pay By Link Component: Manage Links`    | Everything in View, plus `createPBLPaymentLink`, `getPayByLinkConfiguration`, `countries`, `currencies`, `expirePayByLinkPaymentLink`, `getPayByLinkSettings` |
| `Pay By Link Component: Manage Settings` | `getPayByLinkStores`, `getPayByLinkSettings`, `savePayByLinkSettings`, `getPayByLinkTheme`, `updatePayByLinkTheme`                                            |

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

- **Capability by endpoint:** a missing endpoint hides the control that needs it (for example, no `createPBLPaymentLink` means no Create button in the Overview).
- **Store scoping:** every component accepts `storeIds` (`string` or `string[]`) to restrict the stores it shows. A value that matches no configured store produces a `WRONG_STORE_IDS` error; an account with no stores produces `ACCOUNT_MISCONFIGURATION`.
- **Redacted data:** the backend marks redacted values with `***REDACTED***`; the UI shows `********`. See [constants.ts](domain/src/constants.ts).
- **Remote config with local fallback:** the invalid-field mapping (`invalidFieldsConfig`) and the terms requirements (`termsRequirementsConfig`) are requested from the CDN under `payByLink`, and fall back to the [local JSON](domain/src/config/) when unavailable. The country dataset is requested from the CDN by locale and falls back to an empty list.
- **Analytics:** landed-page events use category `Payment link component`, with subcategories `Payment links overview`, `Payment link creation`, `Payment link details`, and `Payment link settings`. Treat the names as a **public contract** for analytics consumers. See [analyticsConstants.ts](domain/src/PaymentLinksOverview/analyticsConstants.ts).
- **Titles:** shared appearance settings can hide component titles; titles are also omitted when a component renders inside a modal.

## Internal guides

Internal guidance starts with the repository [AGENTS.md](../../../AGENTS.md); the guides below cover the patterns this domain builds on.

| Guide                                                                                                                                                                                                 | Contents                                          |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| [Source layout](../../../.agents/patterns/source-overview.md) and [boundary rules](../../../BOUNDARIES.md)                                                                                            | Package ownership and dependencies.               |
| [Component architecture](../../../.agents/patterns/component-architecture.md), [Core runtime](../../../.agents/patterns/core-runtime.md), and [composables](../../../.agents/patterns/composables.md) | Lifecycle, providers, sessions, and shared state. |
| [i18n](../../../.agents/patterns/i18n.md) and [design tokens](../../../.agents/patterns/design-tokens.md)                                                                                             | Translation and styling conventions.              |
| [Storybook](../../../.agents/patterns/storybook.md), [mock data](../../../.agents/patterns/mock-data.md), and [integration testing](../../../.agents/testing/integration.md)                          | Development scenarios and test infrastructure.    |
| [Unit test guidelines](../../../.agents/testing/unit-tests/general_testing_guidelines.md)                                                                                                             | Unit-test conventions.                            |

Some internal guides still show legacy `src/...` paths. Use this mapping for the current locations, and verify examples against the Vue implementation.

| Legacy path in the guides                                                  | Current location                                                                                                                                                                                                                                                                                             |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/core/ConfigContext/session/`                                          | [packages/shared/core/src/session/](../../shared/core/src/session/), with config types in [ConfigContext.types.ts](../../shared/core/src/ConfigContext.types.ts)                                                                                                                                             |
| `src/vue` (framework-specific Core code)                                   | [packages/shared/core/src/vue/](../../shared/core/src/vue/)                                                                                                                                                                                                                                                  |
| `src/types/api/resources/`                                                 | [packages/shared/types/src/api/resources/](../../shared/types/src/api/resources/)                                                                                                                                                                                                                            |
| `src/components/types.ts` (`ExternalComponentType`)                        | [packages/shared/types/src/components.ts](../../shared/types/src/components.ts)                                                                                                                                                                                                                              |
| `src/components/external/index.ts`                                         | The public exports: [SDK entry point](../../sdk/src/index.ts) and the [Pay by Link publish barrel](publish/src/index.ts)                                                                                                                                                                                     |
| `src/components/internal/` (shared UI primitives)                          | Shared Vue pieces live in [packages/shared/composables-vue/src/](../../shared/composables-vue/src/) (for example `DataOverviewError`, `EmptyState`) and [ComponentShell](../../shared/core/src/vue/componentShell/ComponentShell.ts). Buttons, modals, alerts, and data grids come from `@adyen/bento-vue3`. |
| `src/style/` (`index.scss`, `breakpoints.scss`, `variable-generator.scss`) | [packages/shared/style/](../../shared/style/)                                                                                                                                                                                                                                                                |

## Public documentation

| Documentation                                                                                                         | Contents                                                                                                        |
| --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| [Pay by Link components](https://docs.adyen.com/marketplaces/components-overview/after-payment/pay-by-link-component) | Public description of the Overview and Details components. The current source is authoritative for version 2.x. |
| [Session authentication API](https://docs.adyen.com/api-explorer/sessionauthentication/latest/overview)               | Backend session contract.                                                                                       |
| [Component libraries](https://docs.adyen.com/platforms/components-overview/)                                          | Integration model and platform/browser support.                                                                 |
