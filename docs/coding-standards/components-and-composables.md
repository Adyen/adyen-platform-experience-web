---
verified_against:
    v2: 'eca1d12a43082c2e7ff6f5ffdf15e2474afa7090'
---

# Components and composables

[SDK coding standards](README.md)

- Keep business rules in `domain/src` independent of Vue.
- In `vue/src`, use props for inputs and callbacks for actions.
- Read shared runtime values from Core rather than passing them down through every component.

For example, [ReportsOverview](../../packages/domains/reports/vue/src/ReportsOverview/components/ReportsOverview.vue) holds the selected filters. Its [useReportsList](../../packages/domains/reports/vue/src/ReportsOverview/composables/useReportsList.ts) composable reads the current endpoint through `useConfigContext()` and uses shared cursor pagination. It waits for both a selected account and an available endpoint instead of constructing a URL in the view.

## Implementation

### Where should this code live?

- Look in [shared packages](../../packages/shared/) and compare similar flows in other domains before adding a helper.
- Keep domain-specific rules local. If two domains need the same behaviour, extract it into a shared package rather than [importing one domain from another](../../BOUNDARIES.md).
- Share what should change together. Two domains can share a filter control without using the same default date range.

In review: [Reusing an empty state](https://github.com/Adyen/adyen-platform-experience-web/pull/1553#discussion_r4455963279), [duplicated eligibility logic](https://github.com/Adyen/adyen-platform-experience-web/pull/1663#discussion_r4693820183).

### Which values are valid?

- Use the [generated API types](../../packages/shared/types/src/api/resources/) for responses.
- Decide what a missing field means before adding a fallback or a non-null assertion. A made-up default can turn a missing value into a valid-looking request.
- For a closed set of UI keys, use a union like [FinancingDetailItemKey](../../packages/domains/capital/vue/src/CapitalOffer/composables/useFinancingDetailItems.ts) rather than `string`.

In review: [Optional document codes](https://github.com/Adyen/adyen-platform-experience-web/pull/1710#discussion_r4945975707), [row identifiers](https://github.com/Adyen/adyen-platform-experience-web/pull/1637#discussion_r4617083461).

### Which combinations of region, contract and role are allowed?

- List the combinations of contract type, region and role that change the outcome.
- Test both sides of the condition. For a [regulatory notice](../../packages/domains/capital/vue/src/CapitalOffer/components/RegulatoryNotice/RegulatoryNotice.vue), check the same contract in two regions and two contracts in the same region.
- Reuse the same eligibility check wherever the notice appears.

In review: [Contract and region](https://github.com/Adyen/adyen-platform-experience-web/pull/1637#discussion_r4625908559), [diverging conditions](https://github.com/Adyen/adyen-platform-experience-web/pull/1637#discussion_r4617004614).

## Public API

### What does the integrator call this?

- Match the name, payload and timing of equivalent callbacks in other public components. Prefer `onSave` when the component already tells the caller what is being saved.
- Before forwarding a child's callback through an overview, identify what the host needs to do. Once public, the callback becomes part of the integration contract.
- Keep Vue-only wiring such as [embeddedInOverview](../../packages/domains/payByLink/vue/src/PaymentLinkCreation/types.ts) in `*ComponentProps`.

In review: [Naming a save callback](https://github.com/Adyen/adyen-platform-experience-web/pull/1704#discussion_r4927519298), [exposing nested callbacks](https://github.com/Adyen/adyen-platform-experience-web/pull/1704#discussion_r4927625427).

### Can an integrator use the change?

- Check that consumers can import the component and its public configuration and callback types from the [SDK entry point](../../packages/sdk/src/index.ts).
- Cover the constructor contract in the [SDK type tests](../../packages/sdk/tests/types/props.types.ts).
- Describe published changes in a changeset.
- For a breaking change, show the old and new usage. Call out removed fields, renamed translation keys and component-specific changes such as [the payout payload's `balanceAccountId` becoming `id`](../../packages/tools/cli/skills/adyen-platform-experience-migrate-v2/references/payouts-overview.md).

In review: [Public configuration types](https://github.com/Adyen/adyen-platform-experience-web/pull/1508#discussion_r4271300203), [migration example](https://github.com/Adyen/adyen-platform-experience-web/pull/1589#discussion_r4549412161).

## Interactions and error handling

### Should a hidden form step keep its state?

- Use `v-show` when users should be able to return to unfinished inputs that only the step holds. It hides the step without unmounting it.
- Use `v-if` when the step should not mount until its data is available, or when leaving it should reset its local state.

[CapitalOffer](../../packages/domains/capital/vue/src/CapitalOffer/components/CapitalOffer/CapitalOffer.vue) keeps the selection step mounted with `v-show` but waits for `createdOffer` before mounting the summary with `v-if`.

### What can interrupt a submission?

- Prevent duplicate submissions while a write is pending.
- Check whether closing, refreshing or switching accounts could discard the result. Cancelling a browser request does not mean the server cancelled the transaction.
- Guard event handlers as well as visible controls, as in the [cash out modal](../../packages/domains/cashOut/vue/src/CashOutOverview/components/CashOutRequestModal/CashOutRequestModal.vue).
- Refresh the account used for the request, which may differ from the overview's selection.

In review: [Closing during submission](https://github.com/Adyen/adyen-platform-experience-web/pull/1629#discussion_r4613243757), [which account to refresh](https://github.com/Adyen/adyen-platform-experience-web/pull/1629#discussion_r4613447196).

### What will the user see?

- Distinguish an empty result from an aborted or failed request. Returning `undefined` from every `catch` can make an unavailable list look empty.
- Handle failures where the caller can offer a useful next step, or propagate them. Keep unaffected actions available.
- If the UI changed optimistically, restore it or fetch the current state on failure.

In review: [Swallowed API errors](https://github.com/Adyen/adyen-platform-experience-web/pull/1235#discussion_r3394524051), [aborted requests](https://github.com/Adyen/adyen-platform-experience-web/pull/1670#discussion_r4709472962).

### What if the host callback throws?

- Keep the API request's error handling separate from calls to integrator code. Let the host observe errors from its callbacks.
- Record the request outcome and complete any required cleanup even if a callback throws.
- Test a successful save with a throwing callback. The SDK should still show success and must not call the API failure callback. Asking the user to retry could submit the operation twice.

In review: [Observable callback errors](https://github.com/Adyen/adyen-platform-experience-web/pull/1704#discussion_r4927820321), [completion order](https://github.com/Adyen/adyen-platform-experience-web/pull/1704#discussion_r4927933076).

### When should analytics events fire?

- Emit one event per occurrence, not per render or intermediate keystroke.
- Check both standalone and embedded flows. For example, [cash out load tracking](../../packages/domains/cashOut/vue/src/shared/composables/useCashOutLoadAnalytics.ts) skips a second landing event in the modal but still reports the modal's own loading failures.
- Keep the component usable even if analytics fails during mounting.

In review: [Modal events](https://github.com/Adyen/adyen-platform-experience-web/pull/1670#discussion_r4708952785), [analytics during mount](https://github.com/Adyen/adyen-platform-experience-web/pull/1532#discussion_r4391190014).
