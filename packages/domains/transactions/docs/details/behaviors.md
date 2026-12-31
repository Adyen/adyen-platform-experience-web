---
verified_against:
    v2: 'f753d2da7bb0deca08e2cec218780aa7bf5f0ddc'
---

# Transactions details: implementation behaviors

Behaviors to keep in mind when changing this component, with the surrounding code and flows in [architecture](architecture.md); they reflect current choices and can change with future requirements. Items marked **public contract** would affect the external public API in a non-backwards-compatible way and must stay intact.

## Transaction IDs drive fetching and linked-payment navigation

**Public contract:** the required `id` is a transaction ID. The overview supplies that same ID through record selection.

[useTransaction](../../vue/src/TransactionDetails/composables/useTransaction.ts) enriches the transaction with its matching balance account. A refund can navigate to `refundMetadata.originalPaymentId` and back; without that ID, no linked-payment navigation is offered. Failed navigation restores the last fetched ID rather than treating an unfetched record as loaded.

## Refund capability and eligibility are separate

[useRefundMetadata](../../vue/src/TransactionDetails/composables/useRefundMetadata.ts) requires all of the following to show the refund action:

- A callable `initiateRefund` session endpoint.
- A mode other than `non_refundable`.
- A refundable amount greater than zero.

An API refund lock disables an otherwise available action. A successful submission also sets a local lock. `TransactionData` clears that local flag when it observes the API lock becoming true; refreshing alone does not clear it. Missing refund mode defaults to `fully_refundable_only`, but missing refundable amount defaults to zero, so the default mode alone never makes a transaction refundable.

## Only the any-amount mode permits editing the amount

The [refund modes](../../domain/src/TransactionDetails/types.ts) have distinct UI effects:

| Mode                                            | Amount behavior                                                                    |
| ----------------------------------------------- | ---------------------------------------------------------------------------------- |
| `non_refundable`                                | No refund action.                                                                  |
| `partially_refundable_any_amount`               | User can edit the amount up to the refundable maximum.                             |
| `partially_refundable_with_line_items_required` | The current UI uses the maximum amount; it does not implement line-item selection. |
| `fully_refundable_only`                         | Uses the maximum amount without an editable partial amount.                        |

[PaymentRefundAmount](../../vue/src/TransactionDetails/components/PaymentRefund/PaymentRefundAmount.vue) validates a required amount, negative values, and amounts above the maximum. Monetary request values use minor units. Currency comes from refundable metadata, falling back to the transaction's net currency.

Reasons are `requested_by_customer` (default), `issue_with_item_sold`, `fraudulent`, `duplicate`, and `other`. The form sends the selected reason with the amount; it does not submit line items.

## A submitted refund is not a settled refund

[PaymentRefund](../../vue/src/TransactionDetails/components/PaymentRefund/PaymentRefund.vue) shows done or error results for the submission request. Returning from the result refreshes the transaction. `PaymentRefundActions` emits `Completed refund` before awaiting the request, including requests that later fail. Neither that event nor the done screen proves final financial completion.

[PaymentRefundAlerts](../../vue/src/TransactionDetails/components/PaymentDetails/PaymentRefundAlerts.vue) derives completed, in-progress, failed, partial, full, and locked messaging from refund metadata. `useRefundMetadata` separates completed totals from in-progress and failed attempts; failed attempts do not count as refunded money. The submit action also requires an amount greater than zero and no more than the refundable maximum.

## Custom fields do not replace reserved transaction data

[TransactionDetailsContainer](../../vue/src/TransactionDetails/components/TransactionDetailsContainer.vue) calls the details retrieval callback with one transaction, not an array. It normalizes field aliases using `TX_DETAILS_FIELDS_REMAPS`, excludes hidden custom fields, and does not allow returned custom values to override `TX_DETAILS_RESERVED_FIELDS_SET` in the [constants](../../domain/src/TransactionDetails/constants.ts).

The container clears custom data on an ID change and ignores late customization results from older requests. Preserve these checks when changing asynchronous retrieval. Button-type extra fields become actions rather than ordinary property rows.

## Tabs depend on transaction data

[PaymentDetails](../../vue/src/TransactionDetails/components/PaymentDetails/PaymentDetails.vue) shows Summary when the amount breakdown warrants it, Details for properties, and Timeline when events exist. The tab bar appears only when more than one tab is available.

The [property builder](../../domain/src/TransactionDetails/paymentDetailsItems.ts) handles the account, refund reason for refund transactions, and reference values, including copyable reference ID, merchant reference, and PSP reference. Missing optional data must not create fabricated values.

## Dates follow the transaction's balance account

The status box and timeline format dates using the transaction's balance account time zone, with the i18n time zone as fallback. This applies to standalone and embedded details. Navigating from a refund to its payment uses the fetched record's account, not an overview filter as an independent source of time-zone state.

## Shared behaviors

The title is hidden inside the overview modal; standalone title visibility follows appearance. Unknown status, category, transaction-type, and refund-reason labels fall back to their source values through [translation helpers](../../domain/src/TransactionDetails/translations.ts).

Refund analytics include `Switched to refund view`, `Cancelled refund`, and `Completed refund`; the completion event includes `isFullRefund` and `refundReason`. Domain events use `Transaction component` / `Transaction details`; the standalone element's shared Core event subcategory is `Details`. Embedded landed-page events add `fromPage: 'Transactions overview'`.
