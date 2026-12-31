---
verified_against:
    v2: 'f753d2da7bb0deca08e2cec218780aa7bf5f0ddc'
---

# Transactions details: architecture

The flows below rely on the rules in [behaviors](behaviors.md); props and setup are in [integration](integration.md).

## Code navigation

The tree is relative to `vue/src/TransactionDetails/`.

```text
TransactionDetails/
├── TransactionDetailsElement.ts          # Public element
├── types.ts                              # External and component props
├── components/
│   ├── TransactionDetailsContainer.vue   # Loading, errors, custom data
│   ├── TransactionData/                  # Title, details/refund view switching, local refund lock
│   ├── PaymentDetails/                   # Status box, tabs, properties, timeline, alerts, actions
│   ├── PaymentRefund/                    # Reason, amount, submission, and result screens
│   └── TransactionSkeleton/              # Loading state
└── composables/
    ├── useTransaction.ts                 # Fetching, account enrichment, refund/payment navigation
    └── useRefundMetadata.ts              # Capability, eligibility, locks, refunded amounts
```

Detail prop types, fields, refund modes, and translation helpers live in [domain/src/TransactionDetails](../../domain/src/TransactionDetails/); the transaction navigator and error mapping live in [domain/src/shared](../../domain/src/shared/).

## Where to start

| Looking for                                | Start here                                                                                                                                                                                                                                                  |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public exports and constructor types       | [Publish barrel](../../publish/src/index.ts), [Vue types](../../vue/src/TransactionDetails/types.ts), [domain types](../../domain/src/TransactionDetails/types.ts)                                                                                          |
| Mounting and provider entry point          | [TransactionDetailsElement.ts](../../vue/src/TransactionDetails/TransactionDetailsElement.ts)                                                                                                                                                               |
| Loading, errors, and custom data           | [TransactionDetailsContainer.vue](../../vue/src/TransactionDetails/components/TransactionDetailsContainer.vue)                                                                                                                                              |
| Fetching and linked-payment navigation     | [useTransaction.ts](../../vue/src/TransactionDetails/composables/useTransaction.ts), [transactionNavigator.ts](../../domain/src/shared/transactionNavigator.ts)                                                                                             |
| Tabs, detail rows, and actions             | [PaymentDetails.vue](../../vue/src/TransactionDetails/components/PaymentDetails/PaymentDetails.vue), [paymentDetailsItems.ts](../../domain/src/TransactionDetails/paymentDetailsItems.ts), [constants.ts](../../domain/src/TransactionDetails/constants.ts) |
| Refund capability, eligibility, and alerts | [useRefundMetadata.ts](../../vue/src/TransactionDetails/composables/useRefundMetadata.ts), [PaymentRefundAlerts.vue](../../vue/src/TransactionDetails/components/PaymentDetails/PaymentRefundAlerts.vue)                                                    |
| Refund form and submission                 | [PaymentRefundForm.vue](../../vue/src/TransactionDetails/components/PaymentRefund/PaymentRefundForm.vue), [PaymentRefundActions.vue](../../vue/src/TransactionDetails/components/PaymentRefund/PaymentRefundActions.vue)                                    |
| Text and errors                            | [Source translations](../../vue/translations/), [translation helpers](../../domain/src/TransactionDetails/translations.ts), [error mapping](../../domain/src/shared/errors.ts)                                                                              |
| Mock requests and scenario data            | [Handlers](../../mocks/mock-server/transactions.ts), [endpoint paths](../../mocks/endpoints.ts), [mock data](../../mocks/mock-data/transactions.ts)                                                                                                         |
| Stories and tests                          | [Stories](../../vue/stories/TransactionDetails/), [integration tests](../../vue/tests/integration/TransactionDetails/), [domain unit tests](../../domain/src/TransactionDetails/), [contract tests](../../domain/tests/contract/)                           |

## Where to make a change

Use the shared [Stories and tests](../../../../../docs/coding-standards/testing.md) guide for scenario design and test conventions; the table below lists Transactions-specific locations and coverage.

