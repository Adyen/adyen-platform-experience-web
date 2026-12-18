# Components and composables

[SDK coding standards](README.md)

Keep business rules in `domain/src` independent of Vue. In `vue/src`, use props for inputs and callbacks for actions. Read shared runtime values from Core rather than passing them down through every component.

For example, [ReportsOverview](../../packages/domains/reports/vue/src/ReportsOverview/components/ReportsOverview.vue) holds the selected filters. Its [useReportsList](../../packages/domains/reports/vue/src/ReportsOverview/composables/useReportsList.ts) composable reads the current endpoint through `useConfigContext()` and uses shared cursor pagination. It waits for both a selected account and an available endpoint instead of constructing a URL in the view.

## Implementation

### Where should this code live?

Look in [shared packages](../../packages/shared/) and compare similar flows in other domains before adding a helper. Keep a business rule in its domain. If two domains need the same behaviour, extract the common part into a shared package rather than [importing one domain from another](../../BOUNDARIES.md). Share a filter control, for example, without making every domain use the same date range.

Similar markup can hide different business rules. Share what should change together.

In review: [Reusing an empty state](https://github.com/Adyen/adyen-platform-experience-web/pull/1553#discussion_r4455963279), [duplicated eligibility logic](https://github.com/Adyen/adyen-platform-experience-web/pull/1663#discussion_r4693820183).

### Which values are valid?

Use the [generated API types](../../packages/shared/types/src/api/resources/) for responses. If a field becomes optional, decide what its absence means before adding a fallback or a non-null assertion. For a closed set of UI keys, use a union like [FinancingDetailItemKey](../../packages/domains/capital/vue/src/CapitalOffer/composables/useFinancingDetailItems.ts) rather than `string`.

A made-up default can turn a missing value into a valid-looking request.

In review: [Optional document codes](https://github.com/Adyen/adyen-platform-experience-web/pull/1710#discussion_r4945975707), [row identifiers](https://github.com/Adyen/adyen-platform-experience-web/pull/1637#discussion_r4617083461).

### Which combinations of region, contract and role are allowed?

When a rule depends on contract type, region or role, list the combinations that change the outcome. Test both sides of the condition. For a [regulatory notice](../../packages/domains/capital/vue/src/CapitalOffer/components/RegulatoryNotice/RegulatoryNotice.vue), check the same contract in two regions and two contracts in the same region. Reuse the decision wherever the notice appears.

A check for one dimension can accidentally show legal copy to everyone who shares it.

In review: [Contract and region](https://github.com/Adyen/adyen-platform-experience-web/pull/1637#discussion_r4625908559), [diverging conditions](https://github.com/Adyen/adyen-platform-experience-web/pull/1637#discussion_r4617004614).

## Public API

### What does the integrator call this?

Match the name, payload and timing of equivalent callbacks in other public components. Prefer `onSave` when the component already tells the caller what is being saved. Before forwarding a child's callback through an overview, identify what the host needs to do. Keep Vue-only wiring such as [embeddedInOverview](../../packages/domains/payByLink/vue/src/PaymentLinkCreation/types.ts) in `*ComponentProps`.

A callback exposed for internal coordination becomes an API that integrations can depend on.

In review: [Naming a save callback](https://github.com/Adyen/adyen-platform-experience-web/pull/1704#discussion_r4927519298), [exposing nested callbacks](https://github.com/Adyen/adyen-platform-experience-web/pull/1704#discussion_r4927625427).

### Can an integrator use the change?

Check that consumers can import the component and its public configuration and callback types from the [SDK entry point](../../packages/sdk/src/index.ts). Cover the constructor contract in the [SDK type tests](../../packages/sdk/tests/types/props.types.ts). Describe published changes in a changeset. For a breaking change, show the old and new usage, including removed fields and renamed translation keys.

A general instruction to rename a callback misses component-specific changes, such as [the payout payload's `balanceAccountId` becoming `id`](../../packages/tools/cli/skills/adyen-platform-experience-migrate-v2/references/payouts-overview.md).

In review: [Public configuration types](https://github.com/Adyen/adyen-platform-experience-web/pull/1508#discussion_r4271300203), [migration example](https://github.com/Adyen/adyen-platform-experience-web/pull/1589#discussion_r4549412161).

## Interactions and error handling

### What can interrupt a submission?

While a write is pending, prevent duplicate submissions and actions that would discard its result. Check close, refresh and account switching, not just the submit button. The [cash out modal](../../packages/domains/cashOut/vue/src/CashOutOverview/components/CashOutRequestModal/CashOutRequestModal.vue) guards the close handler as well as the visible controls. Refresh the account used for the request, which may differ from the overview's selection.

Cancelling a request in the browser does not mean the server cancelled the transaction.

In review: [Closing during submission](https://github.com/Adyen/adyen-platform-experience-web/pull/1629#discussion_r4613243757), [which account to refresh](https://github.com/Adyen/adyen-platform-experience-web/pull/1629#discussion_r4613447196).

### What will the user see?

Keep a successful empty result, an aborted request and a failed request distinguishable. Handle failures where the caller can offer a useful next step, or propagate them. If the UI changed optimistically, restore it or fetch the current state on failure. Keep unaffected actions available.

Returning `undefined` from every `catch` can make an unavailable list look empty and leave the user with no way to retry.

In review: [Swallowed API errors](https://github.com/Adyen/adyen-platform-experience-web/pull/1235#discussion_r3394524051), [aborted requests](https://github.com/Adyen/adyen-platform-experience-web/pull/1670#discussion_r4709472962).

### What if the host callback throws?

Keep the API request's error handling separate from calls to integrator code. Record the outcome and guarantee required cleanup even if a callback throws. Leave the callback error observable to the host. Test a successful save with a throwing callback: the SDK should still show success and must not call the API failure callback.

Asking a user to retry a successful operation can submit it twice.

In review: [Observable callback errors](https://github.com/Adyen/adyen-platform-experience-web/pull/1704#discussion_r4927820321), [completion order](https://github.com/Adyen/adyen-platform-experience-web/pull/1704#discussion_r4927933076).

### When should analytics events fire?

Emit one event per occurrence, not per render or intermediate keystroke. Check both standalone and embedded flows. For example, [cash out load tracking](../../packages/domains/cashOut/vue/src/shared/composables/useCashOutLoadAnalytics.ts) skips a second landing event in the modal but still reports the modal's own loading failures. An analytics failure must not prevent the component from mounting.

Disabling all tracking to fix a duplicate landing also hides genuine failures.

In review: [Modal events](https://github.com/Adyen/adyen-platform-experience-web/pull/1670#discussion_r4708952785), [analytics during mount](https://github.com/Adyen/adyen-platform-experience-web/pull/1532#discussion_r4391190014).
