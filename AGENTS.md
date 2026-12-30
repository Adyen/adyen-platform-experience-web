# AGENTS.md: Adyen Platform Experience Web

## Project Snapshot

Vue 3 component SDK (`@adyen/adyen-platform-experience-web`), published to npm and served from a CDN.
The repository is a pnpm workspace managed with Nx. Stack: Vue 3, TypeScript (strict), Vite, CSS Modules (SCSS), Bento components and Storybook.

- `docs/` holds the project documentation for people and agents. It is the source of truth for architecture and coding standards.
- `.agents/` holds detailed working notes that `docs/` does not cover.

Use the [documentation index](#documentation-index) to find the right file, and read it before changing that area.

## Setup and Commands

Use Node.js 24 and pnpm 11 to match CI.

```bash
pnpm install                # Install dependencies
pnpm start                  # Storybook dev server + type watcher
pnpm run build              # Build the npm package (ES + CJS output, types, skills CLI) into dist/
pnpm run build:cdn          # Build the CDN bundle (ESM entry + lazy chunks verified through an SRI manifest) into dist-cdn/
pnpm run types:check        # Type-check every package
pnpm run lint               # ESLint + Stylelint
pnpm run test -- --run      # Vitest unit tests, single run (add a path to run part of the suite)
pnpm run test:integration   # Playwright integration tests (builds and serves Storybook if it isn't running)
pnpm run test:contract      # Playwright contract tests against the real API (needs credentials)
pnpm run format             # Prettier, writes to src/ and packages/
```

## Repository Layout

| Path                                                      | Contents                                                                           |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `packages/domains/<domain>/domain/`                       | Framework-neutral business logic, types and contract tests                         |
| `packages/domains/<domain>/vue/`                          | Vue components, composables, stories, integration tests and translations           |
| `packages/domains/<domain>/publish/`                      | The domain's public exports                                                        |
| `packages/domains/<domain>/mocks/`                        | The domain's mock data, MSW handlers and endpoint paths                            |
| `packages/shared/core/`                                   | Session, configuration, localization, analytics, HTTP and the Vue provider stack   |
| `packages/shared/composables-vue/`                        | Vue composables and small components shared by domains                             |
| `packages/shared/{assets,lib,style,testing,types,utils}/` | Other shared packages                                                              |
| `packages/sdk/`                                           | SDK entry points, builds, delivery translations and SDK-level tests                |
| `packages/tools/{storybook,cli}/`                         | Storybook application and skills CLI                                               |
| `src/`                                                    | The `AdyenPlatformExperience` factory and global setup. Do not add components here |

Import direction: `sdk` → a domain's `publish` → its `vue` → its `domain` → `shared`. A domain never imports another domain, and shared packages never import domains. ESLint enforces the domain rules but not the ones for shared packages. See [BOUNDARIES.md](BOUNDARIES.md).

## Universal Conventions

- **TypeScript strict** with `noUncheckedIndexedAccess`: all index access returns `T | undefined`
- **Prettier**: 4-space indent, single quotes, 150 char print width, trailing commas `es5`, no parentheses around a single arrow function parameter
- **ESLint**: TypeScript and Vue recommended rules are enforced. Domain `.vue` files have a complexity limit of 15, so move decision-heavy code to composables or `domain/src`
- **Stylelint**: SCSS only, extends `stylelint-config-sass-guidelines`, with alphabetical property order
- **Vue**: Single-file components with `<script setup lang="ts">`. Do not import from other UI frameworks like React or Preact
- **Commits**: Follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) with an imperative-mood description, such as `fix: correct image uploads in payment link settings`; keep the message header under 100 characters
- **Commit body**: Hard-wrap body and footer lines at 100 characters; commitlint (`body-max-line-length`) rejects longer lines
- **Attribution**: Agents must not credit themselves or their harness in commits, PRs, or code: no `Co-Authored-By` trailers, "Generated with …" footers, or similar attributions
- **Branches**: Name branches `<type>/<short-summary>` using `feature/`, `fix/`, or `chore/`, such as `fix/payment-link-image-uploads` or `feature/payment-link-settings`
- **Group branches**: Large features spanning multiple PRs use a `group/<feature-name>` branch (e.g. `group/cash-out`); branch from and open PRs against the group branch, which is kept in sync with `develop` and merged into it when complete
- **PRs**: Fork → branch from `develop` → PR with description → all CI checks must pass
- **Changesets**: Add one with `pnpm changeset` when a change affects the published package
- **a11y**: ARIA attributes, keyboard navigation, and semantic HTML are required

