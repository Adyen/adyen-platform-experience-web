# 6. Load CDN components on demand as verified ES modules

**Status:** Accepted. Merged in December 2026 for v2 and recorded here afterwards.

## Context

The CDN build used to be one UMD file and one stylesheet. Integrators pinned each with a Subresource Integrity (SRI) hash. This was simple, but a page that mounted one component downloaded all of them.

> The pull request doesn't say why we left UMD. We infer that download size was the reason, since v2 also bundles Vue and Bento. The integrity reasoning below comes from the change and its review.

Loading components on demand creates a security problem. **SRI on a module script checks that file, not the files it imports.** With plain lazy loading, an integrator could pin our entry file and still run component code that nobody verified.

## Decision

**The CDN serves an ES module entry that loads each component on first mount and verifies every chunk before running it.**

The build writes the hash of each chunk into the entry. Pinning the entry therefore covers all the JavaScript it loads, and integrators still manage one script hash. If a chunk is missing or doesn't match, the component doesn't load. The SDK never retries without verification.

## Alternatives considered

| Option                                       | Why not                                                                                                           |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Keep one UMD file (added in retrospect)      | Simplest to serve and pin, but every page downloads the whole SDK                                                 |
| List chunk hashes in an import map           | Each integrator would have to add and update the map in their page                                                |
| Support only browsers with `modulepreload`   | Would drop browsers we support, such as Firefox 94–114 and Safari 15.4–16                                         |
| Load chunks with `<script>` in every browser | Setting a script URL can be blocked by Trusted Types policies, so we use it only where `modulepreload` is missing |

## Consequences

- Pages download only the components they mount, but the first mount needs extra requests.
- **CDN integrators have to change their page.** The script needs `type="module"`, and code that reads `window.AdyenPlatformExperienceWeb` must run in a module after it.
- We maintain our own Vite plugins and browser loader. This is security-sensitive code, so change it with care and keep its tests.
- The entry, stylesheet and `chunks/` folder must be published together, byte for byte. Any later change to a chunk stops it from loading.
- The entry can't import a chunk statically, because the browser would fetch it before the check. The build fails if this happens.
- The hashes cover JavaScript only. The stylesheet has its own hash, and translations and other CDN data aren't verified.
- v1 still ships the UMD file, so the two release lines have different setup instructions.

## References

- [How the CDN build splits the SDK and verifies chunks](../architecture/cdn-lazy-loading-and-chunk-integrity.md)
- [Integrity plugin](../../config/vite/cdnModuleIntegrity.ts), [browser loader](../../config/vite/cdnModuleIntegrityRuntime.ts) and [CDN entry](../../packages/sdk/src/cdn.ts)
- [#1619](https://github.com/Adyen/adyen-platform-experience-web/pull/1619)
