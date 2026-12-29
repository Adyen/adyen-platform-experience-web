---
verified_against:
    v1: 'fb0515a6d97b5ff4c0459bcd265273ef90eb4d58'
    v2: 'eca1d12a43082c2e7ff6f5ffdf15e2474afa7090'
---

# Auth session

Components mounted on the same Core instance share an [AuthSession](../../packages/shared/core/src/session/AuthSession.ts). To create or refresh a session, [AuthSessionSpecification](../../packages/shared/core/src/session/AuthSessionSpecification.ts) calls the host's `onSessionCreate(signal)` callback, validates the result, and attaches the token as a bearer credential to session requests.

See [Session and endpoint discovery](core.md#session-and-endpoint-discovery) for how Core decides which components can render.

## What triggers a refresh?

- **First subscription:** The SDK starts a refresh only if the shared session is missing or expired.
- **Expired-token response:** [SessionContext](../../packages/shared/core/src/session/SessionContext/SessionContext.ts) coordinates one refresh for concurrent requests and retries each affected request at most once. If the new token also fails, the retry fails rather than starting a loop.
- **Local deadline:** In development, you can trigger expiry without waiting for the server to reject a token. This does not change the token's server-side lifetime.

By default, the SDK rejects expired-token responses that would trigger another refresh within 30 seconds of the previous response-driven refresh. This limit does not apply to explicit refreshes or local deadlines.

## Simulate expiry locally

Add these values to `envs/.env`, restart Storybook, and mount a component that uses a session:

```dotenv
SESSION_MAX_AGE_MS=60000
SESSION_AUTO_REFRESH=true
```

After one minute, watch for another call to `onSessionCreate` followed by `POST /setup` in the network panel. Remove the overrides and restart Storybook to restore the defaults.

| Development variable | Effect | Default |
| --- | --- | --- |
| `SESSION_MAX_AGE_MS` | Sets a local deadline in milliseconds for each new session. Use a positive integer. | No local deadline |
| `SESSION_AUTO_REFRESH` | Set to `true` to refresh automatically on expiry. | Off |
| `SESSION_REAUTH_THROTTLE_MS` | Sets the minimum interval between expired-token response-driven refreshes. Set to `0` to disable the limit. | `30000` |

The [build configuration](../../config/defines/base-env.ts) only injects these overrides in development. They are not runtime options for SDK consumers.
