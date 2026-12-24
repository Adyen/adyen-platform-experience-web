---
verified_against:
    v2: 'eca1d12a43082c2e7ff6f5ffdf15e2474afa7090'
---

# Stories and tests

[SDK coding standards](README.md)

## Mocked and API-connected stories

Keep stories together in `vue/stories/<Component>/`. Share the component, default arguments and controls in [meta.ts](../../packages/domains/reports/vue/stories/ReportsOverview/meta.ts).

- **[Mocked stories](../../packages/domains/reports/vue/stories/ReportsOverview/mocked.stories.ts)** use Mock Service Worker (MSW) handlers to reproduce specific states without API credentials. Start from the default scenario and override only the request or input that matters.
- **[API-connected stories](../../packages/domains/reports/vue/stories/ReportsOverview/api.stories.ts)** exercise real requests with an authorised session. Use them to check an integration, not to reproduce a particular error in a UI test.

For `204 No Content`, return `new HttpResponse(null, { status: 204 })` as in the [Disputes handlers](../../packages/domains/disputes/mocks/mock-server/disputes.ts). `HttpResponse.json(undefined, { status: 204 })` adds a JSON content type even though the response has no body.

Give a mocked story and its Playwright spec the same scenario name. For example, `Download error` uses a [handler that fails only the download](../../packages/domains/reports/mocks/mock-server/reports.ts). The list still loads, so [downloadError.spec.ts](../../packages/domains/reports/vue/tests/integration/ReportsOverview/downloadError.spec.ts) can click the button and check the error message. A list failure would never exercise that path.

## Where does this scenario belong?

| What needs to be true?                        | Where to test it                                                                                                                             |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Refresh keeps the current filters             | [Unit test](../../packages/domains/reports/vue/src/ReportsOverview/composables/useReportsList.test.ts) beside the composable                 |
| A failed download shows an error              | Playwright against the mocked story in the [domain integration suite](../../packages/domains/reports/vue/tests/integration/ReportsOverview/) |
| The real API returns the expected report file | [Contract test](../../packages/domains/reports/domain/tests/contract/reports/reports.spec.ts) under `domain/tests/contract/`                 |
| A Core option affects every domain            | [SDK integration test](../../packages/sdk/tests/integration/) rather than the same assertions in every domain                                |

In review: [Matching names](https://github.com/Adyen/adyen-platform-experience-web/pull/1574#discussion_r4457422467), [SDK-level coverage](https://github.com/Adyen/adyen-platform-experience-web/pull/1532#discussion_r4413474701).

## Would this test catch the bug?

- Reproduce the failure before fixing it. To prove a field is hidden for one account type, supply a value that would otherwise be visible. If the fixture omits it, the test passes even without the condition.
- Prefer [accessible queries](../../scripts/eslint-rules/no-framework-coupled-playwright-selectors.cjs) and wait for the expected result rather than sleeping or chaining `nextTick()` calls.
- Group independent Playwright assertions with `await Promise.all(...)`, as in the [Reports empty list test](../../packages/domains/reports/vue/tests/integration/ReportsOverview/emptyList.spec.ts). Keep steps sequential when order matters, such as clicking a button before checking the resulting message.
- Freeze time only when the scenario depends on it.

In review: [Ineffective fixture](https://github.com/Adyen/adyen-platform-experience-web/pull/1616#discussion_r4540290632), [unnecessary clock mocks](https://github.com/Adyen/adyen-platform-experience-web/pull/1669#discussion_r4694171453).
