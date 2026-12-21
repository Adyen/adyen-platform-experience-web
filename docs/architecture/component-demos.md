# Adding a demo to a public component

Use this guide when adding a domain, publishing a component or changing the API responses a preview uses. The domain team decides **what the preview shows**. The SDK team owns **how it runs and ships**. See [ADR 3](../adr/0003-ship-demo-components-in-the-package.md) for the distribution decision.

The [demo entry](../../packages/sdk/src/demo.ts) is separate from npm and production CDN exports. The foundation check uses a private fixture only. Do not package a demo entry until it has real domain registrations.

## Contributor checklist

### First component in a domain

- [ ] Create `packages/domains/<domain>/demo/index.ts` and `demo/scenarios/default.ts`. Start with `default.ts` even if there is only one scenario. Keep the production `publish/` entry separate.
- [ ] Include `demo/**/*.ts` in the domain's TypeScript project. Check that Git tracks the files: the current [ignore rules](../../.gitignore) exclude directories named `demo`. Narrow that rule when introducing the layout.
- [ ] Register the domain explicitly in the SDK demo entry. Do not scan directories or add a demo export to the production SDK. Then follow the component steps below.

### Every new public component

- [ ] Define a `default` scenario that renders with no consumer options. Reuse the domain's synthetic fixtures and MSW handlers from Storybook and integration tests. Supply any required props, including a valid sample ID for detail views.
- [ ] Register the component and its scenarios in the domain's `demo/index.ts`. Add one named `Demo<ComponentName>` export to the SDK demo entry using the shared wrapper factory.
- [ ] Test the scenario in the domain. For a detail view, check that its ID resolves to the expected record. For an overview, check that it renders meaningful rows, not just a shell.
- [ ] Exercise the built module in Chromium with API connections blocked. Run the [verification steps](#verification) and include the result in the PR.

### Changes to an existing component

- [ ] When requests, permissions, response shapes or required props change, update the affected fixtures, handlers and scenarios in the same PR.
- [ ] For an additional scenario, add a file under `demo/scenarios/` and register it on the relevant component in the domain. Do not add another SDK export or copy mocks into a consuming tool.

## Ownership and imports

```text
packages/domains/transactions/
  publish/src/index.ts       Production components
  mocks/                     Existing synthetic data and request handlers
  demo/
    index.ts                 Components and their supported scenarios
    scenarios/default.ts     Default props and handler selection
    scenarios/empty.ts       Optional overview scenario
    index.test.ts            Domain-specific expectations
```

The domain demo imports its own public components through `publish/`, not directly from Vue. It never imports the SDK or another domain. Each registration satisfies [DemoScenarios](../../packages/shared/testing/src/demo.ts): key it by stable scenario ID and provide `create(core)` to construct the element with its sample props and `loadHandlers(refresh)` to import its MSW handlers on demand. See [domain dependency rules](../../BOUNDARIES.md).

Reuse the same loader function for related views. Its handlers and mutable state are shared until the last view unmounts. `refresh()` remounts the views sharing that loader. Do not call it during initial data retrieval. Static handlers can ignore the argument.

The SDK demo entry imports each domain's `demo/index.ts` manually. It owns the wrapper factory, shared Core, theme and locale updates, shadow root registration, cleanup, common handlers and CDN build. It should not select transaction IDs or know which responses represent an empty overview. Changing an existing scenario should only require domain changes.

Keep handler imports lazy: some handlers depend on Core, and loading them during Core initialization creates a cycle. Only the [demo build](../../config/vite/demoTransport.ts) binds the mock transport inside Core's HTTP module. Do not replace `window.fetch`, install a worker on the host page or let an unmatched request fall through to a live API.

## Scenario selection and discovery

The current default remains the shortest path:

```ts
new DemoTransactionsOverview().mount('#transactions');
```

The optional `scenario` constructor option selects a variant. Unknown IDs throw `RangeError` before mounting. Use the static `.scenarios` list to offer an empty state only when the overview supports it:

```ts
const scenarios = DemoTransactionsOverview.scenarios;
if (scenarios.some(({ id }) => id === 'empty')) {
    new DemoTransactionsOverview({ scenario: 'empty' }).mount('#empty');
}
```

Use a stable ID for selection. Labels and descriptions are for display, not lookup. Derive discovery from the domain registration so consumers do not maintain their own scenario lists. Omitting `scenario` selects `default`. Keep `updateDemo()` for shared theme and locale changes, not scenario selection.

**Open design question:** the current transport cannot distinguish two previews making the same request with different expected responses. Before supporting conflicting scenarios side by side, decide how requests carry scenario context and test that neither preview changes the other's data. Separate Core instances alone do not solve this.

## Verification

Run from the repository root with dependencies and Playwright Chromium installed:

```sh
pnpm run test -- --run
pnpm run test:cdn:demo:fixture
pnpm run build:cdn
pnpm run build
pnpm run check-publish-contract:built
```

The [private browser check](../../scripts/check-demo-fixture.ts) builds into `.demo/fixture/dist/` and verifies that Core serves a known endpoint and returns a local `501` for an unknown one without replacing `window.fetch`. For real previews, check meaningful content, shared theme and locale updates and independent unmounting, both standalone and alongside the production SDK.

The production builds reject mock and demo dependencies, including lazy imports. The npm publish contract must not gain demo exports. Domain-specific review assignments and a CI check for missing demos are separate rollout steps.
