---
verified_against:
    v2: 'eca1d12a43082c2e7ff6f5ffdf15e2474afa7090'
---

# Translations

Each domain owns its text. The SDK merges the domain catalogs into one catalog per locale, ships them with the package and publishes them to the CDN. At runtime, [`Localization`](../../packages/shared/core/src/Localization/Localization.ts) picks the text for each key.

**English comes from the installed SDK version. Other languages come from the CDN.** An English text change therefore needs an SDK release, while a new translation can reach integrations that are already live.

This page covers how text moves from a domain to the screen. For related topics, see:

- [Translation standards](../coding-standards/translations.md) for writing text.
- [i18n patterns](../../.agents/patterns/i18n.md) for key names, plurals and formatting.
- [CDN runtime data](cdn-translations-datasets-and-domain-configuration.md) for the CDN paths.

## From source to screen

```mermaid
flowchart TD
    Domain["Domain catalogs"] -->|translations:sync| SDK["SDK catalogs"]
    SDK -->|Upload English| Smartling
    Smartling -->|Download other locales| SDK
    SDK -->|translations:split| Domain
    SDK -->|SDK build| Bundle["npm package and CDN bundle"]
    SDK -->|Package assets| CDN["CDN catalogs"]
    Bundle --> Runtime["Localization"]
    CDN --> Runtime
    Overrides["Integrator's translations option"] --> Runtime
    Runtime --> Text["i18n.get(key)"]
```

| Files                                                                                                          | Contents                                                          | Who changes them                                                                                                     |
| -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `packages/domains/<domain>/vue/translations/en-US.json`                                                        | The domain's English text. Every key starts with the domain name. | Developers                                                                                                           |
| `packages/domains/<domain>/vue/translations/{locale}.json`                                                     | The domain's translated text.                                     | The download workflow                                                                                                |
| [`packages/sdk/translations/{locale}.json`](../../packages/sdk/translations/)                                  | All domain catalogs merged into one file per locale.              | [`translations:sync`](../../scripts/process-translations/sync-sdk-catalogs.mjs), which the pre-commit hook also runs |
| [`packages/sdk/translations/en-US.instructions.json`](../../packages/sdk/translations/en-US.instructions.json) | Context for translators, by key.                                  | Developers                                                                                                           |
| [`packages/sdk/translations/bento/`](../../packages/sdk/translations/bento/)                                   | Text for Bento components, with its own instructions file.        | Developers for English, the download workflow for other locales. `translations:sync` does not touch this folder.     |

## How the runtime picks the text

[Core](core.md) waits for the catalogs to load before `AdyenPlatformExperience()` resolves. `i18n.get(key)` then uses the first match:

1. The integrator's `translations` for the active locale.
2. The catalog for the active locale. This is the CDN catalog, or the bundled one if the request fails.
3. The bundled `en-US` catalog.
4. The key itself, so a missing key is visible in the interface.

The SDK never requests `en-US` from the CDN. For other locales, it caches each CDN catalog in memory for five minutes.

**The runtime does not merge the CDN catalog with the bundled catalog for the same locale.** If the CDN catalog loads but lacks a key, the user sees English, even when the installed version includes a translation.

### Changing text without breaking older versions

All SDK versions within a major read the same CDN catalogs, so an older version can receive newer translations. Within a major:

- **Keep existing keys.** Removing or renaming a key makes older versions show English to users of every other language. It also disables integrators' overrides for that key. Renaming a key is a [breaking change](versioning-and-support.md#what-counts-as-a-breaking-change).
- **Keep placeholder names.** An older version does not know a renamed placeholder and leaves a blank in its place.
- **Use a new key when the meaning changes.** Older versions would otherwise show the new meaning in the old context.

### Locales the SDK does not ship

The SDK ships the locales in [`SUPPORTED_LOCALES`](../../packages/shared/core/src/Localization/constants/localization.ts). For any other locale, it chooses the text and the date and number format separately:

| `locale` option | Text                                               | Dates and amounts |
| --------------- | -------------------------------------------------- | ----------------- |
| `es`            | `es-ES`                                            | `es-ES`           |
| `es-AR`         | `es-ES`, the shipped locale with the same language | `es-AR`           |
| `ja-JP`         | `en-US`, because no shipped locale matches         | `ja-JP`           |

Integrators can add a language by passing its text in `translations`. Any key they leave out follows the lookup order above.

Overrides apply to the exact active locale. With `locale: 'es-AR'`, the SDK ignores overrides under `es-ES`.

## Text inside Bento components

Bento components read their own keys, such as `bento.alert.close`, through `vue-i18n`. Core loads the SDK's Bento catalogs in a second `Localization` instance, and [`UIElement`](../../packages/shared/core/src/vue/UIElement.ts) passes the text to each Vue app.

[`bentoTranslations.ts`](../../packages/shared/core/src/vue/bentoTranslations.ts) maps most Bento keys to a domain key, so that a domain or an integrator can replace the text:

