---
verified_against:
    v2: '859d89adf76432db28c49b888f6c910e8e3b15f4'
---

# Reports overview: integration guide

`ReportsOverview` lets users find and download payout reports. See the [README](../../README.md) for roles and domain-wide behaviors.

## Exports

The [domain publish barrel](../../publish/src/index.ts) selects these exports, while the [SDK entry point](../../../../sdk/src/index.ts) exposes them publicly.

| Export                         | Kind  | Purpose                                                        |
| ------------------------------ | ----- | -------------------------------------------------------------- |
| `ReportsOverview`              | Class | Creates the reports list component.                            |
| `ReportsOverviewProps`         | Type  | `ReportsOverview` constructor options.                         |
| `ReportsDataGridCustomization` | Type  | Custom data fields and retrieve callback for the reports list. |

## Props

The public `ReportsOverviewProps` combines [Vue external props](../../vue/src/ReportsOverview/types.ts), [domain props](../../domain/src/ReportsOverview/types.ts), and shared [UIElementProps](../../../../shared/core/src/vue/types.ts). Only `core` is required; all other props are optional.

| Prop                | Type                                          | Purpose                                                                                      |
| ------------------- | --------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `core`              | Core instance                                 | Required. Owns the session and shared runtime.                                               |
| `pagination`        | `{ defaultLimit?, disableLimitSelection? }`   | Sets page size and whether users can change it. Limits are `10`, `20`, `30`, `40`, and `50`. |
| `dataCustomization` | `{ dataGrid?: ReportsDataGridCustomization }` | Configures table fields and the custom-data retrieval callback.                              |
| `onContactSupport`  | `() => void`                                  | Adds a contact-support action to supported error states.                                     |
| `appearance`        | Global and data-grid appearance               | Configures shared appearance, including titles and table density.                            |

## 1. Initialize Core

Initialize a shared `core` instance as described in [Core initialization](../../../../../docs/architecture/core.md#initialize-core). See [Auth session](../../../../../docs/architecture/auth-session.md) for session creation and refresh behavior.

> **Note:** Your session endpoint must authenticate and authorize the current user before creating an Adyen session. Never put an Adyen API key in frontend code.

The session and API credential need the **Reports Overview Component: View** role. See the [public documentation](https://docs.adyen.com/platforms/components-overview/after-payment/reports-component#create-token) for more information about creating session tokens.

## 2. Mount the component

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

## 3. Configure pagination and data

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
