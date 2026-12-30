---
verified_against:
    v2: '859d89adf76432db28c49b888f6c910e8e3b15f4'
---

# Dispute management: integration guide

`DisputeManagement` shows one dispute's details and its accept and defend flows. See the [README](../../README.md) for roles and domain-wide behaviors.

## Exports

The [domain publish barrel](../../publish/src/index.ts) selects these exports, while the [SDK entry point](../../../../sdk/src/index.ts) exposes them publicly.

| Export                        | Kind  | Purpose                                                                  |
| ----------------------------- | ----- | ------------------------------------------------------------------------ |
| `DisputeManagement`           | Class | Creates a standalone management component for a dispute.                 |
| `DisputeManagementProps`      | Type  | `DisputeManagement` constructor options.                                 |
| `DisputeDetailsCustomization` | Type  | Custom data fields and retrieve callback for a single dispute's details. |

The same component is opened by the [Overview](../overview/integration.md) in a modal, so you only need a separate instance to show a dispute on your own page.

## Props

The public `DisputeManagementProps` combines [Vue external props](../../vue/src/DisputeManagement/types.ts), [domain props](../../domain/src/DisputeManagement/types.ts), and shared [UIElementProps](../../../../shared/core/src/vue/types.ts). Only `core` and `id` are required; all other props are optional.

| Prop                | Type                                        | Purpose                                                                                            |
| ------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `core`              | Core instance                               | Required. Owns the session and shared runtime.                                                     |
| `id`                | `string`                                    | Required. The dispute PSP reference, not the payment PSP reference.                                |
| `onAccept`          | `({ id }) => void`                          | Reports successful acceptance submission with the dispute PSP reference.                           |
| `onDefend`          | `({ id }) => void`                          | Reports successful defense submission with the dispute PSP reference, not a final issuer decision. |
| `dataCustomization` | `{ details?: DisputeDetailsCustomization }` | Configures detail fields and the custom-data retrieval callback.                                   |
| `onContactSupport`  | `() => void`                                | Adds a contact-support action to supported errors and dispute states.                              |
| `appearance`        | Global appearance                           | Configures shared appearance, including title visibility.                                          |

## 1. Initialize Core

Initialize a shared `core` instance as described in [Core initialization](../../../../../docs/architecture/core.md#initialize-core). See [Auth session](../../../../../docs/architecture/auth-session.md) for session creation and refresh behavior.

> **Note:** Your session endpoint must authenticate and authorize the current user before creating an Adyen session. Never put an Adyen API key in frontend code.

The session and API credential need the **Disputes Component: Manage** role (see the [README](../../README.md#roles-decide-what-each-component-can-do)). See the [public documentation](https://docs.adyen.com/platforms/components-overview/after-payment/disputes-component#create-token) for more information about creating session tokens.

> **Note:** A role alone does not make every dispute actionable. See [action eligibility](behaviors.md#actions-require-both-business-eligibility-and-session-capability).

## 2. Mount the component

Create a mount target such as `<div id="dispute-management-container"></div>` and mount the component with the dispute PSP reference:

```typescript
import { DisputeManagement } from '@adyen/adyen-platform-experience-web';
import type { DisputeManagementProps } from '@adyen/adyen-platform-experience-web';
import '@adyen/adyen-platform-experience-web/adyen-platform-experience-web.css';

const disputeId = 'YOUR_DISPUTE_PSP_REFERENCE';
const managementOptions: DisputeManagementProps = {
    core,
    id: disputeId,
    onAccept: ({ id }) => console.log('Dispute accepted', id),
    onDefend: ({ id }) => console.log('Defense submitted', id),
};

const disputeManagement = new DisputeManagement(managementOptions);
disputeManagement.mount('#dispute-management-container');
```

> **Note:** If you mount management separately, your host owns list refresh and navigation after success; it does not get the built-in modal's refresh behavior.

- Use a real dispute PSP reference, not a payment PSP reference.
- Success callbacks report successful API submission, not the final issuer decision.
- Call `disputeManagement.unmount()` when leaving the detail view.
