---
verified_against:
    v2: 'eca1d12a43082c2e7ff6f5ffdf15e2474afa7090'
---

# Architecture

## Code navigation

The tree below is relative to the domain root.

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

> **Note:** Generated API models live in the shared types package, not in this domain. See [boundary rules](../../../../BOUNDARIES.md).

### Where to start

| Looking for                                                       | Start here                                                                                                                                                                                       |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public exports and constructor types                              | [Publish barrel](../publish/src/index.ts), [Vue types](../vue/src/ReportsOverview/types.ts), [domain props](../domain/src/ReportsOverview/types.ts)                                              |
| Mounting and component setup                                      | [ReportsOverviewElement.ts](../vue/src/ReportsOverview/ReportsOverviewElement.ts)                                                                                                                |
| Balance-account loading and failures                              | [ReportsOverviewContainer.vue](../vue/src/ReportsOverview/components/ReportsOverviewContainer.vue)                                                                                               |
| Filter state and list orchestration                               | [ReportsOverview.vue](../vue/src/ReportsOverview/components/ReportsOverview.vue), [ReportsFilters.vue](../vue/src/ReportsOverview/components/ReportsFilters.vue)                                 |
| Requests and cursor pagination                                    | [useReportsList.ts](../vue/src/ReportsOverview/composables/useReportsList.ts)                                                                                                                    |
| Columns, responsive rendering, CSV downloads, and download errors | [ReportsTable.vue](../vue/src/ReportsOverview/components/ReportsTable.vue) and adjacent `*.module.scss` files                                                                                    |
| Default fields and behavior constants                             | [constants.ts](../domain/src/ReportsOverview/constants.ts)                                                                                                                                       |
| Report-specific error mapping                                     | [errors.ts](../domain/src/shared/errors.ts)                                                                                                                                                      |
| User-facing text                                                  | [Source translations](../vue/translations/), [translation bindings](../domain/src/ReportsOverview/translations.ts)                                                                               |
| Example states and mock requests                                  | [Mocked stories](../vue/stories/ReportsOverview/mocked.stories.ts), [handlers](../mocks/mock-server/reports.ts), [endpoint paths](../mocks/endpoints.ts)                                         |
| Verification                                                      | [Unit tests](../vue/src/ReportsOverview/composables/useReportsList.test.ts), [integration tests](../vue/tests/integration/ReportsOverview/), [contract tests](../domain/tests/contract/reports/) |

### Where to make a change

Use the shared [Stories and tests](../../../../docs/coding-standards/testing.md) guide for scenario design and test conventions; the table below lists Reports-specific locations and coverage.

| Change                  | Start here                                                                                                                                             | Cover                                                                                                                                                                                                         |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Filtering or pagination | [ReportsFilters](../vue/src/ReportsOverview/components/ReportsFilters.vue), [useReportsList](../vue/src/ReportsOverview/composables/useReportsList.ts) | Behavior in unit tests and the relevant integration scenario                                                                                                                                                  |
| UI or downloads         | [ReportsTable](../vue/src/ReportsOverview/components/ReportsTable.vue)                                                                                 | Update mocked stories, handlers, and integration coverage for affected states                                                                                                                                 |
| Custom data             | [Customization story](../vue/stories/ReportsOverview/mocked.stories.ts), [fixture](../fixtures/data/ReportsOverview.ts)                                | Columns and `onDataRetrieve`                                                                                                                                                                                  |
| Translations            | [Source translations](../vue/translations/)                                                                                                            | Follow the shared [translation workflow](../../../../docs/coding-standards/translations.md#where-does-the-copy-live)                                                                                          |
| Public API              | [Publish barrel](../publish/src/index.ts), [Vue publish barrel](../vue/publish/src/index.ts)                                                           | Update prop types and barrels together; follow the [public API standards](../../../../docs/coding-standards/components-and-composables.md#public-api) and [publish boundary rules](../../../../BOUNDARIES.md) |

## Report flows

These flows rely on behaviors documented in [behaviors](behaviors.md).

### Fetch reports

```mermaid
flowchart TD
    Element["ReportsOverviewElement"] --> Container["ReportsOverviewContainer"]
    Container -->|"balance accounts fail"| Shell["Shared error shell"]
    Container --> Overview["ReportsOverview"]
    Overview --> Filters["ReportsFilters"]
    Overview --> Table["ReportsTable"]
    Filters -->|"account, UTC date bounds"| List["useReportsList"]
    List --> Endpoint["getReports: type payout"]
    Table -->|"page, limit, refresh"| List
```

- Fetching waits for a selected account, initialized filters, and an available `getReports` endpoint.
- Shared `useCursorPaginatedRecords` manages pages, refresh, and filter changes.
- List errors offer refresh; an empty result suggests updating filters.

### Download a report

```mermaid
flowchart TD
    Click["Download button: createdAt and type"] --> Download["downloadReport: account, createdAt, type"]
    Download --> Save["downloadBlob saves the CSV"]
    Download -->|"failure"| Failed["Row marked failed with a toast"]
    Failed --> Retry["Retry after the cooldown"]
```

- The table tracks in-flight and failed downloads per report.
- Download failures are separate from report-list failures.
