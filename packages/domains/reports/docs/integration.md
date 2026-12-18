# Integration guide

## Domain exports

The [domain publish barrel](../publish/src/index.ts) selects these exports, while the [SDK entry point](../../../sdk/src/index.ts) exposes them publicly.

| Export                         | Kind  | Purpose                                                        |
| ------------------------------ | ----- | -------------------------------------------------------------- |
| `ReportsOverview`              | Class | Creates the reports list component.                            |
| `ReportsOverviewProps`         | Type  | `ReportsOverview` constructor options.                         |
| `ReportsDataGridCustomization` | Type  | Custom data fields and retrieve callback for the reports list. |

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

The session and API credential need the **Reports Overview Component: View** role. See the [public documentation](https://docs.adyen.com/platforms/components-overview/after-payment/reports-component#create-token) for more information about creating session tokens.

### 2. Mount the overview component

Create a stable mount target in the host page:

```html
<div id="reports-overview-container"></div>
```

Then construct and mount the overview component with the Core instance.

```typescript
import { ReportsOverview } from '@adyen/adyen-platform-experience-web';
import '@adyen/adyen-platform-experience-web/adyen-platform-experience-web.css';

const reportsOverview = new ReportsOverview({ core });
reportsOverview.mount('#reports-overview-container');
```

> **Note:** Be sure to also import the library styles.

Call `reportsOverview.unmount()` when the host view is removed. In framework applications, mount only after the target exists and keep it stable for the instance's lifetime.

### 3. Configure pagination and data

Replace the minimal construction with an options object:

```typescript
import { ReportsOverview } from '@adyen/adyen-platform-experience-web';
import type { ReportsDataGridCustomization, ReportsOverviewProps } from '@adyen/adyen-platform-experience-web';

const dataGrid: ReportsDataGridCustomization = {
    fields: [
        { key: 'reportType', visibility: 'hidden' },
        { key: 'reportFile', flex: 0.8 },
    ],
};

const overviewOptions: ReportsOverviewProps = {
    core,
    pagination: {
        defaultLimit: 10,
        disableLimitSelection: true,
    },
    dataCustomization: { dataGrid },
};

const reportsOverview = new ReportsOverview(overviewOptions);
reportsOverview.mount('#reports-overview-container');
```

- Page limits are `10`, `20`, `30`, `40`, and `50`.
