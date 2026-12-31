---
verified_against:
    v2: 'f753d2da7bb0deca08e2cec218780aa7bf5f0ddc'
---

# Transactions details: integration guide

`TransactionDetails` shows one transaction's details and its refund flow. See the [README](../../README.md) for roles and domain-wide behaviors.

## Exports

The [domain publish barrel](../../publish/src/index.ts) selects these exports, while the [SDK entry point](../../../../sdk/src/index.ts) exposes them publicly.

| Export                            | Kind  | Purpose                                                                      |
| --------------------------------- | ----- | ---------------------------------------------------------------------------- |
| `TransactionDetails`              | Class | Creates a standalone details component for a transaction.                    |
| `TransactionDetailsProps`         | Type  | `TransactionDetails` constructor options.                                    |
| `TransactionDetailsCustomization` | Type  | Custom data fields and retrieve callback for a single transaction's details. |

The same component is opened by the [Overview](../overview/integration.md) in a modal, so you only need a separate instance to show a transaction on your own page.

## Props

The public `TransactionDetailsProps` combines [Vue external props](../../vue/src/TransactionDetails/types.ts), [domain props](../../domain/src/TransactionDetails/types.ts), and shared [UIElementProps](../../../../shared/core/src/vue/types.ts). Only `core` and `id` are required; all other props are optional.

| Prop                | Type                                            | Purpose                                                              |
| ------------------- | ----------------------------------------------- | -------------------------------------------------------------------- |
| `core`              | Core instance                                   | Required. Owns the session and shared runtime.                       |
| `id`                | `string`                                        | Required. The transaction ID, not a payment or refund PSP reference. |
| `dataCustomization` | `{ details?: TransactionDetailsCustomization }` | Configures detail fields and the custom-data retrieval callback.     |
| `onContactSupport`  | `() => void`                                    | Adds a contact-support action to supported error states.             |
| `appearance`        | Global appearance                               | Configures shared appearance, including title visibility.            |

Refund eligibility and amounts come from the API response, not constructor options. There is no public refund callback.

## 1. Initialize Core

Initialize a shared `core` instance as described in [Core initialization](../../../../../docs/architecture/core.md#initialize-core). See [Auth session](../../../../../docs/architecture/auth-session.md) for session creation and refresh behavior.

> **Note:** Your session endpoint must authenticate and authorize the current user before creating an Adyen session. Never put an Adyen API key in frontend code.

The session and API credential need the **Transactions Overview Component: View** role, and **Transactions Overview Component: Manage Refunds** for refunds (see the [README](../../README.md#roles-decide-what-each-component-can-do)). See the [public documentation](https://docs.adyen.com/platforms/components-overview/after-payment/transactions-component) for more information about creating session tokens.

> **Note:** A role alone does not make every transaction refundable. See [refund eligibility](behaviors.md#refund-capability-and-eligibility-are-separate).

## 2. Mount the component

Create a mount target such as `<div id="transaction-details-container"></div>` and mount the component with the transaction ID:

```typescript
import { TransactionDetails } from '@adyen/adyen-platform-experience-web';
import '@adyen/adyen-platform-experience-web/adyen-platform-experience-web.css';

const transactionDetails = new TransactionDetails({ core, id: transactionId });
transactionDetails.mount('#transaction-details-container');
```

> **Note:** Be sure to also import the library styles.

- Use the transaction ID from a transaction record or the overview's `onRecordSelection` payload, not a PSP reference.
- Do not mount a second instance into the overview's modal; the overview already renders its own.
- Call `transactionDetails.unmount()` when leaving the detail view.

## 3. Customize detail fields

Replace the minimal construction with an options object:

```typescript
import { TransactionDetails } from '@adyen/adyen-platform-experience-web';
import type { TransactionDetailsCustomization, TransactionDetailsProps } from '@adyen/adyen-platform-experience-web';

const details: TransactionDetailsCustomization = {
    fields: [{ key: 'merchantReference', visibility: 'hidden' }],
};

const detailsOptions: TransactionDetailsProps = {
    core,
    id: transactionId,
    dataCustomization: { details },
};

const transactionDetails = new TransactionDetails(detailsOptions);
transactionDetails.mount('#transaction-details-container');
```

`details.onDataRetrieve` receives one transaction, unlike the list callback, which receives an array. Custom values cannot replace reserved transaction fields; see [customization behaviors](behaviors.md#custom-fields-do-not-replace-reserved-transaction-data).
