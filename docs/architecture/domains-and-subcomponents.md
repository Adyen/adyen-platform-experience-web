---
verified_against:
    v2: 'eca1d12a43082c2e7ff6f5ffdf15e2474afa7090'
---

# Domains and subcomponents

A **domain** owns one business area, including its logic, UI, translations, mocks, stories and tests.

A **public component** is an SDK element that an integrator can mount independently.

A **subcomponent** is a public component that can also be rendered inside another component of the same domain. For example, an integrator can mount `PayoutDetails` on its own, or `PayoutsOverview` can display it in a modal.

In this document, internal Vue components such as tables, filters and form fields are implementation details, not subcomponents.

For a new public component, start with the [registration checklist](#registration-checklist). For reuse, see [embedding a subcomponent](#embedding-a-subcomponent).

## Domains and their public components

The [SDK entry point](../../packages/sdk/src/index.ts) lists all public components. Here are two example domains:

| Domain                                           | Public components                                                                          |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| [`payByLink`](../../packages/domains/payByLink/) | `PaymentLinksOverview`, `PaymentLinkCreation`, `PaymentLinkDetails`, `PaymentLinkSettings` |
| [`capital`](../../packages/domains/capital/)     | `CapitalOverview`, `CapitalOffer`                                                          |

The SDK uses an internal [component type](../../packages/shared/types/src/components.ts) for analytics, availability and translations. Check the element's `static type` rather than inferring it from the export name: `CapitalOffer` uses `capitalOffer`, but `PayoutsOverview` uses `payouts`.

- **Availability.** The [availability registry](../../packages/shared/core/src/session/utils/sessionAwareComponentAvailability/helpers/componentAvailabilityRegistry.ts) maps each type to a required endpoint. If the session's `/setup` response omits it, the [gate](../../packages/shared/core/src/vue/componentAvailability/ComponentAvailabilityGate.ts) shows an error instead of rendering the component.
- **Translations.** [`getTranslationDomain`](../../packages/shared/core/src/vue/UIElement.ts) maps the type to a namespace. For example, both `payouts` and `payoutDetails` use keys starting with `payouts.`.

## What belongs in a domain?

| The domain decides                                      | The shared framework provides            |
| ------------------------------------------------------- | ---------------------------------------- |
| Which actions users can take and what happens next      | Component mounting, updates and teardown |
| Which endpoints a flow needs and how to handle failures | Session refresh and endpoint resolution  |
| Which filters to show and what their values mean        | Reusable filter and pagination logic     |
| Which messages to show and when                         | Translation loading and formatting       |

For example, [Reports](../../packages/domains/reports/vue/src/ReportsOverview/components/ReportsOverviewContainer.vue) gets balance accounts from the shared `useBalanceAccounts` composable. Reports decides how to display a loading failure; it does not implement account retrieval.

Keep a `README.md` in each domain package. Explain its purpose, what it owns, the main flows, behaviour to preserve and any special test setup. Link to the relevant stories and tests rather than repeating shared setup instructions.

## Domain package structure

Each [domain](../../packages/domains/) is an Nx workspace package named `@integration-components/<domain>` with the tags `type:domain` and `scope:<domain>`. It can import [shared packages](../../packages/shared/) but never another domain. See [the import rules](../../BOUNDARIES.md).

```
packages/domains/<domain>/
├── package.json          exports ./publish, ./vue and ./domain
├── project.json          Nx project and tags
├── domain/
│   ├── src/              framework-neutral logic, types and constants
│   │   └── config/       JSON configuration served from the CDN (some domains)
│   └── tests/contract/   contract tests against the real API (some domains)
├── vue/
│   ├── src/
│   │   ├── <Component>/  one folder per public component
│   │   └── shared/       code shared by the domain's components (some domains)
│   ├── publish/src/      re-exports the elements and their external props
│   ├── stories/<Component>/   meta.ts, mocked.stories.ts, api.stories.ts
│   ├── tests/integration/<Component>/   Playwright specs, one per scenario
│   └── translations/     one JSON file per locale
├── publish/src/index.ts  the public names of the domain
├── mocks/                endpoints.ts, mock-data/, mock-server/
└── fixtures/             data used by integration tests (most domains)
```

If you add `domain/src/config/`, update [the asset packaging script](../../scripts/upload-assets/package-assets.sh) so the JSON files reach the CDN.

## The three layers

| Layer   | Path          | Contains                                             | May import                        |
| ------- | ------------- | ---------------------------------------------------- | --------------------------------- |
| Domain  | `domain/src`  | Business logic, types, constants. No framework code. | Shared framework-neutral packages |
| Vue     | `vue/src`     | Vue components, composables, element classes         | `domain/src`, shared packages     |
| Publish | `publish/src` | The public names                                     | The domain's Vue public barrel    |

The SDK imports a domain only through `publish`. To trace `PayoutDetails` from source to public API:

1. [`vue/src/index.ts`](../../packages/domains/payouts/vue/src/index.ts) exports the element and its external and internal props.
2. [`vue/publish/src/index.ts`](../../packages/domains/payouts/vue/publish/src/index.ts) leaves out the internal component props.
3. [`publish/src/index.ts`](../../packages/domains/payouts/publish/src/index.ts) renames `PayoutDetailsElement` to `PayoutDetails` and `PayoutDetailsExternalProps` to `PayoutDetailsProps`.
4. [The SDK entry point](../../packages/sdk/src/index.ts) re-exports those public names.

## Public component structure

Each public component has a folder under `vue/src/`, for example [`PayoutDetails`](../../packages/domains/payouts/vue/src/PayoutDetails/).

| File or folder     | Role                                                                                 |
| ------------------ | ------------------------------------------------------------------------------------ |
| `<Name>Element.ts` | The class integrators instantiate. It extends `UIElement`.                           |
| `types.ts`         | The external props and the props of the Vue component                                |
| `components/`      | The container, which fetches data and holds state, and the presentational components |
| `composables/`     | Component-specific composables, usually data fetching                                |
| `constants.ts`     | Component-specific constants, if needed                                              |
| `index.ts`         | The component's exports                                                              |

### The element class

The [element](../../packages/domains/payouts/vue/src/PayoutsOverview/PayoutsOverviewElement.ts) passes its type and root Vue component to [`UIElement`](../../packages/shared/core/src/vue/UIElement.ts), which manages the mount lifecycle and the [provider stack](../../packages/shared/core/src/vue/UIElementProvider.vue).

```ts
export class PayoutsOverviewElement extends UIElement<PayoutsOverviewExternalProps> {
    public static readonly type: ExternalComponentType = 'payouts' as const;

    constructor(props: PayoutsOverviewExternalProps) {
        super(PayoutsOverviewContainer, props, 'payouts');
    }
}
```

An element can add to this in two ways:

- **Vue plugins.** It can override `configureComponentApp` to install plugins before mounting. [`TransactionsOverviewElement`](../../packages/domains/transactions/vue/src/TransactionsOverview/TransactionsOverviewElement.ts), for example, does this to enable Bento toasts.
- **Public instance methods.** The Capital elements, for example, add `getState()`. Such methods are part of the public API.

### Public and internal props

The name `PayoutDetailsProps` means different things depending on the import. In the [domain](../../packages/domains/payouts/domain/src/PayoutDetails/types.ts), it describes payout inputs such as `id` and `date`. In the SDK, it names the full constructor props, including `core`.

The [Vue layer](../../packages/domains/payouts/vue/src/PayoutDetails/types.ts) connects the two:

```ts
import type { UIElementProps } from '@integration-components/core/vue';
import type { PayoutDetailsProps } from '../../../domain/src';

export type PayoutDetailsExternalProps = UIElementProps & PayoutDetailsProps;
export type PayoutDetailsComponentProps = Omit<PayoutDetailsExternalProps, 'core' | 'appearance'>;
```

- [`UIElementProps`](../../packages/shared/core/src/vue/types.ts) supplies `core`, `appearance` and `onContactSupport`. Use it alone when there are no domain props.
- `*ExternalProps` is the constructor contract. Use `UIElementProps<TAppearance>` for component-specific appearance options.
- `*ComponentProps` omits `core` and `appearance`. Add Vue-only fields here so they stay out of the public API.

## Embedding a subcomponent

`PayoutDetails` can render on its own or inside `PayoutsOverview`. Both paths use the same Vue container, but the [overview's modal](../../packages/domains/payouts/vue/src/PayoutsOverview/components/PayoutDetailsModal.vue) loads it without creating a second SDK element.

```mermaid
flowchart TD
    Standalone[Standalone] --> Element[PayoutDetailsElement]
    Overview[PayoutsOverview] -->|opens| Modal[PayoutDetailsModal]
    Element -->|mounts| Container[PayoutDetailsContainer]
    Modal -->|lazy-loads| Container
```

- **Import the Vue container or view, not the element.** It inherits the host's Core, session and translations. Use `defineAsyncComponent` to load modal content on demand.
- **Check the endpoints you use.** Only the host passes through the availability gate. `PayoutsOverview` checks `getPayouts`, but [the details composable](../../packages/domains/payouts/vue/src/PayoutDetails/composables/usePayoutDetails.ts) still checks `getPayout` before fetching.
- **Provide modal context.** Wrap modal content in [`ModalContextProvider`](../../packages/shared/core/src/vue/Context/modal/ModalContextProvider.vue). `PayoutDetails` uses `useModalContext()` to avoid showing the title twice.
- **Keep reuse inside the domain.** Put private helpers and UI in `vue/src/shared/`. Code used across domains belongs in a shared package.

**Test both paths** when changing the container. To find other hosts, search the domain's `vue/src` for imports of that container.

## Registration checklist

### New public component

Start with the [component folder](#public-component-structure) and add the element's `static type` to [`ExternalComponentType`](../../packages/shared/types/src/components.ts). TypeScript then flags missing entries in these mappings:

| Mapping               | Where                                                                                                                                            |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Translation namespace | [`getTranslationDomain`](../../packages/shared/core/src/vue/UIElement.ts)                                                                        |
| Required endpoint     | [Availability registry](../../packages/shared/core/src/session/utils/sessionAwareComponentAvailability/helpers/componentAvailabilityRegistry.ts) |
| Analytics category    | [`COMPONENT_EVENT_SUB_CATEGORIES`](../../packages/shared/core/src/EventDispatcher/eventDispatcher/core-events.ts)                                |
| Tracked props         | [`COMPONENT_DATA_EVENT_CAPABILITIES`](../../packages/shared/core/src/EventDispatcher/eventDispatcher/component-data-capabilities.ts)             |

Then check the integration points:

1. **Exports.** Follow the [export chain](#the-three-layers). Add the public props to `PropsAliases` in the [SDK type tests](../../packages/sdk/tests/types/props.types.ts). These tests also check analytics coverage and require an SDK export unless the type is listed in `UnpublishedComponentType`.
2. **Translations.** Update `vue/translations/` and run `pnpm run translations:sync`. Add a [component-specific unavailable message](../../packages/shared/core/src/session/utils/sessionAwareComponentAvailability/helpers/componentAvailabilityErrors.ts) if the generic fallback is insufficient.
3. **Mocks.** For new endpoints, update the domain's `mocks/`, the [role mappings](../../packages/shared/testing/src/msw/rolesToEndpointsMapping.ts) and the shared [mock `/setup` response](../../packages/shared/testing/src/fixtures/setup.ts).
4. **Coverage.** Add stories in `vue/stories/<Name>/` and Playwright specs in `vue/tests/integration/<Name>/`.
5. **Publishing.** Update [allowed exports](../../scripts/check-publish-contract/allowed-exports.ts), run `pnpm run check-publish-contract:update` and add a minor changeset with `pnpm changeset`.

### New domain

In addition to the component checklist, review these domain-level files:

| What                   | File                                                                                                                                        |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Package setup          | `package.json`, `project.json` and `tsconfig.json` in `packages/domains/<domain>/`                                                          |
| Path aliases           | [`tsconfig.base.json`](../../tsconfig.base.json) and [SDK Vite aliases](../../packages/sdk/vite.config.ts) where needed                     |
| Translation domain     | `TranslationDomain` in [`packages/shared/core/src/translations/index.ts`](../../packages/shared/core/src/translations/index.ts)             |
| Default mock handlers  | [`mocks/mock-server/index.ts`](../../mocks/mock-server/index.ts), unless the domain's stories pass their own handlers                       |
| CDN configuration      | [`scripts/upload-assets/package-assets.sh`](../../scripts/upload-assets/package-assets.sh), if the domain has a `domain/src/config/` folder |
| Boundary documentation | The domain list in [`BOUNDARIES.md`](../../BOUNDARIES.md)                                                                                   |
| Code ownership         | [`.github/CODEOWNERS`](../../.github/CODEOWNERS) if the domain needs a different owner                                                      |

## API types

Run `pnpm run schemas:generate` to regenerate [shared API types](../../packages/shared/types/src/api/resources/) from the `platform-components-external` and `cashout-ui` OpenAPI specifications. Do not edit generated files by hand. For a new resource, include its operations in [`EndpointsOperations`](../../packages/shared/types/src/api/endpoints.ts).
