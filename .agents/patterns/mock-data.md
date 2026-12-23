# Mock data and MSW handlers

Mocked stories and integration tests answer API requests with Mock Service Worker (MSW). Each domain owns its mocks; the root `mocks/` folder combines them.

## Where things live

| Path                                                                               | Purpose                                                                         |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `packages/domains/<domain>/mocks/endpoints.ts`                                     | The domain's endpoint paths, as a `*_ENDPOINTS` object                          |
| `packages/domains/<domain>/mocks/mock-data/`                                       | Response payloads                                                               |
| `packages/domains/<domain>/mocks/mock-server/`                                     | MSW handlers: the defaults and the ones for specific scenarios                  |
| `packages/domains/<domain>/fixtures/`                                              | Data used by integration tests (most domains)                                   |
| `packages/shared/testing/src/msw/`                                                 | Shared endpoints, `withDelay`, pagination helpers and role-to-endpoint mappings |
| `packages/shared/testing/src/fixtures/`                                            | Shared balance accounts, files, analytics events and the `/setup` response      |
| `mocks/mock-server/index.ts`                                                       | The default handlers for every mocked story                                     |
| `mocks/mock-server/{sessions,setup,balanceAccounts,eventDispatcher,onboarding}.ts` | Handlers that no single domain owns                                             |

Import shared helpers from `@integration-components/testing/msw` and `@integration-components/testing/fixtures`.

## Handlers

Build URLs from the domain's endpoints and wrap resolvers in `withDelay`, which applies the Storybook "Mocks delay" setting and removes the delay in tests:

```typescript
import { http, HttpResponse } from 'msw';
import { withDelay } from '@integration-components/testing/msw';
import { REPORTS_ENDPOINTS as endpoints } from '../endpoints';

export const REPORTS_OVERVIEW_HANDLERS = {
    emptyList: {
        handlers: [
            http.get(
                endpoints.reports,
                withDelay(() => HttpResponse.json({ data: [], _links: {} }))
            ),
        ],
    },
};
```

Export default handlers as an array and scenario handlers as a named object, as in the [Reports handlers](../../packages/domains/reports/mocks/mock-server/reports.ts). Stories spread a scenario into `parameters.msw`; see [Storybook stories](storybook.md#mocked-stories).

## Adding mocks

1. Add the path to the domain's `mocks/endpoints.ts`. Paths used by several domains belong in `packages/shared/testing/src/msw/endpoints.ts`.
2. Add the payload in the domain's `mocks/mock-data/`, typed with the generated API types.
3. Add the handler in the domain's `mocks/mock-server/`.
4. Add a new endpoint to its role in [`rolesToEndpointsMapping.ts`](../../packages/shared/testing/src/msw/rolesToEndpointsMapping.ts), and make sure the [mock `/setup` response](../../packages/shared/testing/src/fixtures/setup.ts) includes that role. Otherwise the component treats the endpoint as unavailable.
5. For a new domain, add its default handlers to the root `mocks/mock-server/index.ts`, unless its stories pass their own handlers as Capital's do.

## Common gotchas

- **URL patterns**: build API URLs from `MSW_BASE_URL`, which matches the test environment and any API version. Do not write hosts or versions by hand.
- **Local assets**: when `VITE_LOCAL_ASSETS` is enabled (`USE_CDN` is not `true`), datasets are fetched from `/datasets/`. A handler for a dataset must use that path, for example `CROSS_DOMAIN_ENDPOINTS.datasetsCountries`.
- **Handler order matters**: MSW uses the first match, so put specific handlers before generic ones. Story handlers come before the defaults.
- **`204 No Content`**: return `new HttpResponse(null, { status: 204 })`.