## Security & Secrets

- **Never** commit API keys, tokens, or credentials
- For local development, copy `envs/env.default` to `envs/.env`. Git ignores `envs/.env` and `envs/.env.*`, and Vite loads them
- Do not use `envs/env.local`. Git does **not** ignore it, and nothing loads it
- `API_KEY` and `SESSION_ACCOUNT_HOLDER` go in `envs/.env`. Mocked stories do not need them

## Architecture Overview

An integrator creates a Core instance, passes it to an element, and mounts the element:

```
{Name}Element (extends UIElement)
  → UIElementProvider: CoreProvider → ConfigProvider → EventDispatcherProvider → ComponentAvailabilityGate
    → {Name}Container → presentational components
```

- **`{Name}Element`** is the public class. It passes its container, props and component type to `UIElement`, which mounts one Vue app per element.
- **`UIElementProvider`** supplies shared runtime state and withholds the component until the session grants access to it.
- **`{Name}Container`** fetches data and holds state.
- **Presentational components** receive data and callbacks through props.

→ **Details**: [Core](docs/architecture/core.md), [domains and subcomponents](docs/architecture/domains-and-subcomponents.md), [component states](.agents/patterns/component-states.md)

## Critical Rules

### Data Flow

- Data flows **down** via props; events flow **up** via callbacks.
- Read `i18n`, appearance, environment, and asset and CDN helpers from `useCoreContext()`, and session state and endpoints from `useConfigContext()`. Both come from `@integration-components/core/vue`. Never pass them as props between components.
- Resolve assets through Core's helpers. Never hardcode CDN paths.
- Keep framework-neutral logic in `domain/src`, or in `packages/shared/core/src` outside its `vue/` folder.

### Reuse Before Building

Before creating a UI primitive or composable, check these in order:

1. `@adyen/bento-vue3` for controls, typography, modals, tables, alerts and loading states
2. `@integration-components/composables-vue` for shared pieces such as `EmptyState`, `DataOverviewError`, `useCursorPaginatedRecords` and `useBalanceAccounts` ([full list](packages/shared/composables-vue/src/index.ts))
3. Similar flows in other domains. Move code needed by two domains into a shared package

→ **Details**: [Components and composables](docs/coding-standards/components-and-composables.md)

### Component Prop Types

- Domain `*Props` types hold framework-neutral props. Compose repeated fields from `packages/shared/types/src/`, and use `PaginationProps` from `@integration-components/utils`.
- Vue `*ExternalProps` types are the public constructor types: `UIElementProps<TAppearance> & DomainProps`. Without domain-specific fields, use `UIElementProps` directly.
- Vue `*ComponentProps` types are `Omit<*ExternalProps, 'core' | 'appearance'>`. Use them in containers and components instead of redeclaring fields, and add Vue-only fields only here.

