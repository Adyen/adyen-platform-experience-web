---
verified_against:
    v2: 'eca1d12a43082c2e7ff6f5ffdf15e2474afa7090'
---

# How the CDN build splits the SDK and the browser verifies lazy-loaded chunks

The CDN serves the SDK as an ES module. Integrators pin two files with Subresource Integrity (SRI): the JavaScript entry and the stylesheet. The entry contains the expected hashes of the JavaScript chunks that the SDK loads on demand.

**SRI on a module script checks only that script, not its imports.** Embedding the chunk manifest in the entry lets the browser verify the manifest as part of the entry itself. The SDK can then supply the expected hash for each subsequent request without fetching a separate manifest or requiring an import map.

## What ships

`pnpm run build:cdn` runs the [SDK Vite build](../../packages/sdk/vite.config.ts) in `cdn` mode and writes three outputs to `dist-cdn/`:

| Output | Contents | Source of the expected hash |
| --- | --- | --- |
| `adyen-platform-experience-web.js` | Core runtime, public API, integrity loader and manifest | SHA-384 in the host page's `<script>` |
| `adyen-platform-experience-web.css` | Styles for all components | SHA-384 in the host page's `<link>` |
| `chunks/[hash].js` | Lazy components and their dependencies | SHA-256 in the entry's manifest |

The [CDN entry](../../packages/sdk/src/cdn.ts) exports the SDK and exposes it as `window.AdyenPlatformExperienceWeb`. The [lazy component plugin](../../config/vite/lazyElementComponents.ts) wraps Vue components imported by element classes in `defineAsyncComponent`. Mounting a component for the first time loads its implementation. Other components can reuse shared chunks.

## How the build embeds the manifest

The [integrity plugin](../../config/vite/cdnModuleIntegrity.ts) runs in three stages:

1. **`transform`** wraps each dynamic `import()` in `importWithIntegrity` and marks the call site so the build can fill in the final chunk paths.
2. **`generateBundle`** replaces each marker with the target chunk and its static dependencies, dependencies first. It omits files already loaded by the importing module's static dependency graph.
3. **`writeBundle`** reads the final bytes of each required chunk from disk, computes its Base64-encoded SHA-256 digest and replaces a placeholder in the entry with a JSON map of paths to digests.

```mermaid
flowchart LR
    Build["Vite build"] --> Draft["Entry with placeholder"]
    Build --> Chunks["Final chunk files"]
    Chunks -->|Hash each file| Map["Path to SHA-256 map"]
    Draft --> Embed["Replace placeholder"]
    Map --> Embed
    Embed --> Final["Entry ready for SHA-384 pinning"]
```

For example, if a component imports a shared module, the generated call and the embedded manifest look like this (names simplified and hashes abbreviated):

```js
importWithIntegrity(() => import('./chunks/component.js'), ['chunks/shared.js', 'chunks/component.js']);
```

```json
{
    "chunks/shared.js": "SATJOkhI...",
    "chunks/component.js": "/zV4kYgL..."
}
```

The call site stores **which files to load**. Only the entry stores **which bytes to trust**. This keeps one digest per chunk, even for shared dependencies. Short filenames and SHA-256 digests keep the manifest small. The hash in a filename is not the SRI check.

The build fails if the entry statically imports another chunk: the browser would request that chunk before the loader could supply its hash. The plugin also rejects a missing integrity runtime, dynamic imports it cannot cover after tree-shaking, or anything other than one manifest placeholder in the entry.

## How the browser verifies a component

The host page loads the entry with `<script type="module" integrity="sha384-..." crossorigin="anonymous" src="...">` before any other script imports the SDK. The browser checks the entry against the pinned hash before executing it.

On the first dynamic import, the [integrity loader](../../config/vite/cdnModuleIntegrityRuntime.ts) parses the embedded manifest. Here's what happens when the example component mounts:

```mermaid
sequenceDiagram
    participant SDK as SDK loader
    participant Browser
    participant CDN
    SDK->>SDK: Look up both hashes in the manifest
    SDK->>Browser: Preload shared.js with SRI
    SDK->>Browser: Preload component.js with SRI
    par Fetch shared dependency
        Browser->>CDN: GET shared.js
        CDN-->>Browser: Shared module bytes
    and Fetch component
        Browser->>CDN: GET component.js
        CDN-->>Browser: Component bytes
    end
    alt Both SHA-256 hashes match
        Browser-->>SDK: Both preloads succeeded
        SDK->>Browser: import(component.js)
        Browser-->>SDK: Reuse verified modules
    else Fetch or integrity check fails
        Browser-->>SDK: Preload error
        SDK->>SDK: Reject without calling import()
    end
```

Three details matter for verification:

1. **URL resolution.** The loader resolves paths relative to the entry's `import.meta.url`, not the host page.
2. **Dependency order.** The loader appends a `<link rel="modulepreload" integrity="sha256-..." crossorigin="anonymous">` for `shared.js` first so the browser sees its integrity metadata before following the component's static import.
3. **Reuse.** The browser keeps verified modules in its module map. The loader also shares pending and successful preloads by URL across imports.

Browsers without `modulepreload` support use `<script type="module">` with the same integrity and CORS attributes. Unlike a preload, this fallback evaluates each module as it loads.

If a hash is missing, a request fails or the browser rejects a digest mismatch, the loader rejects the import. It never retries without integrity. On a load error it removes the failed element and cached promise so a later call can try again.

## Releasing a version

The [packaging script](../../scripts/upload-assets/generate-cdn-bundle.sh) archives the entry, stylesheet and `chunks/` directory together. Preserve their relative paths and bytes when publishing. Changing a chunk changes its digest, which changes the embedded manifest and therefore the entry's hash.

The [Generate SRI Hashes workflow](../../.github/workflows/generate-integrity-hash.yml) computes SHA-384 hashes from the published, versioned entry and stylesheet and prints the HTML tags for integrators. When upgrading, update both URLs and their matching hashes together. The JavaScript manifest does not cover the stylesheet or separately fetched assets.
