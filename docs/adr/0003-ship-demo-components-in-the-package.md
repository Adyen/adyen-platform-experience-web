# 3. Ship demo components with the SDK

**Status:** Proposed

**Spike:** [PR #1711: Ready-to-mount Transactions demos](https://github.com/Adyen/adyen-platform-experience-web/pull/1711)

## Context

We recently had an issue with stale mocks in Adyen's demo tool. The tool maintained its own version of the API responses our components expect. Upgrading the SDK updated the components, but not the mocks.

The same problem applies to every tool that wants to show a working component without a backend. For example, a transaction details preview needs a transaction ID that exists in the sample data, a matching response and a session with the right permissions. None of those details are relevant to a tool that just wants to show how the component looks.

We already maintain sample data and request handlers in this repository for Storybook and integration tests. The teams changing the components can update those mocks in the same pull request. Today, tools outside the repository can't reuse them through the published package.

## Decision

**Ship ready-to-mount demo components through `@adyen/adyen-platform-experience-web/demo`, in the same release as the components they demonstrate.**

```ts
import '@adyen/adyen-platform-experience-web/adyen-platform-experience-web.css';
import { DemoTransactionsOverview, DemoTransactionDetails, updateDemo } from '@adyen/adyen-platform-experience-web/demo';

new DemoTransactionsOverview().mount('#transactions');
new DemoTransactionDetails().mount('#details');

// Optional: change both previews together.
updateDemo({ themeMode: 'dark' });
```

Each demo wraps the real SDK component and supplies its sample props. The wrappers share a lazily initialized Core that answers API requests using the library's existing mock handlers. The host doesn't need to create a session, install a service worker or replace `window.fetch`. Unhandled API requests fail locally rather than reaching a live backend. Assets such as payment method logos can still load from the CDN.

### Who benefits

- **Adyen's demo tool** upgrades the components and their sample data together. Its team no longer needs to track changes to each component's API requests.
- **Documentation** can embed interactive examples without provisioning accounts or maintaining a demo backend. Integration snippets still show the production SDK API.
- **The theming tool** can apply a colour, mode or locale change to every preview with one `updateDemo()` call, including previews in shadow DOM.
- **Other tools** can add a working preview by importing a component, without learning the underlying API or maintaining another set of mocks.

### Alternatives considered

- **Keep mocks in each tool.** Every consumer has to notice and reproduce the same changes. This is the failure mode we saw in the demo tool.
- **Export only the mock handlers.** This shares the data but leaves each tool responsible for request interception, session setup and choosing valid sample IDs.
- **Publish a separate demo package.** Consumers could upgrade the SDK and the demo package independently, reintroducing version drift.

## Consequences

- Domain teams own the demo scenario alongside the component. The supported contract is a working preview, not specific sample IDs, amounts or response shapes.
- Packaging them together prevents independent upgrades, but doesn't prove the mocks still work. Before releasing a demo component, we should test that it renders meaningful sample data from the built package without calling the API.
- The npm package grows, but the standard SDK entry doesn't import the mocks or MSW. Only tools importing `/demo` load them.
- Wrappers share theme and locale. Tools that need independent previews, such as light and dark side by side, can use `createDemoCore()` with the regular components.
- The spike covers Transactions overview and details. We verified both in a browser, including shared theme updates and independent unmounting. Other domains can migrate incrementally, removing their consumers' local mocks as each demo becomes available.
