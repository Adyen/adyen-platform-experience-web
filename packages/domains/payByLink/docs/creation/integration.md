---
verified_against:
    v2: '859d89adf76432db28c49b888f6c910e8e3b15f4'
---

# Payment link creation: integration guide

`PaymentLinkCreation` is a step-by-step form (store, payment, customer, summary) that creates one payment link for one store. See the [README](../../README.md) for the other components.

## Exports

The [domain publish barrel](../../publish/src/index.ts) selects these exports, while the [SDK entry point](../../../../sdk/src/index.ts) exposes them publicly.

| Export                     | Kind  | Purpose                                                                |
| -------------------------- | ----- | ---------------------------------------------------------------------- |
| `PaymentLinkCreation`      | Class | Creates the standalone creation form.                                  |
| `PaymentLinkCreationProps` | Type  | Constructor options, including `core`, `fieldsConfig`, and `onCreate`. |

The same form is also opened from the [Overview](../overview/integration.md) in a modal.

## Props

The public `PaymentLinkCreationProps` combines [Vue external props](../../vue/src/PaymentLinkCreation/types.ts), [domain props](../../domain/src/PaymentLinkCreation/types.ts), and shared [UIElementProps](../../../../shared/core/src/vue/types.ts). Only `core` is required; all other props are optional.

| Prop               | Type                                                   | Purpose                                                                                                 |
| ------------------ | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `core`             | Core instance                                          | Required. Owns the session and shared runtime.                                                          |
| `storeIds`         | `string \| string[]`                                   | Restricts the stores the user can pick from.                                                            |
| `fieldsConfig`     | `{ data?, visibility? }`                               | Prefills values and hides or locks fields. See [field configuration](behaviors.md#field-configuration). |
| `onCreate`         | `(paymentLink: PaymentLinkCreationFormValues) => void` | Called once per successful creation.                                                                    |
| `onContactSupport` | `() => void`                                           | Adds a contact-support action to submit errors and the misconfiguration alert.                          |
| `appearance`       | Global appearance                                      | Hide titles and similar shared settings.                                                                |

> **Note:** The public callback type declares only the form values, although the runtime payload also includes the created link. See the [callback payload mismatch](architecture.md#callback-payload-mismatch) before accessing that extra data.

## 1. Initialize Core

Create one Core instance as described in the shared [Core initialization guide](../../../../../docs/architecture/core.md#initialize-core). See [Auth session](../../../../../docs/architecture/auth-session.md) for session creation and refresh.

The session needs the **Pay By Link Component: Manage Links** role (see the [README](../../README.md#roles-decide-what-each-component-can-do)).

## 2. Mount the component

```html
<div id="payment-link-creation-container"></div>
```

```typescript
import { PaymentLinkCreation } from '@adyen/adyen-platform-experience-web';
import '@adyen/adyen-platform-experience-web/adyen-platform-experience-web.css';

const paymentLinkCreation = new PaymentLinkCreation({
    core,
    onCreate: values => console.log('Payment link created', values),
});
paymentLinkCreation.mount('#payment-link-creation-container');
```

> **Note:** Be sure to also import the library styles.

Call `paymentLinkCreation.unmount()` when the host view is removed.

## 3. Prefill and lock fields

```typescript
import type { PaymentLinkCreationProps } from '@adyen/adyen-platform-experience-web';

const options: PaymentLinkCreationProps = {
    core,
    storeIds: 'STORE_NY_001',
    fieldsConfig: {
        data: {
            reference: 'ORDER-1234',
            amount: { currency: 'EUR' },
            shopperName: { firstName: 'Ada', lastName: 'Lovelace' },
        },
        visibility: {
            reference: 'readOnly',
            amount: { currency: 'readOnly' },
            description: 'hidden',
        },
    },
};
```
