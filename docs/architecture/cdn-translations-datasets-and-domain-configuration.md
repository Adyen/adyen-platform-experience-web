---
verified_against:
    v2: 'eca1d12a43082c2e7ff6f5ffdf15e2474afa7090'
---

# CDN runtime data

Both npm and script-tag installations load JSON from the CDN. These files are [shared across each SDK major version](../../packages/shared/core/src/constants.ts) and can change independently of the pinned JavaScript bundle. Its integrity manifest does not cover them.

## Translations and datasets

| CDN path | Purpose |
| --- | --- |
| `assets/translations/locales/{locale}.json` | SDK interface text. |
| `assets/translations/bento/locales/{locale}.json` | Bento component text. |
| `assets/datasets/languages.json` | Shopper language options in Pay by Link. |
| `assets/datasets/countries/{locale}.json` | Localized country names in Pay by Link. |

[Core](../../packages/shared/core/src/Localization/Localization.ts) uses bundled `en-US` translations. For other supported locales, it caches CDN catalogs for five minutes and falls back to bundled translations if loading fails. See [Translations](translations.md) for how the SDK picks each text and how translations reach the CDN.

## Domain configuration

Components request configuration as needed and use the bundled copy if a request fails.

| CDN path | Purpose |
| --- | --- |
| [`config/capital/supportedRegions.json`](../../packages/domains/capital/domain/src/config/supportedRegions.json) | Supported legal entity regions. |
| [`config/capital/pollingConfig.json`](../../packages/domains/capital/domain/src/config/pollingConfig.json) | Polling intervals and timeout for missing grant actions. |
| [`config/cashOut/arrivalTimes.json`](../../packages/domains/cashOut/domain/src/config/arrivalTimes.json) | Estimated arrival times by currency. |
| [`config/disputes/defenseReasonConfig.json`](../../packages/domains/disputes/domain/src/config/defenseReasonConfig.json) | Translation keys for defense reasons and help text. |
| [`config/disputes/defenseDocumentConfig.json`](../../packages/domains/disputes/domain/src/config/defenseDocumentConfig.json) | Translation keys for document names and instructions. |
| [`config/payByLink/invalidFieldsConfig.json`](../../packages/domains/payByLink/domain/src/config/invalidFieldsConfig.json) | Translation keys for field names and validation errors. |
| [`config/payByLink/termsRequirementsConfig.json`](../../packages/domains/payByLink/domain/src/config/termsRequirementsConfig.json) | Sections and checklist items for terms and conditions. |
