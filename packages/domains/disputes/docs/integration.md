# Integration guide

## Domain exports

The [domain publish barrel](../publish/src/index.ts) selects these exports, while the [SDK entry point](../../../sdk/src/index.ts) exposes them publicly.

| Export                          | Kind  | Purpose                                                                  |
| ------------------------------- | ----- | ------------------------------------------------------------------------ |
| `DisputesOverview`              | Class | Creates the disputes list component with its built-in management modal.  |
| `DisputesOverviewProps`         | Type  | `DisputesOverview` constructor options.                                  |
| `DisputesOverviewTabsConfig`    | Type  | Configuration for the disputes list tabs (e.g. hidden tabs).             |
| `DisputesDataGridCustomization` | Type  | Custom data fields and retrieve callback for the disputes list.          |
| `DisputeManagement`             | Class | Creates a standalone management component for a dispute.                 |
| `DisputeManagementProps`        | Type  | `DisputeManagement` constructor options.                                 |
| `DisputeDetailsCustomization`   | Type  | Custom data fields and retrieve callback for a single dispute's details. |

## Integration steps

### 1. Initialize Core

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

The session and API credential need the **Disputes Component: Manage** role. See the [public documentation](https://docs.adyen.com/platforms/components-overview/after-payment/disputes-component#create-token) for more information about creating session tokens.

> **Note:** A role alone does not make every dispute actionable.

### 2. Mount the overview component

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

### 3. Configure tabs, pagination, and data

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

- Page limits are `10` and `20`.
- Tab identifiers are `CHARGEBACKS`, `FRAUD_ALERTS`, and `ONGOING_AND_CLOSED`.

> **Note:** Hiding every tab is ignored.

### 4. Mount standalone management

Create a mount target such as `<div id="dispute-management-container"></div>` and mount the component with the dispute PSP reference:

```typescript
import { DisputeManagement } from '@adyen/adyen-platform-experience-web';
import type { DisputeManagementProps } from '@adyen/adyen-platform-experience-web';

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
