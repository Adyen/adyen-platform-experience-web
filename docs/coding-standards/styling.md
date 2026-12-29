---
verified_against:
    v2: 'eca1d12a43082c2e7ff6f5ffdf15e2474afa7090'
---

# Styling

[SDK coding standards](README.md)

## Vue, Bento and styles

Write Vue 3 single-file components with `<script setup lang="ts">`. Check the props, slots and events of `@adyen/bento-vue3` before building a control or styling one from scratch. For example, let `BentoTypography` handle the text variant and use a CSS module for the local colour.

This is the description from [ReportsOverview.vue](../../packages/domains/reports/vue/src/ReportsOverview/components/ReportsOverview.vue), with the surrounding layout omitted:

```vue
<script setup lang="ts">
import { BentoTypography } from '@adyen/bento-vue3';
import { useCoreContext } from '@integration-components/core/vue';
import styles from './ReportsOverview.module.scss';

const { i18n } = useCoreContext();
</script>

<template>
    <BentoTypography variant="body" :class="styles.description">
        {{ i18n.get('reports.overview.generateInfo') }}
    </BentoTypography>
</template>
```

Keep `*.module.scss` beside the component, import it as `styles` and bind classes through the module. Use `style.token()` for colours, spacing, borders and typography so the component respects the host's theme. For example, in [ReportsOverview.module.scss](../../packages/domains/reports/vue/src/ReportsOverview/components/ReportsOverview.module.scss):

```scss
@use '@integration-components/style' as style;

.description {
    color: style.token(color-label-secondary);
    margin-bottom: style.token(spacer-040);
}
```

Avoid global selectors. If a Bento limitation requires an override, scope it to the component and explain why. Check keyboard navigation and accessible names at narrow container widths too. The [Reports table](../../packages/domains/reports/vue/src/ReportsOverview/components/ReportsTable.vue) hides the download button's text when space is tight but keeps its translated `aria-label`.

In review: [Typography instead of custom styles](https://github.com/Adyen/adyen-platform-experience-web/pull/1473#discussion_r4269147937), [modal label](https://github.com/Adyen/adyen-platform-experience-web/pull/1538#discussion_r4357796232).

## What moves when data arrives?

Compare loading, empty and populated states in both narrow and wide containers. Reserve space for controls that will appear. When the layout is predictable, match the skeleton to the loaded rows or cards. Omit empty labels and wrappers when their content is absent.

A skeleton that matches the desktop layout can still push controls down when cards stack in a sidebar.

In review: [Header jump](https://github.com/Adyen/adyen-platform-experience-web/pull/1529#discussion_r4323619380), [narrow layouts](https://github.com/Adyen/adyen-platform-experience-web/pull/1637#discussion_r4615983981).
