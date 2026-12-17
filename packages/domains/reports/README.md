# Reports

## Overview

The Reports domain lets platform users find and download generated payout reports for financial reconciliation. It provides one component, `ReportsOverview`, with balance-account and date-range filters, cursor pagination, CSV downloads, and configurable table columns.

- **Balance account:** the account whose reports the user is viewing. Available accounts come from the shared runtime.
- **Payout report:** a generated report for a balance account, identified for download by its creation date and report type.
- **Date range:** the period used to filter report creation dates. The default is the last 30 days; filtering and displayed report dates use UTC.

This domain owns the report list, filters, table, and download interaction. It does not generate reports, manage payout execution, or create authentication sessions. Session handling, permissions, balance-account retrieval, and common pagination infrastructure belong to shared packages. The list currently requests only reports of type `payout`.

See the [public Reports guide](https://docs.adyen.com/platforms/components-overview/after-payment/reports-component) for report-generation prerequisites and product limitations.

## Public API and initialization

Consumers use the public `@adyen/adyen-platform-experience-web` package, not the private `@integration-components/reports` workspace package. The package is available in two forms:

- **npm package:** ES and CommonJS modules with TypeScript declarations.
- **Script bundle (CDN):** loading it defines a global object, `window.AdyenPlatformExperienceWeb`, that holds the runtime exports.

| Export                         | Kind            | npm package           | Script bundle                                | Purpose                                                                                                      |
| ------------------------------ | --------------- | --------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `ReportsOverview`              | Class           | Yes                   | `AdyenPlatformExperienceWeb.ReportsOverview` | Creates the component; call `mount()` and `unmount()` on the instance.                                       |
| `ReportsOverviewProps`         | TypeScript type | Yes, type import only | No                                           | Describes the constructor options: `core`, appearance, support callback, pagination, and data customization. |
| `ReportsDataGridCustomization` | TypeScript type | Yes, type import only | No                                           | Describes `dataCustomization.dataGrid`: table fields and the `onDataRetrieve` callback.                      |

Types do not exist at runtime, so the script bundle cannot expose them. Script bundle users and JavaScript users pass plain objects with the same shape. Initialize Core with `AdyenPlatformExperience`, which is a shared export and not specific to Reports. It is available in both forms, as `AdyenPlatformExperienceWeb.AdyenPlatformExperience` in the script bundle.

The [domain publish barrel](publish/src/index.ts) selects these exports; the [SDK entry point](../../sdk/src/index.ts) exposes them from the public package. `ReportsOverviewElement` is the internal class name exported publicly as `ReportsOverview`.

### Minimal initialization

Create a stable mount target in the host page:

```html
<div id="reports-overview-container"></div>
```

Initialize Core, then construct and mount the component:

```typescript
import { AdyenPlatformExperience, ReportsOverview, type SessionObject } from '@adyen/adyen-platform-experience-web';
import '@adyen/adyen-platform-experience-web/adyen-platform-experience-web.css';

async function handleSessionCreate(signal: AbortSignal): Promise<SessionObject> {
    const response = await fetch('/api/adyen/session', { signal });
    if (!response.ok) {
        throw new Error('Unable to create an Adyen session');
    }
    return response.json();
}

const core = await AdyenPlatformExperience({
    environment: 'test',
    onSessionCreate: handleSessionCreate,
});

const reportsOverview = new ReportsOverview({ core });
reportsOverview.mount('#reports-overview-container');
```

`/api/adyen/session` is an example endpoint that you must implement in your own backend. It must authenticate and authorize the current user, create an Adyen session, and return the session object (`id` and `token`). Core can call `onSessionCreate` again to refresh the session. Never put an Adyen API key in frontend code.

The session and API credential need the **Reports Overview Component: View** role. See the public guide's [session creation instructions](https://docs.adyen.com/platforms/components-overview/after-payment/reports-component#create-token).

Call `reportsOverview.unmount()` when the host view is removed. In a framework application, mount only after the target exists and keep the host element stable for the component's lifetime.

### Pagination and table configuration

To configure the component, replace the construction above with:

```typescript
import { ReportsOverview, type ReportsOverviewProps, type ReportsDataGridCustomization } from '@adyen/adyen-platform-experience-web';

const dataGrid: ReportsDataGridCustomization = {
    fields: [{ key: 'createdAt' }, { key: 'reportType' }, { key: 'reportFile', flex: 0.8 }],
};

const options: ReportsOverviewProps = {
    core,
    pagination: { defaultLimit: 10, disableLimitSelection: true },
    dataCustomization: { dataGrid },
};

const reportsOverview = new ReportsOverview(options);
reportsOverview.mount('#reports-overview-container');
```

For custom fields and `onDataRetrieve`, start with the [data customization story](vue/stories/ReportsOverview/mocked.stories.ts) and its [fixture](fixtures/data/ReportsOverview.ts). Returned custom records are matched to reports by `createdAt`; preserve that field. Provide translated labels for custom field keys through Core.

**Version note:** this README describes the current 2.x release.

## Code structure

Paths below are relative to this directory:

```text
reports/
├── domain/
│   ├── src/
│   │   ├── ReportsOverview/    # Business prop types, constants, translation bindings, analytics
│   │   └── shared/             # Shared Reports types and error configuration
│   └── tests/contract/         # Real-API report list and download checks
├── vue/
│   ├── src/ReportsOverview/
│   │   ├── ReportsOverviewElement.ts
│   │   ├── components/         # Container, overview, filters, table, styles
│   │   └── composables/        # Report fetching and colocated unit tests
│   ├── publish/src/            # Vue public export selection
│   ├── stories/ReportsOverview/
│   ├── tests/integration/ReportsOverview/
│   └── translations/           # Domain source catalogs
├── publish/src/                # Domain exports consumed by the SDK
├── fixtures/                   # Story customization data and test helpers
└── mocks/                      # Endpoint paths, MSW handlers, mock report data
```

| Looking for                                                       | Start here                                                                                                                                                                              |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public exports and constructor types                              | [Publish barrel](publish/src/index.ts), [Vue types](vue/src/ReportsOverview/types.ts), [domain props](domain/src/ReportsOverview/types.ts)                                              |
| Mounting and component setup                                      | [ReportsOverviewElement.ts](vue/src/ReportsOverview/ReportsOverviewElement.ts)                                                                                                          |
| Balance-account loading and failures                              | [ReportsOverviewContainer.vue](vue/src/ReportsOverview/components/ReportsOverviewContainer.vue)                                                                                         |
| Filter state and list orchestration                               | [ReportsOverview.vue](vue/src/ReportsOverview/components/ReportsOverview.vue), [ReportsFilters.vue](vue/src/ReportsOverview/components/ReportsFilters.vue)                              |
| Requests and cursor pagination                                    | [useReportsList.ts](vue/src/ReportsOverview/composables/useReportsList.ts)                                                                                                              |
| Columns, responsive rendering, CSV downloads, and download errors | [ReportsTable.vue](vue/src/ReportsOverview/components/ReportsTable.vue) and adjacent `*.module.scss` files                                                                              |
| Default fields and behavior constants                             | [constants.ts](domain/src/ReportsOverview/constants.ts)                                                                                                                                 |
| Report-specific error mapping                                     | [errors.ts](domain/src/shared/errors.ts)                                                                                                                                                |
| User-facing text                                                  | [Source translations](vue/translations/), [translation bindings](domain/src/ReportsOverview/translations.ts)                                                                            |
| Example states and mock requests                                  | [Mocked stories](vue/stories/ReportsOverview/mocked.stories.ts), [handlers](mocks/mock-server/reports.ts), [endpoint paths](mocks/endpoints.ts)                                         |
| Verification                                                      | [Unit tests](vue/src/ReportsOverview/composables/useReportsList.test.ts), [integration tests](vue/tests/integration/ReportsOverview/), [contract tests](domain/tests/contract/reports/) |

Keep `domain/src` framework-neutral. The Vue layer consumes domain logic and shared packages; the publish layer selects the public implementation. Domains must not import another domain's implementation. See [boundary rules](../../../BOUNDARIES.md).

## Main flows

### Load, filter, and paginate

1. `ReportsOverviewElement` mounts through the shared `UIElement` provider stack. Shared availability checks gate the component until permissions are known.
2. `ReportsOverviewContainer` obtains balance accounts through `useBalanceAccounts`. A failure renders a shared error shell.
3. `ReportsFilters` uses shared balance-account and date-range state and emits the selected account and UTC date bounds. The account selector is only included for users with multiple accounts.
4. `ReportsOverview` passes those filters to `useReportsList`. Fetching waits for a selected account and an available `getReports` endpoint.
5. `useReportsList` requests `getReports` with `type: 'payout'`, the account, date bounds, limit, and optional cursor. Shared `useCursorPaginatedRecords` manages pages, refresh, and filter changes.
6. `ReportsTable` renders the results, pagination, custom columns, or loading/empty/error states. List errors offer refresh; an empty result suggests updating filters.

Preserve the UTC date handling described in [Behavior to preserve](#behavior-to-preserve). Resolve endpoints through the shared configuration context rather than constructing API URLs in components.

### Download a report

1. The table calls `downloadReport` with the active balance account and the row's `createdAt` and `type`.
2. The shared `downloadBlob` utility saves the CSV response.
3. The table tracks in-flight and failed downloads per report. A short global cooldown prevents rapid repeat starts, while per-report state prevents duplicate in-flight requests.
4. A failure marks the row and displays a toast, with a specific message for the download rate-limit error. The user can retry after the cooldown.

Download failures are separate from report-list failures. Keep the row-level retry state and cooldown cleanup when changing download behavior.

### Behavior to preserve

**Dates are always UTC.** Reports are generated daily at midnight UTC, so a report's `createdAt` is a UTC day boundary such as `2024-05-14T00:00:00.000Z`. If Reports used the browser's time zone, a user west of UTC would see that report as May 13, and it could fall outside a filter for May 14. To prevent this, Reports applies UTC in three places:

- **Filter queries:** `ReportsFilters` passes `timezone: 'UTC'` to the shared `useDateRangeFilterState`. A selected calendar range becomes `createdSince` (start of the first day, UTC) and `createdUntil` (end of the last day, UTC).
- **Initial query:** `ReportsOverview` computes the default last-30-days range with `getTimezoneAwareDateRangeQueryParams` and the same `'UTC'` time zone, so the first request matches what the filter shows.
- **Displayed dates:** `ReportsTable` formats `createdAt` with `useTimezoneAwareDateFormatting('UTC')` and `DATE_FORMAT_REPORTS`, which shows the date only, with no time.

Keep all three consistent. Changing one without the others causes off-by-one-day bugs that only appear outside UTC. Playwright runs with `timezoneId: 'UTC'`, so integration tests will not catch these bugs. Cover time zone logic in unit tests with a non-UTC time zone, or check it manually by changing the browser time zone.

**Query bounds are clamped.** `createdSince` is never earlier than `EARLIEST_REPORT_SINCE_DATE` (`2024-04-16`, in [constants.ts](domain/src/ReportsOverview/constants.ts)), and `createdUntil` is never later than the current time. The date picker uses the same minimum and maximum.

**Report type labels are translated.** `getReportType` resolves `reports.common.types.<type>` and falls back to the raw API value. When the API adds a report type, add its translation key. The list request itself still sends only `type: 'payout'`.

**Download details:**

- The file name comes from the API's `Content-Disposition` header, for example `balanceaccount_payout_report_2024_05_14.csv`. `report.csv` is used only when the header is missing.
- A row is identified by `createdAt` and `type`, not by an ID.
- After any download starts, all download buttons are disabled for `REPORTS_DOWNLOAD_DISABLED_TIMEOUT` (1 second).
- The error code `999_429_001` (too many downloads) shows a specific toast. Other errors show a generic retry message.

**Responsive layout uses container size, not viewport size.**

- In narrow containers (`containerQueries.down.xs`), the filters collapse into an **All filters** button that opens a modal.
- Below `containerQueries.down.sm`, the date and report type merge into one `dateAndReportType` column. Download buttons become icon-only but keep their accessible label.

**The account filter is conditional.** It appears only when the user has more than one balance account. With a single account, that account is selected automatically.

**Titles are configurable.** The title and description are hidden when the shared appearance setting hides titles (`useShouldHideTitles`).

**Analytics:** on mount, Reports sends a `Landed on page` event with category `Report component` and subcategory `Reports overview`, defined in [analyticsConstants.ts](domain/src/ReportsOverview/analyticsConstants.ts). The default integration test asserts this event; update the test fixture if you change it.

## Development and testing

Run commands from the **repository root**. Follow the repository setup instructions in [AGENTS.md](../../../AGENTS.md) before starting.

### UI and styling conventions

- **Vue 3:** write UI as Vue 3 single-file components with `<script setup lang="ts">`. Do not import other UI frameworks.
- **Bento for Vue 3:** build the UI from `@adyen/bento-vue3` components before creating new primitives. Reports already uses `BentoFilterBar`, `BentoDataGrid`, `BentoButton`, `BentoTypography`, and `BentoToast`. Bento is installed for the component in [ReportsOverviewElement.ts](vue/src/ReportsOverview/ReportsOverviewElement.ts).
- **CSS modules:** put styles in a colocated `*.module.scss` file, import it as `styles`, and bind classes through the module (`:class="styles.root"`). CSS modules generate scoped class names, so styles do not leak into or collide with the host application. Do not add global stylesheets or hardcoded class names for Reports UI.
- **Design tokens:** use the `style.token()` helper for colors, spacing, borders, and typography. Never hardcode pixel or color values.

```scss
// ReportsExample.module.scss
@use '@integration-components/style' as style;

.root {
    display: flex;
    flex-direction: column;
    gap: style.token(spacer-070);
}

.description {
    color: style.token(color-label-secondary);
}
```

```vue
<script setup lang="ts">
import { BentoTypography } from '@adyen/bento-vue3';
import { useCoreContext } from '@integration-components/core/vue';
import styles from './ReportsExample.module.scss';

const { i18n } = useCoreContext();
</script>

<template>
    <div :class="styles.root">
        <BentoTypography variant="body" :class="styles.description">
            {{ i18n.get('reports.overview.generateInfo') }}
        </BentoTypography>
    </div>
</template>
```

See [ReportsOverview.vue](vue/src/ReportsOverview/components/ReportsOverview.vue) and [ReportsOverview.module.scss](vue/src/ReportsOverview/components/ReportsOverview.module.scss) for the real pattern. The [design tokens guide](../../../.agents/patterns/design-tokens.md) lists the available tokens, but its `@use` path predates the package layout; import `@integration-components/style` as shown above.

### Explore in Storybook

```bash
pnpm run storybook
```

Open **Mocked → Reports → Reports Overview** for the default, data customization, single-account, empty-list, list-error, and download-error scenarios. Mocked stories use MSW and do not require real API credentials.

Open **API-connected → Reports → Reports Overview** to exercise real requests. Configure `envs/env.local` from [env.default](../../../envs/env.default), including `API_KEY` and `SESSION_ACCOUNT_HOLDER`, and use an account with the required role and generated reports. Keep local credentials uncommitted.

### Focused checks

```bash
# Reports unit tests
pnpm exec cross-env TEST_ENV=1 vitest run --config vite.config.ts packages/domains/reports

# Reports package type check
pnpm exec nx run @integration-components/reports:types:check

# Reports integration scenarios (Storybook + MSW)
pnpm run test:integration packages/domains/reports/vue/tests/integration

# Reports API contract checks (real API)
pnpm run test:contract packages/domains/reports/domain/tests/contract
```

Playwright builds and serves Storybook automatically, or reuses an existing local server. For repeated integration runs, use `pnpm run storybook:static` in a separate terminal.

Contract tests require real session credentials, `BALANCE_ACCOUNT`, and report data matching [env_constants.ts](domain/tests/contract/reports/env_constants.ts). Unlike Storybook's environment loader, the current contract helpers explicitly load `envs/.env`; check that setup before running them. They are not an offline smoke test.

### Where to make a change

- **Filtering or pagination:** start with `ReportsFilters` and `useReportsList`; cover behavior in unit tests and the relevant integration scenario.
- **UI or downloads:** start with `ReportsTable`; update mocked stories, handlers, and integration coverage for affected states.
- **Custom data:** use the data customization story and fixture to exercise columns and `onDataRetrieve`.
- **Translations:** edit `vue/translations/`, not the SDK delivery catalogs. Run `pnpm run translations:sort` and `pnpm run translations:sync`.
- **Public API:** update prop types and publish barrels together; follow the [publish boundary rules](../../../BOUNDARIES.md), including `pnpm run check-publish-contract`.

## Related documentation

### Public integration documentation

- [Reports component guide](https://docs.adyen.com/platforms/components-overview/after-payment/reports-component): requirements, authentication, initialization, filters, and customization. Check the selected library version.
- [Balance Platform Payout report](https://docs.adyen.com/platforms/reports-and-fees/payout-report/): what the underlying report contains and how to set up generation.
- [Session Authentication API](https://docs.adyen.com/api-explorer/sessionauthentication/latest/overview): backend session contract.
- [Component libraries overview](https://docs.adyen.com/platforms/components-overview/): integration model and platform/browser support.

### Internal contributor guidance

- [Source layout](../../../.agents/patterns/source-overview.md) and [boundary rules](../../../BOUNDARIES.md): package ownership and dependency constraints.
- [Component architecture](../../../.agents/patterns/component-architecture.md) and [Core runtime](../../../.agents/patterns/core-runtime.md): lifecycle, providers, sessions, and shared context.
- [i18n](../../../.agents/patterns/i18n.md) and [design tokens](../../../.agents/patterns/design-tokens.md): translation and styling conventions.
- [Storybook](../../../.agents/patterns/storybook.md), [mock data](../../../.agents/patterns/mock-data.md), and [integration/contract testing](../../../.agents/testing/integration.md): development scenarios and test infrastructure.
- [Unit test guidelines](../../../.agents/testing/unit-tests/general_testing_guidelines.md): unit-test conventions.

Some internal guides still show legacy paths or examples. Use the code map above for current Reports locations, and verify examples against the current Vue implementation.
