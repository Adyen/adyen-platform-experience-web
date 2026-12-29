# Core runtime

## Package identity

`packages/shared/core/src` owns session authentication, configuration, localization, analytics, HTTP communication, assets, and component registration.

## Architecture

- `Core.ts` is the framework-neutral runtime source of truth.
- `session/` owns token refresh and session lifecycle.
- `Localization/` owns translations and formatting.
- `vue/` owns the provider stack and imperative `UIElement` lifecycle.

Each public element extends `UIElement`, which mounts a Vue component through `UIElementProvider`. The provider installs core, configuration, and event-dispatcher state.

Use `useCoreContext()` and `useConfigContext()` from `@integration-components/core/vue` inside Vue components. Do not pass shared runtime state between sibling components manually.

## Session flow

1. The consumer supplies `onSessionCreate`.
2. `AuthSession` manages the token lifecycle.
3. `ConfigProvider` exposes the session and resolved endpoints.
4. Domain components consume those typed endpoints through the Vue context.

After `/setup`, the runtime calls the advertised `getAccounts` endpoint at API v1 and retains its full account list in
`core.session.context.accounts` and `useConfigContext().accounts`. The first successful nonempty response with account keys
is cached within the Core instance and reused across session and setup refreshes without clearing it while setup runs.
Replacing `onSessionCreate` or changing the API loading context invalidates the cache and loads accounts for the new
source. A failed `/setup` request also invalidates the cache, so the next successful setup loads accounts again; an
aborted setup keeps it. Separate Core instances do not share accounts. If no accounts have been cached, a missing endpoint,
accounts request failure, empty account list, or empty account key fails the setup refresh and reports the same session error state
as a failed `/setup` request.
The cache stays undefined, so a later setup refresh can retry.
This bootstrap does not inject account keys into other endpoint calls.
The shared endpoint caller rejects calls whose advertised path contains `{accountKey}` unless the caller supplies a
nonblank string in `path.accountKey`. Rejection happens before HTTP dispatch; endpoints without that placeholder are unaffected.

## Common checks

- Preserve session error handling when changing request flow.
- Resolve assets through Core rather than hardcoding CDN paths.
- Keep framework-neutral behavior outside `src/vue`.
