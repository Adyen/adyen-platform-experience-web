# Payment links overview: integration guide

`PaymentLinksOverview` lists a store's payment links in two tabs (**Active** and **Inactive**), with filters, cursor pagination, and modals for details, creation, and settings. See the [README](../../README.md) for the other components.

## Exports

The [domain publish barrel](../../publish/src/index.ts) selects these exports, while the [SDK entry point](../../../../sdk/src/index.ts) exposes them publicly.

| Export                      | Kind  | Purpose                                                  |
| --------------------------- | ----- | -------------------------------------------------------- |
| `PaymentLinksOverview`      | Class | Creates the list component with its built-in modals.     |
| `PaymentLinksOverviewProps` | Type  | Constructor options, including `core` (see props below). |

## Props

| Prop                | Type                                        | Purpose                                                                                                           |
| ------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `core`              | Core instance                               | Required. Owns the session and shared runtime.                                                                    |
| `storeIds`          | `string \| string[]`                        | Restricts the stores shown and queried. See [store scoping](behaviors.md#store-scoping-controls-what-is-queried). |
| `pagination`        | `{ defaultLimit?, disableLimitSelection? }` | Page size. Limits are `10`, `20`, `30`, `40`, `50`.                                                               |
| `onRecordSelection` | `({ id, showDetails }) => void`             | Intercepts row clicks. `id` is the `paymentLinkId`.                                                               |
| `onContactSupport`  | `() => void`                                | Adds a contact-support action to errors and to the creation form's misconfiguration alert.                        |
| `appearance`        | Global and data-grid appearance             | Hide titles, density, and similar shared settings.                                                                |

> **Note:** The component also reads a `paymentLinkCreation` prop (`{ onCreate?, fieldsConfig? }`) and forwards it to the creation modal. It exists only on the internal `PaymentLinksOverviewComponentProps` type, so it is **not** part of the public `PaymentLinksOverviewProps`. Stories and integration tests use it. Do not document it for integrators, and check the [v2 migration notes](../../../../tools/cli/skills/adyen-platform-experience-migrate-v2/references/payment-links-overview.md) before changing it.

## 1. Initialize Core

Core owns the session and shared runtime for all components. Initialize it once:

```typescript
import { AdyenPlatformExperience } from '@adyen/adyen-platform-experience-web';
import type { SessionObject } from '@adyen/adyen-platform-experience-web';

async function createSession(signal: AbortSignal): Promise<SessionObject> {
    const response = await fetch('{YOUR_SESSION_ENDPOINT}', { signal });
    if (!response.ok) throw new Error('Unable to create session');
    return response.json();
}

const core = await AdyenPlatformExperience({
    onSessionCreate: createSession,
    environment: 'test',
});
```

`{YOUR_SESSION_ENDPOINT}` is an endpoint that you must implement in your own backend. It must authenticate and authorize the current user, create an Adyen session, and return the session object (`id` and `token`). Core can call `onSessionCreate` again to refresh the session.

> **Note:** Never put an Adyen API key in frontend code.

The session needs the Pay by Link roles listed in the [README](../../README.md#roles-decide-what-each-component-can-do). View alone gives a read-only list; the Create and Settings buttons appear only when the session also exposes their endpoints.

## 2. Mount the component

```html
<div id="payment-links-overview-container"></div>
```

```typescript
import { PaymentLinksOverview } from '@adyen/adyen-platform-experience-web';
import '@adyen/adyen-platform-experience-web/adyen-platform-experience-web.css';

const paymentLinksOverview = new PaymentLinksOverview({ core });
paymentLinksOverview.mount('#payment-links-overview-container');
```

> **Note:** Be sure to also import the library styles.

Call `paymentLinksOverview.unmount()` when the host view is removed.

## 3. Scope stores, page size, and row clicks

```typescript
import type { PaymentLinksOverviewProps } from '@adyen/adyen-platform-experience-web';

const overviewOptions: PaymentLinksOverviewProps = {
    core,
    storeIds: ['STORE_NY_001', 'STORE_SF_001'],
    pagination: { defaultLimit: 20, disableLimitSelection: true },
    onRecordSelection: ({ id, showDetails }) => {
        // Route to your own page using `id`, or call `showDetails()` to open the built-in modal.
        showDetails();
    },
};
```

**Providing `onRecordSelection` intercepts automatic modal opening.** Route to your own detail view with `id` (mount [`PaymentLinkDetails`](../detail/integration.md) there), or call `showDetails()` to keep the built-in modal.
