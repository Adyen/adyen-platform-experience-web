# Component states

How components render while loading, after an error, and when the session does not allow them.
For the element class, folder structure and prop types, see [domains and subcomponents](../../docs/architecture/domains-and-subcomponents.md).
For the full provider stack, see [Core](../../docs/architecture/core.md#from-mount-to-the-first-request).

## Availability gate

`UIElementProvider` wraps every component in `ComponentAvailabilityGate` (`packages/shared/core/src/vue/componentAvailability/ComponentAvailabilityGate.ts`), so elements do not wire it up themselves.
The gate keeps the component unmounted until it is known to be available, and renders the shared `ComponentShell` in the meantime:

| Config context state   | Gate renders                                                                |
| ---------------------- | --------------------------------------------------------------------------- |
| `permissionPending`    | shell `loading` state                                                       |
| `componentUnavailable` | shell `error` state (shared error message display, domain-specific message) |
| available              | the component itself                                                        |

- Because the component stays unmounted, it fires no requests it has no permission for. The session's `endpoints` object is empty until `/setup` resolves, so check that an endpoint exists before calling it.
- Titles belong to the components and only render once the gate has been crossed.
- `ConfigProvider` always renders its slot and only exposes these states. It never renders loading or error markup itself.

Only the mounted element passes through the gate. A subcomponent rendered inside another component must check its own endpoints; see [embedding a subcomponent](../../docs/architecture/domains-and-subcomponents.md#embedding-a-subcomponent).

## ComponentShell

`ComponentShell` (`packages/shared/core/src/vue/componentShell/ComponentShell.ts`) renders exactly one of the `loading`, `error` or `ready` states, so a change to any of them is made once for every flow.
Import it from `@integration-components/composables-vue`, which also exports `ErrorMessageDisplay`.

```vue
<ComponentShell :state="shellState" :error-info="errorInfo">
    <template #loading><MySkeleton /></template>
    <MyContent />
</ComponentShell>
```

- **Loading**: a centered `BentoLoadingIndicator` by default. Its wrapper carries `aria-busy`, since the spinner itself is `aria-hidden`. Fill the `#loading` slot to show a skeleton instead, as `PaymentLinkDetails` does with `PaymentLinkSkeleton`. Slot content lays itself out.
- **Error**: rendered with `ErrorMessageDisplay`. The shell has no text of its own, so pass `errorInfo`; without it, the error state renders nothing. Turn API errors into `errorInfo` with `createDomainErrorResolver` from `@integration-components/core`, as Reports does in [errors.ts](../../packages/domains/reports/domain/src/shared/errors.ts).
- **Box**: `UIElementProvider` already draws the border and padding around every component (`styles.container` in `UIElement.module.scss`), so the shell adds none.

## Dismissal

No component takes a dismiss callback, internally or publicly. A component rendered in a modal is closed only by the modal's own close control. In-component "Go back" buttons may only navigate between the component's own steps.
