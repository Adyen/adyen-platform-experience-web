---
verified_against:
    v2: '859d89adf76432db28c49b888f6c910e8e3b15f4'
---

# Payment link creation: implementation behaviors

Behaviors to keep in mind when changing this component, with the surrounding code and flows in [architecture](architecture.md); they reflect current choices and can change with future requirements. Items marked **public contract** would affect the external public API in a non-backwards-compatible way and must stay intact.

## Steps

| Step       | Shown when                                                                   | Contents                                                                                                       |
| ---------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `store`    | More than one store, **or** the single store has no terms and conditions yet | Store selector and the terms-and-conditions alert                                                              |
| `payment`  | Always                                                                       | Link validity, amount and currency, merchant reference, link type, description, delivery date                  |
| `customer` | Always                                                                       | Shopper reference, name, email, notification toggles, phone, country, delivery and billing addresses, language |
| `summary`  | Always                                                                       | Read-only review; the primary button becomes **Submit**                                                        |

> **Note:** The contents of the `payment` and `customer` steps depend on the payment link settings of the selected store. The lists above are every field the form **can** show, not what a given user sees: a field the store configuration does not include is not rendered and is not sent, and the configuration also decides which fields are required and which options a select offers. See [fields come from the store's configuration](#fields-come-from-the-stores-configuration).

- With exactly one store **and** provisioned terms, the store step is removed and that store is selected automatically.
- `storeIds` narrows the stores list before this decision, so a one-element `storeIds` behaves like a single store.
- Stepper selection is ignored while a request is loading; going back or selecting a step clears a previous submit error.

## Fields come from the store's configuration

- The backend configuration (`getPayByLinkConfiguration`, per store) decides which fields exist and which are required. A field missing from the response is not rendered and is **not sent**.
- If the configuration request fails, every step after `store` shows an error alert and **Continue/Submit is disabled**.
- Options for selects (currency, link type, validity presets, country, language) come from the configuration or the countries data. A selected value that is not among the allowed options is cleared, and an option list with a single entry is preselected when the field is visible.
- The country and country-dataset requests run only when the configuration contains a delivery address, billing address, or country code. If the dataset request fails the form falls back to an empty list instead of blocking.

## Field configuration

`fieldsConfig.data` prefills values and `fieldsConfig.visibility` controls presentation.

- `data` is flattened into dotted keys (`amount.value`, `shopperName.firstName`, ...) and applied initially and when the defaults reference changes. It only fills keys whose values are still `undefined`, so existing form values are not overwritten.
- Prefilled values that are not allowed (a country that is not in the list, a currency the store does not offer, an invalid delivery date) are discarded rather than shown as errors.
- `visibility` accepts `'hidden'` or `'readOnly'`. For `amount`, `shopperName`, `linkValidity`, `billingAddress`, and `deliveryAddress` it can be a single value for the whole group, or an object per child (for example `amount: { currency: 'readOnly' }`).
- A hidden field is not rendered and is **not validated in the browser**, but a prefilled value is still sent. A hidden field that the backend requires and that has no prefilled value is rejected by the backend, so only hide fields that are optional or prefilled.
- Inside the `billingAddress` and `deliveryAddress` **objects**, a child cannot be hidden individually (only made read-only). To hide address fields, set the address group itself to `'hidden'`.
- The billing/delivery "same address" toggle starts checked unless either address is prefilled.

## Validation runs per step

Validation is a zod schema built from the step's visible fields ([schema.ts](../../domain/src/PaymentLinkCreation/schema.ts)) and runs when the user clicks **Continue** or **Submit**. The amount and link-validity fields additionally re-validate while the user edits them, but only once they already show an error.

| Rule                        | Detail                                                                                                                                                                           |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Required                    | From the configuration. Applies only to visible fields.                                                                                                                          |
| Merchant reference          | 3 to 256 characters.                                                                                                                                                             |
| Shopper reference           | 3 to 256 characters.                                                                                                                                                             |
| Description                 | At most 280 characters.                                                                                                                                                          |
| Shopper first and last name | At most 80 characters each.                                                                                                                                                      |
| Shopper email               | Must look like an email; at most 500 characters.                                                                                                                                 |
| Phone number                | Must start with `+` (country code); at most 32 characters.                                                                                                                       |
| Amount                      | Not negative; a currency is required when the currency field is shown; a required amount cannot be zero.                                                                         |
| Link validity               | Quantity must be a positive whole number and a unit is required. A free-typed ("flexible") duration is capped at 70 days; backend **preset** durations are exempt.               |
| Addresses                   | All-or-nothing: if the section is not required and nothing is filled, it is skipped; if any field is filled (or the section is required), every visible field in it is required. |

> **Note:** These limits are enforced in the browser from [constants.ts](../../domain/src/PaymentLinkCreation/constants.ts). Keep them aligned with the backend's validation, and update the unit tests together with them.

## The payload is built from configuration, not from the form

- Only fields that exist in the configuration response are included; empty values are skipped.
- `amount.value` and `linkValidity.quantity` are converted to numbers.
- The `store` value is sent as the `storeId` path parameter, never in the body.
- The request is sent as `application/json` to `createPBLPaymentLink`.

## Terms and conditions gate creation

- If the selected store has no terms-and-conditions URL, the **store step** shows a warning and the next button is disabled.
- When the session can save settings (`savePayByLinkSettings` exists), the alert has a setup action that swaps the form for [`PaymentLinkSettings`](../settings/integration.md) restricted to terms and conditions. When saving finishes it navigates back and the previously selected store is restored. Without that permission the alert only explains the situation.
- The title switches to the settings title while the detour is open.

## Misconfiguration and errors

- An account with no stores shows a warning alert and disables the next button; with `onContactSupport` it offers a contact-support action.
- A failed stores request does not throw; the form shows the misconfiguration state only when the request succeeds with an empty list.
- A failed submit keeps the user on the summary step. If the error carries `invalidFields`, the alert lists them through `invalidFieldsConfig` (field name and message code). An entry is **dropped from the list** only when neither maps to the config. An unmapped field keeps its raw name; an unmapped message is omitted. Add new backend fields and codes to [invalidFieldsConfig.json](../../domain/src/config/invalidFieldsConfig.json) (and the CDN copy) when the backend introduces them.
- The mapping is requested from the CDN under `payByLink/invalidFieldsConfig` and falls back to the local JSON.

## Success and callbacks

- `onCreate` fires once per successful creation, not on failure and not when the user opens the details afterwards; the once-per-success semantics is **public contract**.
- The success screen offers **Copy link** and **Show details**. The copy label switches to a confirmation for 3 seconds and is announced to screen readers.
- Inside the Overview modal the title is removed on the success screen and replaced by the details title on the details screen, through `onTitleChange`.

## Shared behaviors

- Landed-page events use category `Payment link component` and subcategory `Payment link creation`; the names are **public contract** for analytics consumers.
- Titles are hidden when the shared appearance hides them, and when the form is inside a modal (the modal provides the title).
