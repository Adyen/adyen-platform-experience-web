---
verified_against:
    v2: '859d89adf76432db28c49b888f6c910e8e3b15f4'
---

# Payment link details: architecture

The flows below rely on the rules in [behaviors](behaviors.md); props and setup are in [integration](integration.md).

## Code navigation

The tree is relative to `vue/src/PaymentLinkDetails/`.

```text
PaymentLinkDetails/
├── PaymentLinkDetailsElement.ts
├── components/
│   ├── PaymentLinkDetails/        # Screen state, loading/error shell, action buttons
│   ├── PaymentLinkSummary/        # Status tag and amount
│   ├── PaymentLinkTabs/           # Link information, shopper information, activity
│   ├── PaymentLinkActivity/       # Activity timeline
│   ├── PaymentLinkExpiration/     # Confirmation and success screens
│   └── PaymentLinkSkeleton/       # Loading state
└── composables/usePaymentLinkDetails.ts   # Fetch, abort, country-name resolution
```

Framework-free logic lives in [domain/src/PaymentLinkDetails](../../domain/src/PaymentLinkDetails/): list-item building and redaction ([utils.ts](../../domain/src/PaymentLinkDetails/utils.ts)), status tag variants ([constants.ts](../../domain/src/PaymentLinkDetails/constants.ts)), and translation helpers.

## Where to start

| Looking for                          | Start here                                                                                                                                                                                                                                                                       |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public exports and props types       | [Publish barrel](../../publish/src/index.ts), [Vue types](../../vue/src/PaymentLinkDetails/types.ts), [domain types](../../domain/src/PaymentLinkDetails/types.ts)                                                                                                               |
| Mounting and screen state            | [PaymentLinkDetailsElement.ts](../../vue/src/PaymentLinkDetails/PaymentLinkDetailsElement.ts), [PaymentLinkDetails.vue](../../vue/src/PaymentLinkDetails/components/PaymentLinkDetails/PaymentLinkDetails.vue)                                                                   |
| Fetching, aborting, country names    | [usePaymentLinkDetails.ts](../../vue/src/PaymentLinkDetails/composables/usePaymentLinkDetails.ts)                                                                                                                                                                                |
| Action buttons (copy link, expire)   | [PaymentLinkDetailsContent.vue](../../vue/src/PaymentLinkDetails/components/PaymentLinkDetails/PaymentLinkDetailsContent.vue)                                                                                                                                                    |
| Detail rows, copy buttons, redaction | [utils.ts](../../domain/src/PaymentLinkDetails/utils.ts), [PaymentLinkTabs.vue](../../vue/src/PaymentLinkDetails/components/PaymentLinkTabs/PaymentLinkTabs.vue), [PaymentLinkTabsList.vue](../../vue/src/PaymentLinkDetails/components/PaymentLinkTabs/PaymentLinkTabsList.vue) |
| Activity timeline                    | [PaymentLinkActivity.vue](../../vue/src/PaymentLinkDetails/components/PaymentLinkActivity/PaymentLinkActivity.vue), activity helpers in [utils.ts](../../domain/src/PaymentLinkDetails/utils.ts)                                                                                 |
| Expiration confirmation and success  | [PaymentLinkExpiration.vue](../../vue/src/PaymentLinkDetails/components/PaymentLinkExpiration/PaymentLinkExpiration.vue), [PaymentLinkExpirationSuccess.vue](../../vue/src/PaymentLinkDetails/components/PaymentLinkExpiration/PaymentLinkExpirationSuccess.vue)                 |
| Error content                        | [getPaymentLinkErrorMessageContent](../../domain/src/PaymentLinkDetails/utils.ts)                                                                                                                                                                                                |
| Mock requests and scenario data      | [Handlers](../../mocks/mock-server/payByLink.ts), [mock data](../../mocks/mock-data/payByLink.ts)                                                                                                                                                                                |
| Stories and tests                    | [Stories](../../vue/stories/PaymentLinkDetails/), [integration tests](../../vue/tests/integration/PaymentLinkDetails/), [domain unit tests](../../domain/src/PaymentLinkDetails/utils.test.ts)                                                                                   |

## Where to make a change

Follow the shared [Stories and tests guide](../../../../../docs/coding-standards/testing.md) when adding coverage.

| Change              | Start here                                                                                                                                                                                                                                | Cover                                                                               |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Detail rows or copy | [utils.ts](../../domain/src/PaymentLinkDetails/utils.ts), [utils.test.ts](../../domain/src/PaymentLinkDetails/utils.test.ts)                                                                                                              | Redacted addresses, empty values, distinct copy labels for shipping and billing     |
| Status or activity  | [constants.ts](../../domain/src/PaymentLinkDetails/constants.ts), [utils.ts](../../domain/src/PaymentLinkDetails/utils.ts)                                                                                                                | Active, completed, expired, payment pending                                         |
| Expiration          | [PaymentLinkDetails.vue](../../vue/src/PaymentLinkDetails/components/PaymentLinkDetails/PaymentLinkDetails.vue), [PaymentLinkExpiration.vue](../../vue/src/PaymentLinkDetails/components/PaymentLinkExpiration/PaymentLinkExpiration.vue) | Cancel, failure retry, success, refetch, `onUpdate` for the Overview                |
| Public API          | [Publish barrel](../../publish/src/index.ts), [Vue publish barrel](../../vue/publish/src/index.ts)                                                                                                                                        | Update prop types and barrels together, including `pnpm run check-publish-contract` |
| Translations        | [Source catalogs](../../vue/translations/), [where copy lives](../../../../../docs/coding-standards/translations.md#where-does-the-copy-live)                                                                                             | Update source copy and English instructions; run the translation checks             |

## Internal parent callbacks

`onTitleChange` and `onUpdate` exist only on `PaymentLinkDetailsComponentProps` in [Vue types](../../vue/src/PaymentLinkDetails/types.ts). Parents use them to update modal titles and learn that a link was expired; neither is a public constructor option.

## Screens

```mermaid
stateDiagram-v2
    [*] --> Details
    Details --> ExpirationConfirmation: Expire now
    ExpirationConfirmation --> Details: go back
    ExpirationConfirmation --> ExpirationConfirmation: expire fails (alert, retry)
    ExpirationConfirmation --> ExpirationSuccess: expire succeeds
    ExpirationSuccess --> Details: show details (refetch)
```

- Changing the `id` prop returns the component to `Details`.
- The success screen calls `onUpdate` once so the Overview knows its list is stale.

## Load a payment link

```mermaid
flowchart TD
    Element["PaymentLinkDetailsElement"] --> Details["PaymentLinkDetails"]
    Details --> Composable["usePaymentLinkDetails"]
    Composable --> Fetch["getPayByLinkPaymentLinkById"]
    Composable --> Dataset["CDN country dataset (by locale)"]
    Fetch --> Shell["ComponentShell: loading / error / ready"]
    Shell --> Summary["Summary: status tag and amount"]
    Shell --> Tabs["Tabs: link info, shopper info, activity"]
    Shell --> Actions["Actions: copy link, expire now"]
```
