---
verified_against:
    v2: 'eca1d12a43082c2e7ff6f5ffdf15e2474afa7090'
---

# Implementation behaviors

Implementation behaviors to keep in mind when changing this domain, grouped by component; they reflect current choices and can change with future requirements. Items marked **public contract** would affect the external public API in a non-backwards-compatible way and must stay intact. See [architecture](architecture.md) for the surrounding components and their code locations.

## Reports overview

### Dates are always UTC

Reports are generated daily at midnight UTC, so a report's `createdAt` is a UTC day boundary such as `2024-05-14T00:00:00.000Z`. Filter queries, the initial last-30-days query, and displayed report dates all use UTC; keep the three consistent. If dates used the browser's time zone, a user west of UTC would see that report as May 13, and it could fall outside a filter for May 14.

### Query bounds are clamped

`createdSince` is never earlier than April 16, 2024; `createdUntil` is never later than the current time. The date picker uses the same bounds.

### Report type labels are translated

Type labels resolve `reports.common.types.<type>` translations and fall back to the raw API value. When the API adds a report type, add its translation key. The list request itself still sends only `type: 'payout'`.

### Downloads have per-report state and specific errors

- The file name comes from the API's `Content-Disposition` header, for example `balanceaccount_payout_report_2024_05_14.csv`; `report.csv` is used only when the header is missing.
- A row is identified by `createdAt` and `type`, not by an ID.
- After any download starts, all download buttons are disabled for one second.
- The error code `999_429_001` (too many downloads) shows a specific toast; other errors show a generic retry message.

### Responsive layout follows container size

The layout follows the width of the component's own container, not the viewport. In containers narrower than the `xs` breakpoint (`containerQueries.down.xs`), the filters collapse into an **All filters** button that opens a modal. Below the `sm` breakpoint, the date and report type merge into one `dateAndReportType` column; download buttons become icon-only but keep their accessible label.

### The account filter is conditional

It appears only when the user has more than one balance account; with a single account, that account is selected automatically.

## Shared behaviors

- Shared appearance settings can hide the title and description.
- On mount, Reports sends a `Landed on page` event with category `Report component` and subcategory `Reports overview`; the category names are **public contract** for analytics consumers.
