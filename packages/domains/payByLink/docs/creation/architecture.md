---
verified_against:
    v2: '859d89adf76432db28c49b888f6c910e8e3b15f4'
---

# Payment link creation: architecture

The flows below rely on the rules in [behaviors](behaviors.md); props and setup are in [integration](integration.md).

## Code navigation

The tree is relative to `vue/src/PaymentLinkCreation/`.

```text
PaymentLinkCreation/
├── PaymentLinkCreationElement.ts
├── components/
│   ├── PaymentLinkCreationContainer/       # Loading shell, Creation → Success → Details state
│   ├── PaymentLinkCreationFormContainer/   # Wizard, form data fetching, submit, step renderer
│   ├── Form/
│   │   ├── StoreForm/                      # Store picker, terms-and-conditions alert
│   │   ├── PaymentDetailsForm/             # Amount, validity, reference, link type, description, delivery date
│   │   ├── CustomerDetailsForm/            # Shopper, phone, language, addresses
│   │   ├── Summary/                        # Read-only review before submit
│   │   └── FormSuccess/                    # Copy link, show details
│   └── fields/                             # Shared field wrappers (text, select, store)
└── composables/                            # Wizard context, allowed-options handling
```

Framework-free logic lives in [domain/src/PaymentLinkCreation](../../domain/src/PaymentLinkCreation/): step and field config ([formSteps.ts](../../domain/src/PaymentLinkCreation/formSteps.ts)), validation ([schema.ts](../../domain/src/PaymentLinkCreation/schema.ts)), payload building ([values.ts](../../domain/src/PaymentLinkCreation/values.ts)), summary values, and limits ([constants.ts](../../domain/src/PaymentLinkCreation/constants.ts)).

## Where to start

| Looking for                                     | Start here                                                                                                                                                                                                                                                         |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public exports and props types                  | [Publish barrel](../../publish/src/index.ts), [Vue types](../../vue/src/PaymentLinkCreation/types.ts), [domain types](../../domain/src/PaymentLinkCreation/types.ts)                                                                                               |
| Mounting and state (creation, success, details) | [PaymentLinkCreationElement.ts](../../vue/src/PaymentLinkCreation/PaymentLinkCreationElement.ts), [container](../../vue/src/PaymentLinkCreation/components/PaymentLinkCreationContainer/PaymentLinkCreationContainer.vue)                                          |
| Data fetching (stores, configuration, settings) | [usePaymentLinkFormData.ts](../../vue/src/PaymentLinkCreation/components/PaymentLinkCreationFormContainer/usePaymentLinkFormData.ts)                                                                                                                               |
| Wizard state, validation calls, payload         | [usePaymentLinkWizard.ts](../../vue/src/PaymentLinkCreation/components/PaymentLinkCreationFormContainer/usePaymentLinkWizard.ts), [wizardContext.ts](../../vue/src/PaymentLinkCreation/composables/wizardContext.ts)                                               |
| Steps, which fields exist, visibility rules     | [formSteps.ts](../../domain/src/PaymentLinkCreation/formSteps.ts)                                                                                                                                                                                                  |
| Validation rules and limits                     | [schema.ts](../../domain/src/PaymentLinkCreation/schema.ts), [constants.ts](../../domain/src/PaymentLinkCreation/constants.ts)                                                                                                                                     |
| Submit, errors, terms-and-conditions detour     | [PaymentLinkCreationForm.vue](../../vue/src/PaymentLinkCreation/components/PaymentLinkCreationFormContainer/PaymentLinkCreationForm.vue), [useInvalidFields.ts](../../vue/src/PaymentLinkCreation/components/PaymentLinkCreationFormContainer/useInvalidFields.ts) |
| Option lists and single-option preselection     | [useAllowedOptions.ts](../../vue/src/PaymentLinkCreation/composables/useAllowedOptions.ts), [fields](../../vue/src/PaymentLinkCreation/components/fields/)                                                                                                         |
| Mock requests and scenario data                 | [Handlers](../../mocks/mock-server/payByLink.ts), [mock configuration](../../mocks/mock-data/config.ts)                                                                                                                                                            |
| Stories and tests                               | [Stories](../../vue/stories/PaymentLinkCreation/), [integration tests](../../vue/tests/integration/PaymentLinkCreation/), [domain unit tests](../../domain/src/PaymentLinkCreation/)                                                                               |

