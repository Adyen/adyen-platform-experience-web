# Adding a demo to a public component

Use this guide when adding a domain, publishing a component or changing the API responses a preview uses. The domain team decides **what the preview shows**. The SDK team owns **how it runs and ships**. See [ADR 3](../adr/0003-ship-demo-components-in-the-package.md) for the distribution decision.

The [demo entry](../../packages/sdk/src/demo.ts) is separate from npm and production CDN exports. See the [component matrix](component-demo-parity.md) for the current journeys, verification and limitations.

## Using the local CDN build

Run `pnpm run build:cdn:demo` and serve `dist-cdn/` over HTTP. The following assumes the build is served at the site root. These are archive-relative paths, not a deployed URL.

```html
<link rel="stylesheet" href="/adyen-platform-experience-web.css" />
<div id="transactions"></div>
<div id="payment"></div>
<script type="module">
    import { DemoTransactionsOverview, DemoTransactionDetails, updateDemo } from '/demo/adyen-platform-experience-web-demo.js';

    const list = new DemoTransactionsOverview().mount('#transactions');
    const detail = new DemoTransactionDetails().mount('#payment');
    await updateDemo({ themeMode: 'dark', locale: 'de-DE' });
    // When the host removes these previews:
    window.addEventListener('pagehide', () => {
        list.unmount();
        detail.unmount();
    }, { once: true });
</script>
```

Use the production stylesheet from the **same build**. No production JavaScript, API key, session creation, worker or npm `/demo` entry is needed. Each named wrapper takes an optional `{ scenario }`. `mount()` accepts an element or selector, returns the wrapper immediately and renders asynchronously. Call `unmount()` before disposing of a preview. Use synthetic inputs only. Payment method artwork may still use the SDK's image CDN; it is not needed for the interactions.

Within one module, mounted views with the same loader share a local session. A new fetch sees mutations; an already open view does not necessarily refetch until the user changes tabs, refreshes or reopens it. Unmount **all** views of the journey and mount again to reset stateful demos. Theme and locale are shared across journeys and survive this reset. The host owns navigation and scenario controls.

## Contributor checklist

### First component in a domain

- [ ] Create `packages/domains/<domain>/demo/index.ts` and `demo/scenarios/default.ts`. Start with `default.ts` even if there is only one scenario. Keep the production `publish/` entry separate.
- [ ] Include `demo/**/*.ts` in the domain's TypeScript project. Check that Git tracks the files; only the root `/demo/` is ignored.
- [ ] Register the domain explicitly in the SDK demo entry. Do not scan directories or add a demo export to the production SDK. Then follow the component steps below.

### Every new public component

- [ ] Define a `default` scenario that renders with no consumer options. Reuse the domain's synthetic fixtures and MSW handlers from Storybook and integration tests. Supply any required props, including a valid sample ID for detail views.
- [ ] Register the component and its scenarios in the domain's `demo/index.ts`. Add one named `Demo<ComponentName>` export to the SDK demo entry using the shared wrapper factory.
- [ ] Test the scenario in the domain. For a detail view, check that its ID resolves to the expected record. For an overview, check that it renders meaningful rows, not just a shell.
- [ ] Add a sample value or form control to the [CDN smoke test](../../packages/sdk/tests/cdn/demo.spec.ts). Keep detailed interactions in the domain's Storybook tests. Run the [verification steps](#verification) and include the result in the PR.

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

Keep endpoint definitions in the domain's `mocks/mock-server/`. For interactive scenarios, call a handler factory from the loader so each journey gets fresh state. Share the request parsing and validation with Storybook instead of overriding the same routes in `demo/`. See [Capital](../../packages/domains/capital/mocks/mock-server/commonHandlers.ts) and [Payment Links](../../packages/domains/payByLink/mocks/mock-server/payByLink.ts).

The SDK demo entry imports each domain's `demo/index.ts` manually. It owns the wrapper factory, shared Core, theme and locale updates, shadow root registration, cleanup, common handlers and CDN build. It should not select transaction IDs or know which responses represent an empty overview. Changing an existing scenario should only require domain changes.

Keep handler imports lazy: some handlers depend on Core, and loading them during Core initialization creates a cycle. Only the [demo build](../../config/vite/demoTransport.ts) binds the mock transport inside Core's and KYC's HTTP modules. Do not replace `window.fetch`, install a worker on the host page or let an unmatched request fall through to a live API.

Capital uses the real embedded terms and business financing components. Their token callback is not a transport hook. The demo build gives the two elements separate tag names so the browser cannot reuse a host's production registration or vice versa. When updating `@adyen/kyc-components`, check the HTTP call and registration sites against the build guards and run the [CDN smoke test](../../packages/sdk/tests/cdn/demo.spec.ts) to verify both forms load. The mock records submissions in memory; the overview waits for Finish before displaying an active grant.

## Scenario selection and discovery

The current default remains the shortest path:

```ts
new DemoTransactionsOverview().mount('#transactions');
```

Unknown IDs throw `RangeError` before mounting. Use the static `.scenarios` list to offer only supported options:

```ts
const scenarios = DemoCapitalOverview.scenarios;
if (scenarios.some(({ id }) => id === 'halfRepaid')) {
    new DemoCapitalOverview({ scenario: 'halfRepaid' }).mount('#capital');
}
```

Use a stable ID for selection. Labels and descriptions are for display, not lookup. Derive discovery from the domain registration so consumers do not maintain their own scenario lists. Omitting `scenario` selects `default`. Keep `updateDemo()` for shared theme and locale changes, not scenario selection.

**Open design question:** the current transport cannot distinguish two previews making the same request with different expected responses. Before supporting conflicting scenarios side by side, decide how requests carry scenario context and test that neither preview changes the other's data. Separate Core instances alone do not solve this.

## Verification

Run from the repository root with dependencies and Playwright Chromium installed:

```sh
pnpm run test -- --run
pnpm run test:cdn:demo:fixture
pnpm run build:cdn:demo
pnpm run test:cdn:demo
pnpm run build
pnpm run check-publish-contract:built
```

The [private browser check](../../scripts/check-demo-fixture.ts) builds into `.demo/fixture/dist/` and verifies that Core serves a known endpoint and returns a local `501` for an unknown one without replacing `window.fetch`.

The [Playwright CDN suite](../../packages/sdk/tests/cdn/demo.spec.ts) serves the built files on a free local port, without Storybook. It checks all default previews, theme and locale updates, shared state and reset, and the embedded KYC forms. It runs standalone and alongside the production SDK with API connections and workers blocked. To test an extracted archive instead of `dist-cdn/`:

```sh
export VERSION=$(node -p "require('./package.json').version")
./scripts/upload-assets/generate-cdn-bundle.sh
mkdir -p .demo/release/dist
tar -xzf "platform-components_cdn_$VERSION.tar.gz" -C .demo/release/dist
CDN_DEMO_DIR=.demo/release/dist pnpm run test:cdn:demo
```

The versioned archive and non-live `package-assets.sh` archive include `demo/adyen-platform-experience-web-demo.js`, `demo/chunks/` and `demo/integrity.json`. The latter contains SHA-384 values for the entry and root CSS; the entry pins its chunks with SHA-256. Pin the entry and CSS from a trusted release, not a hash downloaded from an untrusted host at runtime. The live assets-only path still omits JavaScript and CSS. See [release questions](../adr/0003-ship-demo-components-in-the-package.md#open-questions) before publishing or documenting a public endpoint.

The production builds reject mock and demo dependencies, including lazy imports. The npm publish contract must not gain demo exports. Domain-specific review assignments and a CI check for missing demos are separate rollout steps.