- `BENTO_DOMAIN_OVERRIDES` maps a Bento key to the same key in every domain. In Transactions, `bento.alert.close` maps to `transactions.common.close.label`. Most of these domain keys have no entry in our catalogs. In that case, Bento uses the SDK's Bento text unless the integrator supplies the key.
- `BENTO_COMPONENT_DOMAIN_OVERRIDES` maps a Bento key for specific components, such as the date filter in overviews. These domain keys must exist: without one, the element reports an error and does not apply the Bento text.

**Integrators must override the domain key.** Core does not pass `translations` to the Bento instance, so a `bento.*` key in that option has no effect. Integrators cannot replace the few Bento keys that have no mapping.

A domain text can only use placeholders that the Bento text also has. Otherwise, the runtime keeps the Bento text.

## Changing the locale or overrides

```ts
await core.update({ locale: 'de-DE' });
await core.update({ translations: { 'de-DE': { 'transactions.overview.title': 'Zahlungen' } } });
```

- `core.update()` loads the catalogs first, then updates the mounted elements created with that Core.
- **Each element remounts its component.** The session stays active, but the component loses local state such as unsaved form input.
- A new `translations` value replaces the previous one. Pass every override that should stay active.

## Getting text translated

1. **Change the English text.** Edit the domain's `en-US.json`, run `pnpm run translations:sync` and add or update the entry in `en-US.instructions.json`. Until the translations arrive, users of other languages see English for a new key and the old translation for a changed one.
2. **Upload.** Run [Upload translations](../../.github/workflows/upload-translations.yml) on `develop`. It sends the SDK and Bento English catalogs with their instructions to Smartling, our translation service. Select `authorize_job` or authorize the job in Smartling; otherwise, translation does not start.
3. **Download.** Once the job is complete, run [Download translations](../../.github/workflows/download-translations.yml) on `develop`. It replaces the locale files, [splits them](../../scripts/process-translations/split-sdk-catalogs.mjs) back into the domains and opens or updates a PR.
4. **Publish.** The next release includes the translations in the package. A stable release also updates the shared CDN archive, which someone must then [upload to the CDN](release-process-and-distributions.md#releasing-the-current-major).

**Correct translations in Smartling, not in the repository.** The next download replaces the complete file and can overwrite manual changes.

To publish translations between releases, run [Upload assets to release tag](../../.github/workflows/upload-assets-to-release-tag.yml) with a commit on `main`, then upload the archive to the CDN. The `live` channel accepts only stable versions. This archive also contains the images, datasets and domain configuration from that commit.

The [packaging script](../../scripts/upload-assets/build-translations-tree.mjs) also writes an `index.json` next to the `locales/` folder. It lists the English text, translator instructions and placeholders for each key, as a reference for anyone writing custom translations.

## Checks on every PR

| Check                                                                                               | What it catches                                                                                 |
| --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `pnpm run translations:check`                                                                       | SDK catalogs that do not match the domain catalogs.                                             |
| `pnpm run translations:grammar`                                                                     | English keys that break the [naming rules](../../scripts/process-translations/key-grammar.mjs). |
| `pnpm run translations:keys`                                                                        | Code that uses a key missing from the English catalogs.                                         |
| [`validate-sdk-instructions.mjs`](../../scripts/process-translations/validate-sdk-instructions.mjs) | New or changed English text without new instructions, and instructions for removed keys.        |
| [`keyspace-report.mjs`](../../scripts/process-translations/keyspace-report.mjs)                     | Nothing. It lists added, removed and renamed keys for the reviewer.                             |

**These checks do not flag a key that is missing from another locale.** Users see English for it until the next download.

## Working locally

Storybook reads English from the SDK catalogs in the repository, not from the domain catalogs. Run `pnpm run translations:watch` in a second terminal to sync domain changes as you edit.

**To see your local changes in other languages, set `USE_CDN=false` in `envs/.env` and restart Storybook.** The [environment template](../../envs/env.default) sets it to `true`, which loads the other languages from the test CDN channel.

## Adding a locale

1. Add the locale to [`.i18nrc`](../../.i18nrc), which the scripts and the Smartling workflows read.
2. Add it to [`SUPPORTED_LOCALES`](../../packages/shared/core/src/Localization/constants/localization.ts).
3. Create `packages/sdk/translations/{locale}.json` and `packages/sdk/translations/bento/{locale}.json`, each containing `{}`. The sync fails if the SDK file does not exist.
4. Import both files in [`packages/sdk/src/translations.ts`](../../packages/sdk/src/translations.ts), and import the SDK file in [`local.ts`](../../packages/shared/core/src/translations/local.ts).
5. Add it to the Storybook [locale menu](../../packages/tools/storybook/src/shared/previewDefaults.ts).
6. Upload and download the translations. The download creates the domain catalogs.

To add a domain, follow the [new domain checklist](domains-and-subcomponents.md#new-domain).
