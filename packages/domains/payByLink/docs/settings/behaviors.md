---
verified_against:
    v2: '859d89adf76432db28c49b888f6c910e8e3b15f4'
---

# Payment link settings: implementation behaviors

Behaviors to keep in mind when changing this component, with the surrounding code and flows in [architecture](architecture.md); they reflect current choices and can change with future requirements. Items marked **public contract** would affect the external public API in a non-backwards-compatible way and must stay intact.

## Stores and navigation

- The store selector lists the stores allowed by `storeIds`; the first one is selected automatically.
- With several menu items (theme and terms) the sidebar shows the store selector and the menu. With a single item (for example, Creation's terms-only detour) the sidebar is omitted and the content fills the component.
- In a narrow container (below `xs`) the layout is two screens: the menu first, then the content with a **Go back** button; with a single item the content shows directly.
- Switching the menu item or the store discards unsaved edits, the pending payload, and any save status.
- No stores configured shows the `ACCOUNT_MISCONFIGURATION` error; a `storeIds` value matching no store shows `WRONG_STORE_IDS`. Neither offers a retry.

## Permissions are per section

| Section              | Needs both endpoints                               |
| -------------------- | -------------------------------------------------- |
| Theme                | `getPayByLinkTheme` and `updatePayByLinkTheme`     |
| Terms and conditions | `getPayByLinkSettings` and `savePayByLinkSettings` |

- If the active section lacks one of its endpoints, the content shows the section's "could not load" message without a retry, and **Save** is disabled.
- The fetch composables only check for the read endpoint (`getPayByLinkTheme` or `getPayByLinkSettings`), so a session that has the read endpoint but not the write endpoint may still trigger the read request before the permission message is shown.

## Theme

| Field      | Rule                                                                                                        |
| ---------- | ----------------------------------------------------------------------------------------------------------- |
| Brand name | Required. Saving is blocked until it is filled; the missing-name error appears when the user tries to save. |
| Logo       | Optional. JPEG only, at most 50 KB (`51200` bytes), maximum 200 × 200 px.                                   |
| Wide logo  | Optional. JPEG only, at most 50 KB (`51200` bytes), maximum 300 × 30 px.                                    |

- File type, size, and dimensions are enforced by the shared file-uploader component through the limits in [constants.ts](../../domain/src/PaymentLinkSettings/constants.ts). A failed validation removes the file from the payload and shows the matching error.
- Removing an existing logo removes it from the payload and clears its preview.
- The theme is saved as `multipart/form-data` (`brandName`, `logo`, `fullWidthLogo`). After a successful save the form shows the values the backend returned (`brandName`, `logoUrl`, `fullWidthLogoUrl`).

## Terms and conditions

- The field takes a URL. An empty value is accepted by the URL check (it clears the terms); any other value must be parseable by `new URL()`.
- To save a **new or changed** URL the user must tick the requirements confirmation checkbox. Ticking it for the first time opens the requirements view; the sections and items there come from `termsRequirementsConfig`, requested from the CDN under `payByLink` and falling back to the [local JSON](../../domain/src/config/termsRequirementsConfig.json).
- When the URL equals the saved, non-empty value, the checkbox is shown checked and disabled. Editing the URL makes the checkbox editable again, and it must be ticked before saving.
- While the requirements view is open the save and back buttons are hidden.
- Saving sends `{ termsOfServiceUrl }` as JSON. A response without a URL is treated as an empty value.
- When the component was opened with `navigateBack` (Creation's detour), a successful save keeps the button disabled and navigates back after 500 ms.

## Save feedback

- Saving is a single action for the active section. Success and failure show an inline alert, but a validation alert takes precedence over either. With `navigateBack`, success navigates back instead of showing a success alert. A failed save leaves the form editable and keeps the payload.
- The save status is reset when the user switches section or store.
- Validation messages for terms (invalid URL, checkbox not ticked) appear when the user tries to save, not while typing.

## Errors

[getSettingsErrorMessage.ts](../../vue/src/PaymentLinkSettings/utils/getSettingsErrorMessage.ts) maps errors:

| Code                       | Result                                                                                |
| -------------------------- | ------------------------------------------------------------------------------------- |
| `ACCOUNT_MISCONFIGURATION` | Account-configuration text and contact-support message; no refresh.                   |
| `WRONG_STORE_IDS`          | Store-ID text and contact-support message; no refresh.                                |
| `PERMISSION_ERROR`         | The section's "could not load" message; no refresh.                                   |
| `00_500` or any other code | The section's "could not load" message with the error code text and a refresh action. |

`ACCOUNT_MISCONFIGURATION`, `WRONG_STORE_IDS`, and `PERMISSION_ERROR` are raised by the component itself, not returned by the backend.

## Shared behaviors

- Landed-page events use category `Payment link component` and subcategory `Payment link settings`; the event waits until the menu has at least one item, and the names are **public contract** for analytics consumers.
- The title is hidden when shared appearance hides titles, inside a modal, and when `hideTitle` is set (Creation's detour). On narrow containers it is also hidden while the content screen is open.