| Change                                | Start here                                                                                                                                                                                                                                                                                               | Cover                                                                                                                                                                                                               |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fetching or linked-payment navigation | [useTransaction](../../vue/src/TransactionDetails/composables/useTransaction.ts), [transactionNavigator](../../domain/src/shared/transactionNavigator.ts)                                                                                                                                                | Not found, failed navigation, and refunds with and without an original payment ID                                                                                                                                   |
| Detail rows or tabs                   | [PaymentDetails](../../vue/src/TransactionDetails/components/PaymentDetails/PaymentDetails.vue), [paymentDetailsItems](../../domain/src/TransactionDetails/paymentDetailsItems.ts)                                                                                                                       | Domain unit tests and the tabbed-details integration scenario                                                                                                                                                       |
| Refund eligibility or submission      | [useRefundMetadata](../../vue/src/TransactionDetails/composables/useRefundMetadata.ts), [PaymentRefundForm](../../vue/src/TransactionDetails/components/PaymentRefund/PaymentRefundForm.vue), [PaymentRefundActions](../../vue/src/TransactionDetails/components/PaymentRefund/PaymentRefundActions.vue) | Missing endpoint, lock, every refund mode, partial and full amounts, failure, and success                                                                                                                           |
| Custom data                           | [Customization fixtures](../../fixtures/data/TransactionDetails.ts), [stories](../../vue/stories/TransactionDetails/)                                                                                                                                                                                    | Reserved and hidden fields, custom buttons, and late results after an ID change                                                                                                                                     |
| Translations                          | [Source translations](../../vue/translations/)                                                                                                                                                                                                                                                           | Follow the shared [translation workflow](../../../../../docs/coding-standards/translations.md#where-does-the-copy-live)                                                                                             |
| Public API                            | [Publish barrel](../../publish/src/index.ts), [Vue publish barrel](../../vue/publish/src/index.ts)                                                                                                                                                                                                       | Update prop types and barrels together; follow the [public API standards](../../../../../docs/coding-standards/components-and-composables.md#public-api) and [publish boundary rules](../../../../../BOUNDARIES.md) |

## Internal wiring

- The overview's modal renders `TransactionDetailsContainer` directly with an internal `fromRecordSelection` flag. The flag adds `fromPage: 'Transactions overview'` to the landed-page event and is not a public prop.
- Inside the modal context, `TransactionData` hides the title; standalone title visibility follows appearance.

## Load a transaction

```mermaid
flowchart TD
    Host["Host page"] --> Element["TransactionDetailsElement"]
    Element --> Container["TransactionDetailsContainer"]
    Modal["Overview modal"] --> Container
    Container --> Fetch["useTransaction: getTransaction"]
    Fetch --> Accounts["useBalanceAccounts: attach balanceAccount"]
    Container -->|"onDataRetrieve"| Custom["Custom fields and buttons"]
    Container --> Data["TransactionData"]
    Data --> Details["PaymentDetails"]
```

- Standalone mounting uses the element's availability gate. The overview modal loads the container directly in its existing provider context.
- `useTransaction` aborts obsolete requests. After a failed request, it restores the last fetched ID.
- Changing `id` clears custom data, and a sequence check discards late `onDataRetrieve` results. Once data exists, the shell stays ready during refresh while `TransactionData` shows its own skeleton.
- A refund with `refundMetadata.originalPaymentId` gets **Go to payment** and **Return to refund** navigation between transaction IDs.

## Refund a payment

```mermaid
stateDiagram-v2
    [*] --> Details
    Details --> RefundForm: refund action
    RefundForm --> Details: go back
    RefundForm --> Done: initiateRefund resolves
    RefundForm --> Failed: initiateRefund rejects
    Done --> Details: go back, transaction refreshed
    Failed --> Details: go back, transaction refreshed
```

- `PaymentRefundActions.handleRefund` sends `{ amount: { currency, value }, refundReason }` for the transaction ID.
- A resolved request locks refunds locally; the lock clears only when the API reports its own lock. See [refund behaviors](behaviors.md#refund-capability-and-eligibility-are-separate).
- The done screen reports a successful submission, not a completed refund; alerts use the refreshed refund metadata.
