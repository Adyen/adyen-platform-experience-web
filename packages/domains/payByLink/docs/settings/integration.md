---
verified_against:
    v2: '859d89adf76432db28c49b888f6c910e8e3b15f4'
---

# Payment link settings: integration guide

`PaymentLinkSettings` lets a platform user manage, per store, the branding (theme) shown on the payment page and the terms and conditions link. See the [README](../../README.md) for the other components.

## Exports

The [domain publish barrel](../../publish/src/index.ts) selects these exports, while the [SDK entry point](../../../../sdk/src/index.ts) exposes them publicly.

| Export                     | Kind  | Purpose                                               |
| -------------------------- | ----- | ----------------------------------------------------- |
| `PaymentLinkSettings`      | Class | Creates the standalone settings component.            |
| `PaymentLinkSettingsProps` | Type  | Constructor options, including `core` and `storeIds`. |

The same component is opened from the [Overview](../overview/integration.md) in a modal, and from [Creation](../creation/integration.md) (terms and conditions only) when a store has no terms yet.

## Props

The public `PaymentLinkSettingsProps` combines [Vue external props](../../vue/src/PaymentLinkSettings/types.ts), [domain props](../../domain/src/PaymentLinkSettings/types.ts), and shared [UIElementProps](../../../../shared/core/src/vue/types.ts). Only `core` is required; all other props are optional.

| Prop               | Type                 | Purpose                                        |
| ------------------ | -------------------- | ---------------------------------------------- |
| `core`             | Core instance        | Required. Owns the session and shared runtime. |
| `storeIds`         | `string \| string[]` | Restricts the stores in the store selector.    |
| `onContactSupport` | `() => void`         | Adds a contact-support action to errors.       |
| `appearance`       | Global appearance    | Hide titles and similar shared settings.       |

## 1. Initialize Core

Create one Core instance as described in the shared [Core initialization guide](../../../../../docs/architecture/core.md#initialize-core). See [Auth session](../../../../../docs/architecture/auth-session.md) for session creation and refresh.

The session needs the **Pay By Link Component: Manage Settings** role (see the [README](../../README.md#roles-decide-what-each-component-can-do)).

## 2. Mount the component

```html
<div id="payment-link-settings-container"></div>
```

```typescript
import { PaymentLinkSettings } from '@adyen/adyen-platform-experience-web';
import type { PaymentLinkSettingsProps } from '@adyen/adyen-platform-experience-web';
import '@adyen/adyen-platform-experience-web/adyen-platform-experience-web.css';

const options: PaymentLinkSettingsProps = {
    core,
    storeIds: ['STORE_NY_001', 'STORE_SF_001'],
};

const paymentLinkSettings = new PaymentLinkSettings(options);
paymentLinkSettings.mount('#payment-link-settings-container');
```

> **Note:** Be sure to also import the library styles.

Call `paymentLinkSettings.unmount()` when the host view is removed.
