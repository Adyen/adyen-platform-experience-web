# 3. Distribute demo components as a versioned ES module on the CDN

**Status:** Proposed

**Spike:** [PR #1711: Ready-to-mount Transactions demos](https://github.com/Adyen/adyen-platform-experience-web/pull/1711)

## Context

**Teams should be able to show the same components that integrators use without setting up a backend.** Three needs motivate this proposal.

### Maintain mocks once, alongside the components

Adyen's demo tool recently ran into stale mocks. Upgrading the SDK updated the components but left the tool's copy of the API responses behind. Every tool that builds its own preview faces the same risk. For example, a transaction details preview needs a sample transaction ID, a matching response and a session with the right permissions. A change to any of these can break each copy independently.

Domain teams already maintain sample data and request handlers for Storybook and integration tests. Reusing them in the demo build lets the team changing a component update its preview in the same PR. This removes the need for each tool to maintain a copy, though domain teams still need to verify their mocks against the backend contract.

### Let readers try the component in the documentation

On a Transactions overview page, readers could filter sample transactions and open a transaction's details instead of relying on screenshots. The documentation team could embed the real component without provisioning test accounts, handling credentials or maintaining a demo backend. The preview would use the demo wrapper, while the adjacent code example would show how to integrate the production SDK.

The proposed scenario API would also let authors show an empty account alongside an explanation of what readers see when there are no transactions. We still need to validate module loading, styles and content security policy on the documentation platform.

### Keep previews aligned with the documented SDK version

If a release changes the filters, a page documenting the previous release should still show the controls its instructions describe. For example, the v2.0.0 page could pin the demo module and stylesheet to v2.0.0 while the v2.1.0 page uses the v2.1.0 pair. The documentation team would not need to maintain a separate demo application for each release.

This only works for versions with published demo builds. The CDN would need to retain each version's entry, chunks and stylesheet at stable URLs for as long as we support its documentation.

## Decision

**Publish the demo components only on the SDK CDN, as a standalone ES module built from the same commit as each SDK release.** Bundle the real components, their runtime and the matching mock handlers together. Tools load the demo module and the SDK stylesheet for one explicit version. They don't need to install the SDK or load its production JavaScript separately.

The demo uses the same module format as the SDK's main CDN script. Distributing it separately on the CDN keeps mock data and MSW out of both the production npm package and the production browser bundle without requiring a second npm package.

### Domain ownership and scenarios

Each domain owns its demo definitions, sample props, handler selection and scenario tests in a dedicated `demo/` directory. Start with `scenarios/default.ts` so adding a second scenario does not require reorganizing the first. Keep the production `publish/` entry independent of these definitions.

The SDK aggregates domains manually, as it does for production exports. This keeps the public list explicit and lets a domain change an existing scenario without changing the SDK. The SDK owns the shared runtime, transport and distribution.

Expose one named wrapper per component, not one per scenario. The proposed `scenario` constructor option selects a variant, and a static `.scenarios` list lets tools discover supported variants without copying the catalogue. The default requires no options. The spike currently implements only the default in the SDK.

See [Adding a demo to a public component](../architecture/component-demos.md) for the proposed layout, contributor checklist and verification steps.

### Long-term goal

**A working demo should be part of the definition of done for every public component**, alongside tests, translations and Storybook stories. Each domain team should ship a default scenario with every new component and update its mocks and scenarios in the same PR when the component's data requirements change.

We plan to introduce CI checks for new components first, then extend coverage to existing components as their domains adopt demos. CI should verify that each default scenario renders meaningful sample data without a backend, not just that a demo export exists. The spike does not enforce this yet.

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

- Should two instances of the same component support conflicting scenarios on one page? If so, how will the shared transport distinguish their requests?
- Can the CDN owners support the proposed versioned paths and cross-origin module loads for all three tools?
- How will tools discover available versions and pin the correct integrity hashes when switching at runtime?
- How should TypeScript consumers obtain declarations matching the selected demo version without installing a separate npm package?
