---
verified_against:
    v2: '859d89adf76432db28c49b888f6c910e8e3b15f4'
---

# Translations

[SDK coding standards](README.md)

## Where does the copy live?

Write user-facing text, including accessible labels, in the [domain's source catalogue](../../packages/domains/reports/vue/translations/en-US.json) under `vue/translations/`. Sort it with `pnpm run translations:sort <file>`, then run `pnpm run translations:sync` rather than editing the [SDK delivery catalogues](../../packages/sdk/translations/) by hand.

See [how translations work](../architecture/translations.md) for the path from these files to the screen.

## Can this be translated as a whole?

Use the agreed product term consistently. Reuse a translation when the meaning and context match. Translate a complete sentence and pass values through `i18n.get` so translators can control word order and punctuation.

For example, Reports defines `The error code is %{requestId}` as one message. Pass the ID as a named value instead of appending it to the translated text:

```ts
i18n.get('reports.common.errors.errorCode', { values: { requestId } });
```

For a list, use a locale-aware formatter as in [Capital's term formatter](../../packages/domains/capital/vue/src/CapitalOffer/composables/useFormatTerm.ts).

In review: [Sentence fragments](https://github.com/Adyen/adyen-platform-experience-web/pull/1673#discussion_r4695701493), [formatting a list](https://github.com/Adyen/adyen-platform-experience-web/pull/1669#discussion_r4694129849).
