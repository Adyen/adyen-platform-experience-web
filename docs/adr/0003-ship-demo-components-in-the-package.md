# 3. Distribute demo components as a versioned ES module on the CDN

**Status:** Proposed

**Spike:** [PR #1711: Ready-to-mount Transactions demos](https://github.com/Adyen/adyen-platform-experience-web/pull/1711)

## Context

We recently had an issue with stale mocks in Adyen's demo tool. The tool maintained its own version of the API responses our components expect. Upgrading the SDK updated the components, but not the mocks.

The same problem applies to every tool that wants to show a working component without a backend. For example, a transaction details preview needs a transaction ID that exists in the sample data, a matching response and a session with the right permissions. None of those details are relevant to a tool that just wants to show how the component looks.

We already maintain sample data and request handlers in this repository for Storybook and integration tests. The teams changing the components can update those mocks in the same pull request. Today, tools outside the repository can't reuse them through the published package.

## Decision

**Publish the demo components only on the SDK CDN, as a standalone ES module built from the same commit as each SDK release.** Bundle the real components, their runtime and the matching mock handlers together. Tools load the demo module and the SDK stylesheet for one explicit version. They don't need to install the SDK or load its production JavaScript separately.

The demo uses the same module format as the SDK's main CDN script. Distributing it separately on the CDN keeps mock data and MSW out of both the production npm package and the production browser bundle without requiring a second npm package.

### Consumer API

The following URLs illustrate the proposed layout; they aren't live. The host page provides `#transactions` and `#details`:

```html
<link rel="stylesheet" href="https://cdn.example.com/platform-components/v2.1.0/adyen-platform-experience-web.css" />
<script type="module">
    import {
        DemoTransactionsOverview,
        DemoTransactionDetails,
        updateDemo,
    } from 'https://cdn.example.com/platform-components/v2.1.0/demo/adyen-platform-experience-web-demo.js';

    new DemoTransactionsOverview().mount('#transactions');
    new DemoTransactionDetails().mount('#details');

    // Optional: change both previews together.
    updateDemo({ themeMode: 'dark' });
</script>
```

Each demo wraps the real SDK component and supplies its sample props. The wrappers share a lazily initialized Core that answers API requests using the library's existing mock handlers. The host doesn't need to create a session, install a service worker or replace `window.fetch`. Unhandled API requests fail locally rather than reaching a live backend. Assets such as payment method logos can still load from the CDN.

### Production isolation

**Production consumers must not load demo code, mock data or MSW, or change how they integrate the SDK.** The npm and production CDN builds keep the original Core and native `fetch`. Neither build exports the demo wrappers. A build check rejects demo and mock dependencies in production chunks, including lazy imports.

Only the demo build runs a [Vite plugin](../../config/vite/demoTransport.ts) that binds `fetch` locally inside Core's HTTP module. The first API call loads the [mock handlers](../../packages/sdk/src/demoFetch.ts). Loading them eagerly would create a circular dependency because the handlers also import Core. This approach avoids a transport option in the production SDK and leaves the host page's requests alone.

### What the spike verifies

The [Transactions spike](https://github.com/Adyen/adyen-platform-experience-web/pull/1711) builds and tests the CDN layout locally:

```sh
pnpm run build:cdn:demo
pnpm run test:cdn:demo
```

The first command builds the production CDN files under `dist-cdn/`, then the demo entry and its own integrity-checked chunks under `dist-cdn/demo/`. The second runs a [Chromium check](../../scripts/check-demo-cdn.ts) with API connections blocked. It renders the overview and details both standalone and alongside the production SDK, changes the shared theme, unmounts one preview and checks that `window.fetch` and the production SDK global remain unchanged.

The spike does not publish files or test a live CDN. It covers Transactions only. Moving the demo to the CDN changes who downloads the code, not how much a preview needs. Measure the initial download and load mocks by domain as coverage grows.

### Who benefits

- **Adyen's demo tool** upgrades the components and their sample data together. Its team no longer needs to track changes to each component's API requests.
- **Documentation** can embed interactive examples without provisioning accounts or maintaining a demo backend. Integration snippets still show the production SDK API.
- **The theming tool** can change all previews with one `updateDemo()` call. It could also switch between published demo versions at runtime by loading the selected module and matching stylesheet, without rebuilding the editor.
- **Other tools** can add a working preview by importing a component, without learning the underlying API or maintaining another set of mocks.

### Alternatives considered

| Distribution                     | What production consumers download                                                           | Trade-off                                                                                                |
| -------------------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Versioned CDN module (preferred) | No demo files                                                                                | Tools need CDN access at runtime and a way to obtain TypeScript declarations.                            |
| SDK `/demo` entry                | Every npm install includes demo files, even though the regular browser import excludes them. | One release and built-in types, but the npm download grows with each domain.                             |
| Companion npm package            | No demo files unless installed separately                                                    | Requires a new `@adyen` package, publishing setup and coordinated releases with an exact SDK dependency. |

- **Keep mocks in each tool.** Every consumer has to notice and reproduce the same changes. This is the failure mode we saw in the demo tool.
- **Export only the mock handlers.** This shares the data but leaves each tool responsible for request interception, session setup and choosing valid sample IDs.

## Consequences

- Domain teams own each demo scenario alongside its component. Use only synthetic data suitable for public distribution. Before release, test that each built preview renders meaningful data without calling the API.
- Before rollout, include the demo entry and its chunks in the [CDN archive](../../scripts/upload-assets/generate-cdn-bundle.sh) and [asset upload](../../scripts/upload-assets/package-assets.sh) alongside the matching SDK stylesheet. Neither script ships the demo today.
- Publish integrity hashes for the demo entry and matching CSS. Follow the SDK's [chunk integrity checks](../../config/vite/cdnModuleIntegrity.ts) for lazy imports. The example omits release-specific hashes.
- Hosts must allow the CDN in their content security policy and handle failed loads. Offline development requires a local copy of the versioned assets.
- Wrappers from the same module share theme and locale. Switching versions requires unmounting old previews and replacing their stylesheet.

## Open questions

- Can the CDN owners support the proposed versioned paths and cross-origin module loads for all three tools?
- How will tools discover available versions and pin the correct integrity hashes when switching at runtime?
- How should TypeScript consumers obtain declarations matching the selected demo version without installing a separate npm package?
