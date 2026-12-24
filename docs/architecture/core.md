---
verified_against:
    v2: 'eca1d12a43082c2e7ff6f5ffdf15e2474afa7090'
---

# Core

[Core](../../packages/shared/core/src/Core.ts) is the framework-neutral runtime shared by SDK components. Elements created with the same `core` share a session, locale, theme, and configuration. Each element owns its own Vue app and mount target. Core tracks the elements so it can update them together, but it does not render them or fetch domain data.

**Core initialization and session creation are separate.** The SDK can finish loading the theme and translations before it knows which components the user can access.

## Initialize Core

The host application calls [`AdyenPlatformExperience(options)`](../../src/index.ts) in the browser. The factory creates a new Core on each call, awaits `core.initialize()`, and returns that instance. Pass the same instance to each component that should share its session and settings.

```ts
import { AdyenPlatformExperience, TransactionsOverview } from '@adyen/adyen-platform-experience-web';
import '@adyen/adyen-platform-experience-web/adyen-platform-experience-web.css';

const core = await AdyenPlatformExperience({
    environment: 'test',
    locale: 'en-US',
    onSessionCreate: async signal => {
        const response = await fetch('/api/session', { method: 'POST', signal });
        if (!response.ok) throw new Error('Could not create a session');
        return response.json();
    },
});

const transactions = new TransactionsOverview({ core });
transactions.mount('#transactions');
```

`/api/session` is an example route on the host application's backend, not an SDK endpoint. The required `onSessionCreate` callback receives an `AbortSignal` and must return a [session object](../../packages/shared/core/src/ConfigContext.types.ts) with non-empty `id` and `token` strings. The SDK can call it again when the session expires.

### What the factory waits for

1. **Construction.** Core resolves the [environment](../../packages/shared/core/src/utils.ts) into an API base URL (`loadingContext`) and CDN URLs. It creates an `AuthSession`, configures analytics, and creates separate `Localization` instances for SDK and Bento messages. `setOptions()` connects the session callback and applies the locale and translation overrides.
2. **Theme.** `initialize()` waits for the [theme manager](../../packages/shared/core/src/theme/ThemeManager.ts) to apply `themeMode` and generate any custom CSS. Invalid custom theme colors can reject initialization. The theme applies to registered mount targets, not the entire page.
3. **Translations.** Core waits for both localization instances in parallel. For SDK messages, [Localization](../../packages/shared/core/src/Localization/Localization.ts) looks up a key in the active locale's custom translations, then its catalog, then the `en-US` defaults. `core.i18n` exposes translation and formatting helpers. See [Translations](translations.md).

The [options](../../packages/shared/core/src/types.ts) default to the `test` API environment, `en-US` locale, light theme, and enabled analytics. Core queues initialization events until setup provides a tracking endpoint. Initialization does not call `onSessionCreate` or wait for `/setup`.

Core also configures two kinds of asset helpers. `getImageAsset()` and `getDatasetAsset()` [build URLs](../../packages/shared/core/src/Assets/Assets.ts) without making a request. `getCdnConfig()` and `getCdnDataset()` fetch the resource and return the supplied fallback if loading fails.

## From mount to the first request

The [`TransactionsOverview` element](../../packages/domains/transactions/vue/src/TransactionsOverview/TransactionsOverviewElement.ts) passes its container and component type (`transactions`) to [`UIElement`](../../packages/shared/core/src/vue/UIElement.ts). The constructor calls `core.registerComponent(this)` before anything mounts. `mount()` calls `core.registerThemeRoot(target)`, creates a Vue app, and installs the component's translation bindings.

[`UIElementProvider`](../../packages/shared/core/src/vue/UIElementProvider.vue) wraps the container in this order:

```text
CoreProvider
  ConfigProvider
    EventDispatcherProvider
      ComponentAvailabilityGate
        TransactionsOverviewContainer
```

| Provider                  | How descendants use it                                                                                                                             |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CoreProvider`            | `useCoreContext()` supplies `i18n`, resolved appearance, environment, asset and CDN helpers, the error callback, and a component refresh callback. |
| `ConfigProvider`          | `useConfigContext()` exposes reactive session state, typed endpoints, `extraConfig`, and refresh controls.                                         |
| `EventDispatcherProvider` | `useEventDispatcherContext()` provides analytics events scoped to this component.                                                                  |

The providers let domain components read shared runtime state without passing Core through every layer of props.

### Session and endpoint discovery

```mermaid
flowchart TD
    A[ConfigProvider subscribes] --> B[Shared AuthSession]
    B -->|New session| D[POST /setup]
    B -->|Setup already available| E[Read shared configuration]
    D --> E
    E --> F{getTransactions available?}
    F -->|Yes| G[Mount the transactions container]
    F -->|No| H[Show an availability error]
```

On mount, `ConfigProvider` connects the [configuration controller](../../packages/shared/core/src/setupConfig.ts) to the shared [auth session](auth-session.md). For each new session, [SetupContext](../../packages/shared/core/src/session/SetupContext.ts) sends `POST /setup`. It exposes the returned endpoints as typed functions and the remaining configuration as `extraConfig`.

The [availability registry](../../packages/shared/core/src/session/utils/sessionAwareComponentAvailability/helpers/componentAvailabilityRegistry.ts) maps `transactions` to `getTransactions`. The [gate](../../packages/shared/core/src/vue/componentAvailability/ComponentAvailabilityGate.ts) shows a loading state while the check is pending. If the endpoint is missing, it shows an error instead of mounting the container. The controller checks availability again after a session refresh.

When the container mounts, [`useTransactionsList()`](../../packages/domains/transactions/vue/src/TransactionsOverview/composables/useTransactionsList.ts) reads `config.endpoints.getTransactions` reactively and supplies filters and pagination.

## Updates and teardown

Use `core.update()` for shared settings and `element.update()` for a single component. Core merges the patch into its options rather than replacing the instance.

```ts
await core.update({ locale: 'de-DE' });
await core.update({ themeMode: 'dark' });
transactions.update({ appearance: { titles: 'hidden' } });
```

- **Shared updates:** Core applies any theme change, synchronizes options, awaits `initialize()`, then calls `update()` on each element registered to that instance. Component-level `appearance` values take precedence over [global defaults](../../packages/shared/core/src/vue/customization.ts).
- **Theme-only updates:** A non-empty patch containing only `themeMode` or `customTheme` updates registered roots directly. Core skips reinitialization and individual element updates.
- **Temporary teardown:** `transactions.unmount()` tears down the Vue app and calls `core.unregisterThemeRoot(target)`. The element stays in Core's registry and can be mounted again.
- **Permanent removal:** `transactions.remove()` delegates to `core.remove(transactions)` to remove the registry entry and ensure the element is unmounted. Use this when discarding the element so future Core updates no longer reach it.
