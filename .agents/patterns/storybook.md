# Storybook stories

Stories are used to develop components and as the targets of the integration tests.
For what a story should cover, see [stories and tests](../../docs/coding-standards/testing.md#mocked-and-api-connected-stories).

## Where things live

| Path                                                     | Purpose                                                                                                        |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `packages/domains/<domain>/vue/stories/<Component>/`     | `meta.ts` (component, default args, controls), `mocked.stories.ts` and `api.stories.ts`                        |
| `packages/sdk/stories/`                                  | Harness stories for SDK-level concerns such as appearance and metadata                                         |
| `packages/shared/testing/src/storybook-helpers/`         | Story types, shared controls and the session request, from `@integration-components/testing/storybook-helpers` |
| `packages/tools/storybook/src/.storybook/vue/`           | Storybook config. `Container.vue` creates the Core instance and mounts the story's element                     |
| `packages/tools/storybook/src/shared/previewDefaults.ts` | MSW setup, shared toolbar options and loaders                                                                  |

## Running Storybook

```bash
pnpm start                   # Dev server with hot reload + type watcher
pnpm run storybook:build     # Build static Storybook
pnpm run storybook:static    # Build in test mode and serve, as the integration tests do
```

## Mocked stories

Set `mockedApi: true` to answer requests with MSW. Without it, the story calls the real API. Every mocked story starts from the default handlers in `mocks/mock-server/index.ts`. Handlers in `parameters.msw` take precedence over them, so override only what the scenario needs:

```typescript
import { reportsOverviewMeta } from './meta';
import type { Meta } from '@storybook/vue3';
import type { ReportsOverviewExternalProps } from '../../src';
import { ElementProps, ElementStory } from '@integration-components/testing/storybook-helpers';
import { REPORTS_OVERVIEW_HANDLERS } from '../../../mocks/mock-server/reports';

const meta: Meta<ElementProps<ReportsOverviewExternalProps>> = {
    ...reportsOverviewMeta,
    title: 'Mocked/Reports/Reports Overview',
};

export const EmptyList: ElementStory<ReportsOverviewExternalProps> = {
    name: 'Empty list',
    args: { mockedApi: true },
    parameters: {
        msw: { ...REPORTS_OVERVIEW_HANDLERS.emptyList },
    },
};

export default meta;
```

The title and export name form the story ID that specs open: this one is `mocked-reports-reports-overview--empty-list`.

## Adding a story

1. Create `meta.ts` with the component's element class, default args and controls.
2. Create `mocked.stories.ts` with the title `Mocked/<Domain>/<Component>`.
3. Create `api.stories.ts` with the title `API-connected/<Domain>/<Component>` and `session: EMPTY_SESSION_OBJECT` in its args.
4. Add mock data and handlers in the domain's `mocks/` folder; see [mock data](mock-data.md).
5. Add a Playwright spec with the same scenario name; see [integration tests](../testing/integration.md).

Pass Core options such as `translations` through `coreOptions` in `args`.

## Common gotchas

- **API-connected stories need credentials**: set `API_KEY` and `SESSION_ACCOUNT_HOLDER` in `envs/.env`. Git ignores that file. Do not use `envs/env.local`, which Git does not ignore.
- **Requests without a handler reach the network**: MSW logs a console warning and lets them through. Check that the handlers cover every endpoint the component calls.
- **Integration tests target mocked stories**: renaming a story changes its ID. If you change a mocked story, run its specs.
- **Assets**: the default `USE_CDN=true` in `envs/.env` loads translations and datasets from the CDN. Set `USE_CDN=false` to load them from the repository, as the integration tests do.