## Where to make a change

Follow the shared [Stories and tests guide](../../../../../docs/coding-standards/testing.md) when adding coverage.

| Change                              | Start here                                                                                                                                                                                                          | Cover                                                                                                          |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Add or change a field from the form | [formSteps.ts](../../domain/src/PaymentLinkCreation/formSteps.ts), the matching form under [Form/](../../vue/src/PaymentLinkCreation/components/Form/), [schema.ts](../../domain/src/PaymentLinkCreation/schema.ts) | Configuration-driven visibility, required rule, summary row, payload inclusion, prefilled and read-only states |
| Validation                          | [schema.ts](../../domain/src/PaymentLinkCreation/schema.ts), [schema.test.ts](../../domain/src/PaymentLinkCreation/schema.test.ts)                                                                                  | Required, length, amount, validity cap, address sections                                                       |
| Visibility options (public API)     | [types.ts](../../domain/src/PaymentLinkCreation/types.ts), [formSteps.ts](../../domain/src/PaymentLinkCreation/formSteps.ts)                                                                                        | Parent and child keys; update types, docs, and the [publish contract](../../../../../BOUNDARIES.md) together   |
| Submit errors                       | [useInvalidFields.ts](../../vue/src/PaymentLinkCreation/components/PaymentLinkCreationFormContainer/useInvalidFields.ts), [invalidFieldsConfig.json](../../domain/src/config/invalidFieldsConfig.json)              | Mapped and unmapped fields, generic failure, contact support                                                   |
| Public API                          | [Publish barrel](../../publish/src/index.ts), [Vue publish barrel](../../vue/publish/src/index.ts)                                                                                                                  | Update prop types and barrels together, including `pnpm run check-publish-contract`                            |
| Translations                        | [Source catalogs](../../vue/translations/), [where copy lives](../../../../../docs/coding-standards/translations.md#where-does-the-copy-live)                                                                       | Update source copy and English instructions; run the translation checks                                        |

## Callback payload mismatch

The public `onCreate` type in [domain types](../../domain/src/PaymentLinkCreation/types.ts) declares `PaymentLinkCreationFormValues`, but the [container](../../vue/src/PaymentLinkCreation/components/PaymentLinkCreationContainer/PaymentLinkCreationContainer.vue) passes `PaymentLinkCreatedData`: the submitted form values plus a `paymentLink` property holding the backend response. Preserve that runtime payload, which gives the host the generated URL and ID. Aligning the public callback type with the runtime payload needs a separate type fix.

## Create a payment link

```mermaid
flowchart TD
    Element["PaymentLinkCreationElement"] --> Container["PaymentLinkCreationContainer"]
    Container --> Data["usePaymentLinkFormData"]
    Data --> Stores["getPayByLinkStores"]
    Data -->|"selected store"| Config["getPayByLinkConfiguration"]
    Data -->|"selected store"| Settings["getPayByLinkSettings"]
    Data -->|"address or country fields exist"| Countries["countries + CDN country dataset"]
    Container --> Form["PaymentLinkCreationForm"]
    Form --> Wizard["usePaymentLinkWizard"]
    Wizard -->|"Continue: validate step"| Wizard
    Wizard -->|"Submit: getApiPayload"| Create["createPBLPaymentLink"]
    Create -->|"success"| Success["FormSuccess"]
    Create -->|"failure"| Error["Alert with mapped invalid fields"]
    Success -->|"Show details"| Details["PaymentLinkDetails"]
```

- The first load is gated by a skeleton; later requests (for example, changing the store) never reset the wizard.
- Configuration and settings are fetched for the **selected store**, so changing the store refreshes which fields exist.

## Container states

```mermaid
stateDiagram-v2
    [*] --> Creation
    Creation --> Success: createPBLPaymentLink succeeds
    Success --> Details: Show details (no onShowDetails)
    Success --> Success: Copy link
```

- **Creation** → **Success** fires `onCreate` once and stores the link URL and ID.
- **Success** → **Details** renders [`PaymentLinkDetails`](../details/integration.md) in place. An internal `onShowDetails` callback can replace this transition (the Overview does not use it).
