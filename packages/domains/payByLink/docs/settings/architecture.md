---
verified_against:
    v2: '859d89adf76432db28c49b888f6c910e8e3b15f4'
---

# Payment link settings: architecture

The flows below rely on the rules in [behaviors](behaviors.md); props and setup are in [integration](integration.md).

## Code navigation

The tree is relative to `vue/src/PaymentLinkSettings/`.

```text
PaymentLinkSettings/
├── PaymentLinkSettingsElement.ts
├── components/
│   ├── PaymentLinkSettingsContainer.vue   # Builds the menu, provides the shared context
│   ├── PaymentLinkSettings.vue            # Layout, store errors, sidebar vs content
│   ├── StoreSelector.vue, SecondaryNav.vue
│   ├── PaymentLinkSettingsContent.vue     # Permission check, picks theme or terms
│   ├── PaymentLinkThemeContainer.vue, ThemeForm.vue, LogoInput.vue, LogoPreview.vue
│   ├── TermsAndConditionsContainer.vue, TermsAndConditions.vue, Requirements*.vue
│   ├── SettingsActionButtons.vue          # Save and go back
│   └── SettingsError.vue, LoadingSkeleton.vue
├── composables/
│   ├── context.ts                         # Provided state shared by all child components
│   ├── useStores.ts, useStoreTheme.ts, useStoreTermsAndConditions.ts
│   ├── useSaveAction.ts, useSettingsPermission.ts
│   └── useTermsRequirementsConfig.ts
└── utils/                                 # Theme payload, error content, image helpers
```

Framework-free logic lives in [domain/src/PaymentLinkSettings](../../domain/src/PaymentLinkSettings/): menu items, upload limits, logo dimensions, type guards, and URL validation.

## Where to start

| Looking for                              | Start here                                                                                                                                                                                                                                                             |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public exports and props types           | [Publish barrel](../../publish/src/index.ts), [Vue types](../../vue/src/PaymentLinkSettings/types.ts), [domain types](../../domain/src/PaymentLinkSettings/types.ts)                                                                                                   |
| Mounting and shared state                | [PaymentLinkSettingsElement.ts](../../vue/src/PaymentLinkSettings/PaymentLinkSettingsElement.ts), [context.ts](../../vue/src/PaymentLinkSettings/composables/context.ts)                                                                                               |
| Menu, store selection, mobile navigation | [PaymentLinkSettingsContainer.vue](../../vue/src/PaymentLinkSettings/components/PaymentLinkSettingsContainer.vue), [PaymentLinkSettings.vue](../../vue/src/PaymentLinkSettings/components/PaymentLinkSettings.vue)                                                     |
| Permissions                              | [useSettingsPermission.ts](../../vue/src/PaymentLinkSettings/composables/useSettingsPermission.ts), [PaymentLinkSettingsContent.vue](../../vue/src/PaymentLinkSettings/components/PaymentLinkSettingsContent.vue)                                                      |
| Theme form, logo upload                  | [ThemeForm.vue](../../vue/src/PaymentLinkSettings/components/ThemeForm.vue), [LogoInput.vue](../../vue/src/PaymentLinkSettings/components/LogoInput.vue), [constants.ts](../../domain/src/PaymentLinkSettings/constants.ts)                                            |
| Terms and conditions, requirements       | [TermsAndConditions.vue](../../vue/src/PaymentLinkSettings/components/TermsAndConditions.vue), [Requirements.vue](../../vue/src/PaymentLinkSettings/components/Requirements.vue), [termsRequirementsConfig.json](../../domain/src/config/termsRequirementsConfig.json) |
| Saving                                   | [useSaveAction.ts](../../vue/src/PaymentLinkSettings/composables/useSaveAction.ts), [getThemePayload.ts](../../vue/src/PaymentLinkSettings/utils/getThemePayload.ts)                                                                                                   |
| Error content                            | [getSettingsErrorMessage.ts](../../vue/src/PaymentLinkSettings/utils/getSettingsErrorMessage.ts)                                                                                                                                                                       |
| Mock requests and scenario data          | [Handlers](../../mocks/mock-server/payByLink.ts), [mock data](../../mocks/mock-data/config.ts)                                                                                                                                                                         |
| Stories and tests                        | [Stories](../../vue/stories/PaymentLinkSettings/), [integration tests](../../vue/tests/integration/PaymentLinkSettings/), [domain unit tests](../../domain/src/PaymentLinkSettings/utils.test.ts)                                                                      |

