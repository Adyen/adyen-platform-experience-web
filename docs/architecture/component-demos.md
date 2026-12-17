# Adding a demo to a public component

Use this guide when adding a domain, publishing a component or changing the API responses a preview uses. The domain team decides **what the preview shows**. The SDK team owns **how it runs and ships**. See [ADR 3](../adr/0003-ship-demo-components-in-the-package.md) for the distribution decision.

**Status: proposed workflow.** The [Transactions spike](../../packages/sdk/src/demo.ts) runs locally and supports the default overview and details previews. It still defines them in the SDK. The domain layout, scenario selection and discovery described below are the target design, not features of the current build.

## Contributor checklist

### First component in a domain

- [ ] Create `packages/domains/<domain>/demo/index.ts` and `demo/scenarios/default.ts`. Start with `default.ts` even if there is only one scenario. Keep the production `publish/` entry separate.
- [ ] Include `demo/**/*.ts` in the domain's TypeScript project. Check that Git tracks the files: the current [ignore rules](../../.gitignore) exclude directories named `demo`. Narrow that rule when introducing the layout.
- [ ] Register the domain explicitly in the SDK demo entry. Do not scan directories or add a demo export to the production SDK. Then follow the component steps below.

### Every new public component

- [ ] Define a `default` scenario that renders with no consumer options. Reuse the domain's synthetic fixtures and MSW handlers from Storybook and integration tests. Supply any required props, including a valid sample ID for detail views.
- [ ] Register the component and its scenarios in the domain's `demo/index.ts`. Add one named `Demo<ComponentName>` export to the SDK demo entry using the shared wrapper factory.
- [ ] Test the scenario in the domain. For a detail view, check that its ID resolves to the expected record. For an overview, check that it renders meaningful rows, not just a shell.
- [ ] Extend the [built-module browser check](../../scripts/check-demo-cdn.ts) to exercise the new preview. Run the [verification steps](#verification) and include the result in the PR.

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

The domain demo imports its own public components through `publish/`, not directly from Vue. It pairs them with sample props and lazy handler loaders. It never imports the SDK or another domain. Put any types that both sides need in a shared package. See [domain dependency rules](../../BOUNDARIES.md).

The SDK demo entry imports each domain's `demo/index.ts` manually. It owns the wrapper factory, shared Core, theme and locale updates, shadow root registration, cleanup, common handlers and CDN build. It should not select transaction IDs or know which responses represent an empty overview. Changing an existing scenario should only require domain changes.

Keep handler imports lazy: some handlers depend on Core, and loading them during Core initialization creates a cycle. Only the [demo build](../../config/vite/demoTransport.ts) binds the mock transport inside Core's HTTP module. Do not replace `window.fetch`, install a worker on the host page or let an unmatched request fall through to a live API.

## Scenario selection and discovery

The current default remains the shortest path:

```ts
new DemoTransactionsOverview().mount('#transactions');
```

The proposed interface adds an optional `scenario` constructor option and a static `.scenarios` list on each wrapper. For example, a tool could offer an empty state only when the overview supports it:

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
pnpm run build:cdn:demo
pnpm run test:cdn:demo
pnpm run build
pnpm run check-publish-contract:built
```

The browser check serves the built files locally with API connections blocked. Check meaningful content, shared theme updates and independent unmounting, both standalone and alongside the production SDK. The SDK global and `window.fetch` must stay unchanged. An unhandled demo endpoint should return a local `501`.

The production builds already reject mock dependencies. When adding domain demo directories, extend that check to cover the new paths. The npm publish contract must not gain demo exports. Domain-specific review assignments and a CI check for missing demos are separate rollout steps; the current checks do not enforce either.
