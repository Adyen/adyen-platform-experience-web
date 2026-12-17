# src/components/ — Component Architecture

## Package Identity

All UI components for the library. Split into **external** (public API, consumed by integrators)
and **internal** (reusable UI primitives shared across external components).

## Architecture: Render Chain

External components follow a strict layered architecture:

```
BaseElement → UIElement → {Name}Element → Container → Presentational
```

### 1. BaseElement (`external/BaseElement.ts`)

Abstract base class. Handles mount/unmount/update lifecycle on real DOM nodes.
All external components inherit from this. Provides `mount(domNode)`, `unmount()`, `update(props)`.

### 2. UIElement (`external/UIElement/UIElement.tsx`)

Extends `BaseElement`. Wraps component output in the **provider stack**:

```
ConfigProvider → CoreProvider → EventDispatcherProvider → <section> → componentToRender()
```

Provides session, i18n, CDN assets, analytics, and error handling to all descendants.

### 3. {Name}Element (`external/{Name}/{Name}Element.tsx`)

Concrete element class. Sets `static type` and assigns `componentToRender`.
Example: `CapitalOverviewElement`, `TransactionsOverviewElement`.

```tsx
// ✅ Pattern: see src/components/external/CapitalOverview/CapitalOverviewElement.tsx
export class CapitalOverviewElement extends UIElement<CapitalOverviewProps> {
    public static type: ExternalComponentType = 'capitalOverview';
    constructor(props) {
        super(props);
        this.componentToRender = () => <CapitalOverview {...this.props} />;
    }
}
```

**Component availability:** `UIElementProvider` wraps every component's slot in `ComponentAvailabilityGate`
(`core/src/vue/componentAvailability/`), so no Element wires it up itself. The gate keeps the component
unmounted until it is known to be available, and renders the shared `ComponentShell` in the meantime:

| Config context state | Gate renders |
|----------------------|--------------|
| `permissionPending` | shell `loading` state |
| `componentUnavailable` | shell `error` state (shared error message display, domain-specific message) |
| available | the component itself |

Titles belong to the components and only render once the gate has been crossed. Because the component stays
unmounted, it fires no requests it has no permission for; the session's `endpoints` object is empty until
`/setup` resolves, and every call site guards with `isFunction`. `ConfigProvider` always renders its slot
and only exposes these states — it never renders loading or error markup itself.

**`ComponentShell`** (`core/src/vue/componentShell/`, re-exported from `@integration-components/composables-vue`
together with `ErrorMessageDisplay` and `getErrorMessage`) owns the loading / error / content states, so
a change to any of them is made once for every flow. The loading state renders a centered `BentoLoadingIndicator`
(its wrapper carries `aria-busy`, since the spinner itself is `aria-hidden`), unless the component fills the
`#loading` slot with its own placeholder — `PaymentLinkDetails` passes `PaymentLinkSkeleton` that way, and slot
content is left to lay itself out. Errors go through the shared `ErrorMessageDisplay`, rendered flush inside
the component box. That box is the scoped `styles.container` class in `UIElementProvider`
(`UIElement.module.scss`), which already draws the border and padding around every component, so the shell
adds no box of its own.

### 4. Container Components

Fetch data, manage state, wire up hooks. Pass data down to presentational components.
Located in `external/{Name}/components/{Name}Container/` or similar.

### 5. Presentational Components

Pure rendering. Receive data via props, no direct data fetching.
Built from internal UI primitives (`Button`, `DataGrid`, `Modal`, etc.).

## Prop Type Composition

Keep the domain and Vue layers structurally consistent:

```typescript
// domain/src/TransactionsOverview/types.ts
export interface TransactionsOverviewProps extends PaginationProps {
    dataCustomization?: TransactionsDataGridCustomization;
}

// vue/src/TransactionsOverview/types.ts
export type TransactionsOverviewExternalProps = UIElementProps<TransactionsOverviewAppearance> & TransactionsOverviewProps;
export type TransactionsOverviewComponentProps = Omit<TransactionsOverviewExternalProps, 'core' | 'appearance'>;
```

- Domain `*Props` types are reusable, framework-neutral fragments.
- Vue `*ExternalProps` types compose `UIElementProps` with the domain fragment and define the element constructor contract.
- Vue `*ComponentProps` types derive the runtime component shape from `*ExternalProps`; containers and components use these types rather than redeclaring fields.
- Shared prop fragments live in `packages/shared/types/src/`.
- Components with no domain-specific fields use `UIElementProps` directly; do not add an empty props interface.

## External Components

Each lives in `src/components/external/{Name}/` with this structure:

```
{Name}/
├── {Name}Element.tsx      # Element class (extends UIElement)
├── components/            # Container + presentational components
├── hooks/                 # Component-specific hooks (colocated)
├── constants.ts           # CSS class names + analytics constants
├── types.ts               # Component-specific types
└── index.ts               # Public exports
```

The current set of external components is defined in `ExternalComponentType`
in `src/components/types.ts`.

## Internal Components

Reusable UI primitives in `src/components/internal/`. Each has its own directory.
**Full index with usage examples**: [internal-components.md](internal-components.md)

```
{Component}/
├── {Component}.tsx        # Component implementation
├── {Component}.scss       # Styles (BEM with adyen-pe- prefix)
├── constants.ts           # CSS class name constants
└── types.ts               # Props/types
```

## CSS Class Naming

All classes use `adyen-pe-` prefix with BEM-like structure:

```typescript
// ✅ Pattern: object map in constants.ts
// See: src/components/external/CapitalOverview/constants.ts
export const CLASS_NAMES = {
    base: 'adyen-pe-component-name',
    title: 'adyen-pe-component-name__title',
    active: 'adyen-pe-component-name--active',
};
```

- **Block**: `adyen-pe-{component}` (e.g., `adyen-pe-capital-overview`)
- **Element**: `adyen-pe-{component}__{element}` (e.g., `adyen-pe-capital-overview__title`)
- **Modifier**: `adyen-pe-{component}--{modifier}` (e.g., `adyen-pe-button--primary`)
- Define class names in colocated `constants.ts` files and import them — avoid repeating string literals inline
- Use `cx()` from `classnames` for conditional class application

## Common Gotchas

- **No raw strings in JSX**: Use `i18n.get()` for all text — see [i18n patterns](i18n.md)
- **Provider access**: Use `useCoreContext()` for i18n, assets, error handling — not direct imports
- **Form components**: Extend `FormElement` (see `external/FormElement.tsx`) for submit/validation lifecycle
- **Dismissal**: No component takes a dismiss callback, internally or publicly. A component rendered in a modal is closed only by the modal's own close control; in-component "Go back" buttons may only navigate between the component's own steps.
- **New external component?** Add its type to `ExternalComponentType` in `packages/shared/types/src/components.ts`, export it through the domain's `publish/src/index.ts` and `packages/sdk/src/index.ts`, and review the [component demo checklist](../../docs/architecture/component-demos.md).

## JIT Find Commands

```bash
rg -n "export class.*Element" src/components/external/       # Element classes
rg -n "componentToRender" src/components/external/            # Render entry points
fd "constants.ts" src/components/                              # CSS class definitions
fd "types.ts" src/components/                                  # Type definitions
```
