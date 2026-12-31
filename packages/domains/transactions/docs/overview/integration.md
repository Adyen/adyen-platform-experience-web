---
verified_against:
    v2: 'f753d2da7bb0deca08e2cec218780aa7bf5f0ddc'
---

# Transactions overview: integration guide

`TransactionsOverview` shows a filtered transaction list with balances, export, and insights, and opens details in a modal. See the [README](../../README.md) for roles and domain-wide behaviors.

## Exports

The [domain publish barrel](../../publish/src/index.ts) selects these exports, while the [SDK entry point](../../../../sdk/src/index.ts) exposes them publicly.

| Export                              | Kind  | Purpose                                                                  |
| ----------------------------------- | ----- | ------------------------------------------------------------------------ |
| `TransactionsOverview`              | Class | Creates the transactions list component with its built-in details modal. |
| `TransactionsOverviewProps`         | Type  | `TransactionsOverview` constructor options.                              |
| `TransactionsDataGridCustomization` | Type  | Custom data fields and retrieve callback for the transactions list.      |

## Props

The public `TransactionsOverviewProps` combines [Vue external props](../../vue/src/TransactionsOverview/types.ts), [domain props](../../domain/src/TransactionsOverview/types.ts), and shared [UIElementProps](../../../../shared/core/src/vue/types.ts). Only `core` is required; all other props are optional.

| Prop                | Type                                        | Purpose                                                                                                                      |
| ------------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `core`              | Core instance                               | Required. Owns the session and shared runtime.                                                                               |
| `pagination`        | `{ defaultLimit?, disableLimitSelection? }` | Sets page size and whether users can change it. Limits are `10`, `20`, `30`, `40`, and `50`; the default is `10`.            |
| `onRecordSelection` | `({ id, showDetails }) => void`             | Intercepts automatic modal opening. `id` is the transaction ID; call `showDetails()` to open the built-in modal.             |
| `dataCustomization` | `{ dataGrid?, details? }`                   | Uses `TransactionsDataGridCustomization` for the table and `TransactionDetailsCustomization` for the built-in details modal. |
| `onContactSupport`  | `() => void`                                | Adds contact-support actions to supported list and details error states.                                                     |
| `appearance`        | Global and data-grid appearance             | Configures shared appearance, including titles and table density.                                                            |

## 1. Initialize Core

Initialize a shared `core` instance as described in [Core initialization](../../../../../docs/architecture/core.md#initialize-core). See [Auth session](../../../../../docs/architecture/auth-session.md) for session creation and refresh behavior.

> **Note:** Your session endpoint must authenticate and authorize the current user before creating an Adyen session. Never put an Adyen API key in frontend code.

The session and API credential need the **Transactions Overview Component: View** role. Add **Transactions Overview Component: Manage Refunds** to allow refunds from the built-in details modal (see the [README](../../README.md#roles-decide-what-each-component-can-do)). See the [public documentation](https://docs.adyen.com/platforms/components-overview/after-payment/transactions-component) for more information about creating session tokens.

## 2. Mount the component

Create a stable mount target in the host page:

```html
<div id="transactions-overview-container"></div>
```

Then construct and mount the overview component with the Core instance.

```typescript
import { TransactionsOverview } from '@adyen/adyen-platform-experience-web';
import '@adyen/adyen-platform-experience-web/adyen-platform-experience-web.css';

const transactionsOverview = new TransactionsOverview({ core });
transactionsOverview.mount('#transactions-overview-container');
```

> **Note:** Be sure to also import the library styles.

Call `transactionsOverview.unmount()` when the host view is removed. In framework applications, mount only after the target exists and keep it stable for the instance's lifetime.

By default, selecting a transaction opens the details in a modal, so no separate `TransactionDetails` instance is needed. If you want more control over this behavior, provide `onRecordSelection` on the overview options:

```typescript
import type { TransactionsOverviewProps } from '@adyen/adyen-platform-experience-web';

const overviewOptions: TransactionsOverviewProps = {
    core,
    onRecordSelection: ({ id, showDetails }) => {
        // Route to your own transaction page using `id`, or call
        // `showDetails()` to open the built-in modal.
        showDetails();
    },
};
```

**Providing this callback intercepts automatic modal opening.** Route to your own detail view using `id`, or call `showDetails()` to keep the built-in modal.

## 3. Configure pagination and data

Replace the minimal construction with an options object:

```typescript
import { TransactionsOverview } from '@adyen/adyen-platform-experience-web';
import type { TransactionsDataGridCustomization, TransactionsOverviewProps } from '@adyen/adyen-platform-experience-web';

const dataGrid: TransactionsDataGridCustomization = {
    fields: [{ key: 'paymentMethod', visibility: 'hidden' }],
};

const overviewOptions: TransactionsOverviewProps = {
    core,
    pagination: {
        defaultLimit: 20,
        disableLimitSelection: true,
    },
    dataCustomization: { dataGrid },
};

const transactionsOverview = new TransactionsOverview(overviewOptions);
transactionsOverview.mount('#transactions-overview-container');
```

Use `dataCustomization.details` to customize the built-in modal, as shown in the [details integration guide](../details/integration.md#3-customize-detail-fields). Neither customization option changes the transaction filters sent to the API.
