# 5. Keep class names and DOM private, customize through supported options

**Status:** Accepted. Adapted from the company decision record ADR-2808 (August 2026) and updated to match what shipped.

## Context

v1 rendered readable class names such as `adyen-pe-button`. Some integrators wrote CSS against them, so our class names and DOM structure became a public API that we never designed. We didn't measure how many integrations do this.

Several teams now change markup at their own pace. Keeping class names stable would mean reviewing every markup change across all of them. Other Adyen SDKs, Checkout and Onboarding, were already moving away from class overrides.

We wanted teams to refactor freely, and integrators to have a typed, documented way to customize components.

## Decision

**Class names and DOM structure are private from v2.** Our styles use CSS Modules, which generate class names at build time. Integrators customize through:

- **Theme:** `themeMode` and `customTheme` in Core.
- **Layout:** the `appearance` option, for the container, titles and, where supported, table density.
- **CSS variables:** `--adyen-sdk-*`, set on the mount element or on `.adyen-pe-component`, the only class that integrators may target.

The original proposal differed in two ways. It put theme variables inside `appearance`, and it gave generated class names a readable prefix that stayed stable within a major version. Neither shipped.

## Alternatives considered

| Option                     | For                                             | Why not                                                                                                                  |
| -------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Support class names as API | Most flexible for integrators, and no migration | Any markup change could be breaking. Overrides can also make a component inaccessible, and the result looks like our bug |
| Shadow DOM or iframes      | The browser enforces the isolation              | Overlays, focus management, testing and integration all get harder, which is too much for the size of the problem        |

## Consequences

- Teams can change markup and styles without a major release.
- **This broke v1 overrides, and they fail silently:** the old selectors match nothing. It needed a major version and [migration guidance](0002-first-release-migration-skill-only.md).
- Integrators lose flexibility. Some reasonable changes aren't possible until we add an option, and each new option is public API that we have to maintain.
- Variable names come from Bento tokens. If Bento renames a token, we have to keep the old name working or release a major version.
- **Private is partly a policy.** Bento's `.b-*` classes are still readable in the DOM, so an integrator can target them. We don't support that, and they can change in any release.

## References

- [What counts as a breaking change](../architecture/versioning-and-support.md#what-counts-as-a-breaking-change) and [Does this need a public prop?](../architecture/sdk-engineering-principles.md#does-this-need-a-public-prop)
- [Core options](../../packages/shared/core/src/types.ts), [appearance types](../../packages/shared/types/src/customization.ts) and [CSS variable rewriting](../../config/vite/rewriteBentoCssVariables.ts)
- [#1313](https://github.com/Adyen/adyen-platform-experience-web/pull/1313) (first CSS Modules migration), [#1357](https://github.com/Adyen/adyen-platform-experience-web/pull/1357) (`appearance`), [#1391](https://github.com/Adyen/adyen-platform-experience-web/pull/1391) (theming)
