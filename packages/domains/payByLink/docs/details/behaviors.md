---
verified_against:
    v2: '859d89adf76432db28c49b888f6c910e8e3b15f4'
---

# Payment link details: implementation behaviors

Behaviors to keep in mind when changing this component, with the surrounding code and flows in [architecture](architecture.md); they reflect current choices and can change with future requirements. Items marked **public contract** would affect the external public API in a non-backwards-compatible way and must stay intact.

## Loading follows the `id`

- A request starts when `id` is set and `getPayByLinkPaymentLinkById` is available; changing `id` clears the previous data and starts a new request.
- An in-flight request is aborted when `id` changes or the component unmounts, and its result is ignored.
- The country dataset (by locale) loads in parallel. Shopper, billing, and shipping country codes are replaced with names; a code with no match, or a failed dataset request, shows the raw code.

## Actions depend on status and endpoint

| Action         | Shown when                                                                                                      |
| -------------- | --------------------------------------------------------------------------------------------------------------- |
| **Copy link**  | The browser exposes `navigator.clipboard`. The label switches to a confirmation for 3 seconds and is announced. |
| **Expire now** | The status is not `expired` or `completed`, **and** `expirePayByLinkPaymentLink` is available to the session.   |

- A `paymentPending` link can still be expired.
- Confirming sends `expirePayByLinkPaymentLink`; on failure an alert shows on the confirmation screen and the user can retry or go back. On success the screen switches to the success view; **Show details** refetches the link so the new `expired` status and activity entry appear.

## Status tags and activity

- Status tag variants: `active` info, `completed` success, `expired` neutral, `paymentPending` warning ([constants.ts](../../domain/src/PaymentLinkDetails/constants.ts)). An unknown status falls back to neutral.
- Activity entries map to a title and a timeline color: created (green), expired (red), payment attempt (blue). Expired entries add a reason: maximum attempts reached, manually expired, or expiration date reached.

## Tabs and rows

- Tabs are **Link information**, **Shopper information**, and **Activity**.
- Rows with an empty value are omitted rather than shown blank.
- Copyable rows: payment link ID (also rendered as a link to the payment page), shopper full name, email, phone, and the street, house number, city, and postal code of each address. Shipping and billing copy buttons keep distinct accessible names.

## Redacted data

- When any value of the shipping or billing address equals the backend marker `***REDACTED***`, the address section is dropped and a single row in **Shopper information** shows `********` for that address. Partially redacted addresses are therefore never rendered field by field.
- The marker constants live in [constants.ts](../../domain/src/constants.ts).

## Errors

[getPaymentLinkErrorMessageContent](../../domain/src/PaymentLinkDetails/utils.ts) maps the failure:

| Condition            | Result                                                                                       |
| -------------------- | -------------------------------------------------------------------------------------------- |
| No error but no data | "Unexpected error" with the contact-support message.                                         |
| No error code        | "Something went wrong", the details-unavailable message, retry text, and a refresh action.   |
| Error code `500`     | "Something went wrong", the details-unavailable message, the error code with the request ID. |
| Any other code       | "Unexpected error" with the contact-support message.                                         |

- The contact-support action appears only for non-refresh errors and only when `onContactSupport` is provided.

## Shared behaviors

- Landed-page events use category `Payment link component` and subcategory `Payment link details`; the event fires once data has loaded, and the names are **public contract** for analytics consumers.
- The title is hidden when shared appearance hides titles and when the component renders inside a modal; inside a modal the title follows the screen (details, expiration confirmation, none on success).
- The `id` accepted here is the same `paymentLinkId` the Overview passes to `onRecordSelection`; that identity is **public contract**.
