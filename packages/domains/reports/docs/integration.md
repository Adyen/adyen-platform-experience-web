---
verified_against:
    v2: 'eca1d12a43082c2e7ff6f5ffdf15e2474afa7090'
---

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

Initialize a shared `core` instance as described in [Core initialization](../../../../docs/architecture/core.md#initialize-core). See [Auth session](../../../../docs/architecture/auth-session.md) for session creation and refresh behavior.

> **Note:** Your session endpoint must authenticate and authorize the current user before creating an Adyen session. Never put an Adyen API key in frontend code.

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
