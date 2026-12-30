---
verified_against:
    v2: '859d89adf76432db28c49b888f6c910e8e3b15f4'
---

# Disputes overview: integration guide

`DisputesOverview` shows a filtered dispute list and opens management in a modal. See the [README](../../README.md) for roles and domain-wide behaviors.

## Exports

The [domain publish barrel](../../publish/src/index.ts) selects these exports, while the [SDK entry point](../../../../sdk/src/index.ts) exposes them publicly.

| Export                          | Kind  | Purpose                                                                 |
| ------------------------------- | ----- | ----------------------------------------------------------------------- |
| `DisputesOverview`              | Class | Creates the disputes list component with its built-in management modal. |
| `DisputesOverviewProps`         | Type  | `DisputesOverview` constructor options.                                 |
| `DisputesOverviewTabsConfig`    | Type  | Configuration for the disputes list tabs (e.g. hidden tabs).            |
| `DisputesDataGridCustomization` | Type  | Custom data fields and retrieve callback for the disputes list.         |

## Props

The public `DisputesOverviewProps` combines [Vue external props](../../vue/src/DisputesOverview/types.ts), [domain props](../../domain/src/DisputesOverview/types.ts), and shared [UIElementProps](../../../../shared/core/src/vue/types.ts). Only `core` is required; all other props are optional.

| Prop                | Type                                        | Purpose                                                                                                                 |
| ------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `core`              | Core instance                               | Required. Owns the session and shared runtime.                                                                          |
| `pagination`        | `{ defaultLimit?, disableLimitSelection? }` | Sets page size and whether users can change it. Limits are `10` and `20`.                                               |
| `onRecordSelection` | `({ id, showDetails }) => void`             | Intercepts automatic modal opening. `id` is the dispute PSP reference; call `showDetails()` to open the built-in modal. |
| `tabs`              | `DisputesOverviewTabsConfig`                | Hides status-group tabs via `hidden`. Hiding every tab is ignored.                                                      |
| `dataCustomization` | `{ dataGrid?, details? }`                   | Uses `DisputesDataGridCustomization` for the table and `DisputeDetailsCustomization` for the built-in management modal. |
| `onContactSupport`  | `() => void`                                | Adds contact-support actions to supported table and management error states.                                            |
| `appearance`        | Global and data-grid appearance             | Configures shared appearance, including titles and table density.                                                       |

## 1. Initialize Core

Initialize a shared `core` instance as described in [Core initialization](../../../../../docs/architecture/core.md#initialize-core). See [Auth session](../../../../../docs/architecture/auth-session.md) for session creation and refresh behavior.

> **Note:** Your session endpoint must authenticate and authorize the current user before creating an Adyen session. Never put an Adyen API key in frontend code.

The session and API credential need the **Disputes Component: Manage** role. See the [public documentation](https://docs.adyen.com/platforms/components-overview/after-payment/disputes-component#create-token) for more information about creating session tokens.

> **Note:** A role alone does not make every dispute actionable.

## 2. Mount the component

Create a stable mount target in the host page:

```html
<div id="disputes-overview-container"></div>
```

Then construct and mount the overview component with the Core instance.

```typescript
import { DisputesOverview } from '@adyen/adyen-platform-experience-web';
import '@adyen/adyen-platform-experience-web/adyen-platform-experience-web.css';

const disputesOverview = new DisputesOverview({ core });
disputesOverview.mount('#disputes-overview-container');
```

> **Note:** Be sure to also import the library styles.

Call `disputesOverview.unmount()` when the host view is removed. In framework applications, mount only after the target exists and keep it stable for the instance's lifetime.

By default, selecting a dispute opens the management flow in a modal, so no separate `DisputeManagement` instance is needed. If you want more control over this behavior, provide `onRecordSelection` on the overview options:

```typescript
import type { DisputesOverviewProps } from '@adyen/adyen-platform-experience-web';

const overviewOptions: DisputesOverviewProps = {
    core,
    onRecordSelection: ({ id, showDetails }) => {
        // Route to your own dispute page using `id`, or call
        // `showDetails()` to open the built-in modal.
        showDetails();
    },
};
```

**Providing this callback intercepts automatic modal opening.** Route to your own detail view using `id`, or call `showDetails()` to keep the built-in modal.

## 3. Configure tabs, pagination, and data

Replace the minimal construction with an options object:

```typescript
import { DisputesOverview } from '@adyen/adyen-platform-experience-web';
import type { DisputesDataGridCustomization, DisputesOverviewProps } from '@adyen/adyen-platform-experience-web';

const dataGrid: DisputesDataGridCustomization = {
    fields: [{ key: 'disputeReason', visibility: 'hidden' }],
};

const overviewOptions: DisputesOverviewProps = {
    core,
    pagination: {
        defaultLimit: 20,
        disableLimitSelection: true,
    },
    tabs: { hidden: ['FRAUD_ALERTS'] },
    dataCustomization: { dataGrid },
};

const disputesOverview = new DisputesOverview(overviewOptions);
disputesOverview.mount('#disputes-overview-container');
```

Tab identifiers are `CHARGEBACKS`, `FRAUD_ALERTS`, and `ONGOING_AND_CLOSED`.
