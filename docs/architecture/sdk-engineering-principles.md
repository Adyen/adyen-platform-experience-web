---
verified_against:
    v2: 'eca1d12a43082c2e7ff6f5ffdf15e2474afa7090'
---

# SDK Engineering Principles

Building an SDK is different from building an application. The biggest difference is who controls the upgrade. Each integrator decides when to install the SDK, where to mount it and how to use it. We cannot find every caller in the repository or update them all in the same PR.

## Before you start

**Always treat `develop` as ready for release.** Another domain may need to [prepare a release](../../.github/workflows/prepare-release.yml) as soon as your PR merges. Ask: _Could we ship this change today if the next PR never landed?_

- **Plan the merge.** Split work into changes that can ship independently. If several PRs must land together, use a `group/<feature-name>` branch and merge it into `develop` when the feature is ready.
- **Check rollout order.** An older SDK may still call the updated backend. A new SDK may run in a session where a new endpoint is unavailable. Decide what the user should see in both cases before building the UI. Check the [availability rules](../../packages/shared/core/src/session/utils/sessionAwareComponentAvailability/helpers/componentAvailabilityRegistry.ts).
- **Identify what the host owns.** Do not assume a particular router, page layout or a single component instance. The host owns navigation and the surrounding page. The SDK owns the behaviour inside each mount point.

## Behaviour to preserve

- **Design for the container.** A desktop page can mount the SDK in a narrow sidebar. Use [the container width](../../packages/shared/composables-vue/src/useResponsiveContainer.ts) to adapt the layout, keep styles scoped and preserve accessible labels when buttons shrink to icons.
- **Check the domain's rules before sharing code.** [Reports](../../packages/domains/reports/vue/src/ReportsOverview/components/ReportsTable.vue) and [Payouts](../../packages/domains/payouts/vue/src/PayoutsOverview/components/PayoutsTable.vue) display dates in UTC. [Transactions](../../packages/domains/transactions/vue/src/TransactionsOverview/components/TransactionsTable/TransactionsTable.vue) uses the balance account's time zone. Keep filtering and display consistent. Test date boundaries outside UTC too: [Playwright defaults to UTC](../../playwright.config.ts).
- **Read the current session's endpoints.** A session refresh can replace them. Keep the object returned by [`useConfigContext()`](../../packages/shared/core/src/vue/ConfigContext/useConfigContext.ts) and read `config.endpoints` when making a request rather than saving a copy at mount.
- **Limit the impact of a failure.** If a [report download fails](../../packages/domains/reports/vue/tests/integration/ReportsOverview/downloadError.spec.ts), let the user retry that download without losing the list or its filters.

## The shared public API contract

Domains own their implementations, but integrators consume **one SDK**. The [npm entry point](../../packages/sdk/src/index.ts) and [CDN bundle](../../packages/sdk/src/cdn.ts) expose the same components. An integrator using both payouts and payment links should not have to learn two ways to handle the same interaction.

Before adding a prop, look for the equivalent in another domain. For callbacks, match the name, payload, timing and default behaviour. For example, overview components that support `onRecordSelection` pass `id` and `showDetails`. [`PayoutsOverview`](../../packages/domains/payouts/domain/src/PayoutsOverview/types.ts) also provides `date` and `currencyCode` because its `id` identifies the balance account, not a single payout.