## Where to make a change

Follow the shared [Stories and tests guide](../../../../../docs/coding-standards/testing.md) when adding coverage.

| Change                  | Start here                                                                                                                                                                                                                                                                                                                                                              | Cover                                                                                    |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Add a settings section  | [constants.ts](../../domain/src/PaymentLinkSettings/constants.ts) (`menuItem`, `MENU_ITEMS`), [context.ts](../../vue/src/PaymentLinkSettings/composables/context.ts), [PaymentLinkSettingsContent.vue](../../vue/src/PaymentLinkSettings/components/PaymentLinkSettingsContent.vue), [useSaveAction.ts](../../vue/src/PaymentLinkSettings/composables/useSaveAction.ts) | Permission rule, fetch-on-select, save, reset on switch, mobile navigation, translations |
| Logo limits             | [constants.ts](../../domain/src/PaymentLinkSettings/constants.ts), [LogoInput.vue](../../vue/src/PaymentLinkSettings/components/LogoInput.vue)                                                                                                                                                                                                                          | Both logo types, size and file-type errors, removing an uploaded logo                    |
| Terms requirements text | [termsRequirementsConfig.json](../../domain/src/config/termsRequirementsConfig.json), [source translations](../../vue/translations/)                                                                                                                                                                                                                                    | Local fallback and the CDN copy                                                          |
| Public API              | [Publish barrel](../../publish/src/index.ts), [Vue publish barrel](../../vue/publish/src/index.ts)                                                                                                                                                                                                                                                                      | Update prop types and barrels together, including `pnpm run check-publish-contract`      |
| Translations            | [Source catalogs](../../vue/translations/), [where copy lives](../../../../../docs/coding-standards/translations.md#where-does-the-copy-live)                                                                                                                                                                                                                           | Update source copy and English instructions; run the translation checks                  |

## Internal embedding options

`embeddedInOverview`, `hideTitle`, `navigateBack`, and `settingsItems` exist only on `PaymentLinkSettingsComponentProps` in [Vue types](../../vue/src/PaymentLinkSettings/types.ts). Creation uses `settingsItems: ['termsAndConditions']` and `navigateBack` for its terms-and-conditions detour; these are not public constructor options.

## Load and save settings

```mermaid
flowchart TD
    Element["PaymentLinkSettingsElement"] --> Container["PaymentLinkSettingsContainer"]
    Container --> Context["providePaymentLinkSettings"]
    Context --> Stores["useStores: getPayByLinkStores"]
    Context -->|"Theme selected"| Theme["useStoreTheme: getPayByLinkTheme"]
    Context -->|"Terms selected"| Terms["useStoreTermsAndConditions: getPayByLinkSettings"]
    Theme --> ThemeForm["ThemeForm"]
    Terms --> TermsForm["TermsAndConditions"]
    ThemeForm -->|"payload + validity"| Context
    TermsForm -->|"payload + validity"| Context
    Context --> Save["useSaveAction"]
    Save -->|"multipart/form-data"| UpdateTheme["updatePayByLinkTheme"]
    Save -->|"application/json"| SaveSettings["savePayByLinkSettings"]
```

- The forms never call the API themselves. They publish a payload and a validity flag to the shared context; `useSaveAction` sends whichever matches the active menu item.
- Data is fetched only for the **selected menu item** and **selected store**, and refetched when either changes.
