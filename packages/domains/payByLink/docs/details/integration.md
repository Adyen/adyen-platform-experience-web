---
verified_against:
    v2: '859d89adf76432db28c49b888f6c910e8e3b15f4'
---

# Payment link details: integration guide

`PaymentLinkDetails` shows one payment link: its summary, link and shopper information, activity history, and the **Expire now** action. See the [README](../../README.md) for the other components.

## Exports

The [domain publish barrel](../../publish/src/index.ts) selects these exports, while the [SDK entry point](../../../../sdk/src/index.ts) exposes them publicly.

| Export                    | Kind  | Purpose                                                |
| ------------------------- | ----- | ------------------------------------------------------ |
| `PaymentLinkDetails`      | Class | Creates the standalone details component for one link. |
| `PaymentLinkDetailsProps` | Type  | Constructor options, including `core` and `id`.        |

The same component is rendered by the [Overview](../overview/integration.md) in a modal and by [Creation](../creation/integration.md) after a successful submit.

## Props

The public `PaymentLinkDetailsProps` combines [Vue external props](../../vue/src/PaymentLinkDetails/types.ts), [domain props](../../domain/src/PaymentLinkDetails/types.ts), and shared [UIElementProps](../../../../shared/core/src/vue/types.ts). Only `core` and `id` are required; all other props are optional.

| Prop               | Type              | Purpose                                                |
| ------------------ | ----------------- | ------------------------------------------------------ |
| `core`             | Core instance     | Required. Owns the session and shared runtime.         |
| `id`               | `string`          | Required. The payment link ID (`paymentLinkId`).       |
| `onContactSupport` | `() => void`      | Adds a contact-support action to non-retryable errors. |
| `appearance`       | Global appearance | Hide titles and similar shared settings.               |

## 1. Initialize Core

Create one Core instance as described in the shared [Core initialization guide](../../../../../docs/architecture/core.md#initialize-core). See [Auth session](../../../../../docs/architecture/auth-session.md) for session creation and refresh.

Reading a link needs the **Pay By Link Component: View** role. The **Expire now** action also needs `expirePayByLinkPaymentLink`, which comes with **Manage Links** (see the [README](../../README.md#roles-decide-what-each-component-can-do)).

## 2. Mount the component

```html
<div id="payment-link-details-container"></div>
```

```typescript
import { PaymentLinkDetails } from '@adyen/adyen-platform-experience-web';
import type { PaymentLinkDetailsProps } from '@adyen/adyen-platform-experience-web';
import '@adyen/adyen-platform-experience-web/adyen-platform-experience-web.css';

const options: PaymentLinkDetailsProps = {
    core,
    id: 'YOUR_PAYMENT_LINK_ID',
};

const paymentLinkDetails = new PaymentLinkDetails(options);
paymentLinkDetails.mount('#payment-link-details-container');
```

> **Note:** Be sure to also import the library styles.

- Use a real payment link ID, such as the `id` the Overview passes to `onRecordSelection`.
- Call `paymentLinkDetails.unmount()` when leaving the detail view.
- If you mount details separately, your host owns list refresh after an expiration; it does not get the Overview modal's refresh behavior.