→ **Details**: [Public and internal props](docs/architecture/domains-and-subcomponents.md#public-and-internal-props)

### Text and Translations

Never hardcode user-facing text, including accessible labels:

```typescript
const { i18n } = useCoreContext();

i18n.get('transactions.overview.title'); // Text
i18n.get('key', { values: { n: 5 } }); // With interpolation
i18n.amount(1234, 'EUR'); // Minor units: €12.34
i18n.date(date); // Date
i18n.fullDate(date); // Date with time
```

- Edit the source catalogs in `packages/domains/<domain>/vue/translations/`. `pnpm run translations:sync`, which the pre-commit hook also runs, generates the SDK catalogs in `packages/sdk/translations/` from them.
- Edit text for Bento components directly in `packages/sdk/translations/bento/en-US.json`. The sync does not touch `bento/`, which has its own `en-US.instructions.json`.
- When you add or change English text, add or update its entry in `packages/sdk/translations/en-US.instructions.json`. This file is written by hand, and CI rejects missing entries.
- Sort a catalog with `pnpm run translations:sort <file>`. Without a file it does nothing.

→ **Details**: [i18n patterns](.agents/patterns/i18n.md), [translation standards](docs/coding-standards/translations.md)

### Styling with Bento Design Tokens

- Put styles in a `*.module.scss` file next to the component and bind them with `:class="styles.name"`. Do not add global `adyen-pe-` classes.
- Never hardcode colors, spacing, borders or font sizes. Use tokens:

```scss
@use '@integration-components/style' as style;

.content {
    padding: style.token(spacer-040); // 8px
}
```

→ **Details**: [Design tokens](.agents/patterns/design-tokens.md), [styling standards](docs/coding-standards/styling.md)

### API Types

- Import the generated types from `packages/shared/types/src/api/resources/`. Do **not** use `any` or hand-written interfaces for API data.
- Do **not** edit the generated files. Regenerate them with `pnpm run schemas:generate`.

### Documentation freshness

Shared and domain-specific documents can record the exact source snapshots their claims were verified against:

```yaml
---
verified_against:
    v1: '<full V1 commit SHA>'
    v2: '<full V2 commit SHA>'
---
```

- Include only versions actually verified. An omitted version means unverified, not necessarily incompatible.
- Record full commit SHAs, never branch names or other moving refs. Do not add source-file lists or path mappings to the metadata; the document's claims provide the comparison scope.
- These are verification baselines, not expiry dates or guarantees about later commits.

When asked to check documentation for staleness:

1. Read the current document and its `verified_against` entries. Establish the target source commit for each requested major version; resolve any supplied ref to its full SHA. Do not compare V1 claims against V2 source.
2. Inspect the source at the recorded baseline and target commits using `git show` and a direct `git diff <baseline-sha> <target-sha>`. Follow the document's claims and links to relevant implementations, types, tests, configuration, and shared dependencies, including renamed or moved code. Do not rely only on changes within the domain directory or on the document's own Git history.
3. Verify whether the source changes affect the claims. Changed code is a review signal, not proof of stale documentation. Distinguish outdated descriptions from intentional requirements or historical decisions; do not rewrite guidance merely to match a code violation.
4. Report each stale claim with its document location, version, baseline and target SHAs, source evidence, and proposed correction. State which claims remain accurate and which could not be verified. A review-only request must not change prose or metadata.

When documentation updates are requested:

- Correct verified stale claims while preserving domain-specific details that shared guides do not cover. Preserve unrelated content and metadata.
- Advance only the reviewed version's SHA, and only after checking all claims applicable to that version against the target snapshot. A completed review can advance the SHA even when no prose changes are needed; a partial review must leave it unchanged.
- Do not invent a baseline for missing metadata, an unavailable commit, or an unreviewed version. Report the gap; add an entry only after verifying the applicable claims against an available source snapshot.
- Do not stamp a commit SHA as verified for claims that depend on uncommitted source changes. Wait for a committed snapshot and verify it before advancing the entry.
- Check changed examples and links, then summarize the corrections, verification SHAs, and any remaining uncertainty. Never advance SHAs automatically just because the document was edited.

### Bug fixes

When I report a bug, don't start by trying to fix it. Instead, start by writing a test that reproduces the bug. Then, try to fix the bug and prove it with a passing test.

### Pre-Push Checks

Run this minimum set before pushing. The pre-push hook also runs `pnpm run types:check`.

```bash
pnpm run lint && pnpm run test -- --run && pnpm run build
```

Also run these when they apply:

```bash
pnpm run test:integration        # Larger UI or API changes (slower)
pnpm run check-publish-contract  # Changes to the public exports
pnpm run translations:grammar && pnpm run translations:keys && pnpm run translations:check  # New or renamed translation keys
```

## Documentation Index

### Architecture and Standards (`docs/`)

- **Core, providers, mounting and updates**: [core.md](docs/architecture/core.md)
- **Domain structure, checklists for a new component or domain**: [domains-and-subcomponents.md](docs/architecture/domains-and-subcomponents.md)
- **Sessions and token refresh**: [auth-session.md](docs/architecture/auth-session.md)
- **SDK engineering principles**: [sdk-engineering-principles.md](docs/architecture/sdk-engineering-principles.md)
- **CDN lazy loading and chunk integrity**: [cdn-lazy-loading-and-chunk-integrity.md](docs/architecture/cdn-lazy-loading-and-chunk-integrity.md)
- **Translations, from source to screen**: [translations.md](docs/architecture/translations.md)
- **CDN translations, datasets and configuration**: [cdn-translations-datasets-and-domain-configuration.md](docs/architecture/cdn-translations-datasets-and-domain-configuration.md)
- **Releases and distributions**: [release-process-and-distributions.md](docs/architecture/release-process-and-distributions.md)
- **Versioning and support**: [versioning-and-support.md](docs/architecture/versioning-and-support.md)
- **Coding standards**: [components and composables](docs/coding-standards/components-and-composables.md), [styling](docs/coding-standards/styling.md), [translations](docs/coding-standards/translations.md), [stories and tests](docs/coding-standards/testing.md)
- **Import rules between packages**: [BOUNDARIES.md](BOUNDARIES.md)
- **Architecture decisions**: [docs/adr/](docs/adr/)
- **CI workflows**: [github-actions.md](docs/github-actions.md)

### Working Notes (`.agents/`)

- **Loading, error and unavailable states**: [component-states.md](.agents/patterns/component-states.md)
- **Design tokens**: [design-tokens.md](.agents/patterns/design-tokens.md)
- **i18n methods, key grammar and pluralization**: [i18n.md](.agents/patterns/i18n.md)
- **Storybook stories**: [storybook.md](.agents/patterns/storybook.md)
- **Mock data and MSW handlers**: [mock-data.md](.agents/patterns/mock-data.md)
- **Integration and contract tests**: [integration.md](.agents/testing/integration.md)
- **Unit tests**: [general](.agents/testing/unit-tests/general_testing_guidelines.md), [components](.agents/testing/unit-tests/components_testing_guidelines.md), [composables](.agents/testing/unit-tests/composables_testing_guidelines.md)

### Key Config Files

- **SDK build** (npm and CDN): `packages/sdk/vite.config.ts`
- **Unit tests and bundle analysis**: `vite.config.ts`
- **TypeScript**: `tsconfig.base.json` (shared options and path aliases), `tsconfig.json` in each package
- **Playwright**: `playwright.config.ts` (`local-chrome` runs integration tests, `contract` runs contract tests)
- **Storybook**: `packages/tools/storybook/src/.storybook/vue/main.ts`
- **Nx**: `nx.json`, and `project.json` in each package
- **Shared mock endpoints**: `endpoints/endpoints.ts`
- **Env defaults**: `envs/env.default`
- **Skills CLI**: `packages/tools/cli` is the package's `bin` (`skills show`, `list`, `add`, `sync`, `remove`). `src/cli.ts` (commands, version check), `src/install.ts` (add, sync, remove), `src/prompts.ts` (readline prompts), `src/skills.ts` (shared helpers); tests in `src/*.test.ts` with helpers in `src/__testing__/`. Skill sources live in `packages/tools/cli/skills/`. `pnpm run build` builds the SDK, then the CLI into `dist/cli/` and copies `skills/` into `dist/skills/` with the package version stamped in each `SKILL.md`

### Quick Find Commands

```bash
rg -n "extends UIElement" packages/domains                              # Public element classes
rg -n "export" packages/shared/composables-vue/src/index.ts             # Shared composables and components
rg -n "getTransactions\b" packages -g '*.ts'                            # Where an endpoint is used or mocked
rg --files packages/shared/types/src/api                                # Generated API types
rg --files packages -g '*.test.ts'                                      # Unit tests
rg --files packages -g '*.spec.ts'                                      # Integration and contract tests
rg --files packages -g '*.stories.ts'                                   # Stories
```