The [public contract](versioning-and-support.md#what-counts-as-a-breaking-change) extends beyond TypeScript. Changing a default, renaming a translation key or removing a public CSS variable can break an integration even when it still compiles.

## Start with the integration

Suppose a platform wants to open its own page when a user selects a payment link. Before adding a `disableDetailsModal` flag or exposing a table row, write the code you would want the platform to use.

The existing `PaymentLinksOverview` API already supports this. Here, `core` is the initialised SDK instance and `getDetailsUrl` belongs to the host application. It returns a URL when the platform has its own details page.

```ts
import { PaymentLinksOverview } from '@adyen/adyen-platform-experience-web';

new PaymentLinksOverview({
    core,
    onRecordSelection({ id, showDetails }) {
        const url = getDetailsUrl(id);
        if (url) {
            window.location.assign(url);
        } else {
            showDetails();
        }
    },
}).mount('#payment-links');
```

Without `onRecordSelection`, the SDK opens the details modal. With the callback, **the host decides what happens next**. A callback that only records the selection must also call `showDetails()` if it wants the default behaviour.

The [selection handler](../../packages/domains/payByLink/vue/src/PaymentLinksOverview/components/PaymentLinksOverview.vue) exposes an ID and an action. The host does not need a Vue ref, the backend response or a way to toggle the modal. We can replace the modal with a different view without changing the callback.

## Does this need a public prop?

Ask what would still make sense if we rewrote the UI. Then choose the narrowest place that gives the integrator that control.

| Requirement                                                | Where it belongs                                                                                                                                          |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Set the locale for components using the same Core instance | [`CoreOptions.locale`](../../packages/shared/core/src/types.ts)                                                                                           |
| Show payment links for a chosen set of stores              | [`PaymentLinksOverview`'s `storeIds`](../../packages/domains/payByLink/domain/src/PaymentLinksOverview/types.ts)                                          |
| Make one overview more compact                             | [Component `appearance.dataGrid.density`](../../packages/domains/payByLink/vue/src/PaymentLinksOverview/types.ts), not a global setting or a CSS selector |
| Tell the creation form that the overview opened it         | [`embeddedInOverview`](../../packages/domains/payByLink/vue/src/PaymentLinkCreation/types.ts), internal to Vue                                            |

If the SDK can derive the answer from its own state, do that instead of asking the host to keep two values in sync.

## Keep external props separate from Vue props

A prop needed by a Vue component does not automatically belong in the public constructor.

1. Define business inputs and callbacks in the framework-neutral domain `*Props` type. Reuse shared types such as `PaginationProps` rather than defining another pagination format.
2. Compose `*ExternalProps` from [`UIElementProps`](../../packages/shared/core/src/vue/types.ts) and the domain props. `UIElementProps` supplies `core`, `appearance` and `onContactSupport`. Use it alone if there are no domain inputs.
3. Derive `*ComponentProps` from the external type by omitting `core` and `appearance`. Add Vue-only fields here. Read shared runtime values through [`useCoreContext()`](../../packages/shared/core/src/vue/Context/useCoreContext.ts).

For example, [`PaymentLinkCreationComponentProps`](../../packages/domains/payByLink/vue/src/PaymentLinkCreation/types.ts) includes `embeddedInOverview`, but the [published `PaymentLinkCreationProps`](../../packages/domains/payByLink/publish/src/index.ts) does not. The [SDK type tests](../../packages/sdk/tests/types/props.types.ts) explicitly protect that distinction.

## Review the behaviour, not just the types

Changing when a callback fires can break an integration even when its TypeScript signature stays the same. If the SDK always opened details after calling `onRecordSelection`, the example above could open both the platform page and the SDK modal.

Before merging into `develop`, check:

- **Existing integrations.** What happens when the new option is omitted? Test the default and the opt-in behaviour. For selection, cover the host handling it and the host calling `showDetails()`.
- **Component lifecycle.** Can two instances use different options on the same page? Does [`update()`](../../packages/shared/core/src/vue/UIElement.ts) use the latest callback? Clean up listeners and pending work on unmount.
- **Reuse.** If the same view runs standalone and [inside another component](domains-and-subcomponents.md#embedding-a-subcomponent), exercise both paths.
- **Public contract.** Check the [published types](../../packages/sdk/tests/types/props.types.ts) and [tracked props](../../packages/shared/core/src/EventDispatcher/eventDispatcher/component-data-capabilities.ts). For a new export, follow the [registration checklist](domains-and-subcomponents.md#registration-checklist).
- **Upgrade impact.** [Choose the version bump](versioning-and-support.md#choosing-a-version-bump) and describe the change in the changeset from the integrator's perspective. If they must change their code, show how.
