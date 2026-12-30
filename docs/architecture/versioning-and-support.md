---
verified_against:
    v1: 'fb0515a6d97b5ff4c0459bcd265273ef90eb4d58'
    v2: 'eca1d12a43082c2e7ff6f5ffdf15e2474afa7090'
---

# Versioning and support

The SDK ships as one npm package, `@adyen/adyen-platform-experience-web`. A change to one domain can affect the version of the whole SDK. The [workspace packages](../../packages/) are private.

The [release channel strategy](../../RELEASE_CHANNEL_STRATEGY.md) explains which branches and npm tags to use for the current and previous supported majors.

For a pull request, [choose a bump](#choosing-a-version-bump) and [check compatibility](#what-counts-as-a-breaking-change). For a support request, check [which version is running](#the-version-at-runtime) and [which release line can receive a fix](#release-lines).

## Version numbers

The root [`package.json`](../../package.json) shows the version on the checked-out branch. The [release parser](../../scripts/release/version.mjs) accepts two formats:

| Format              | Example        | Meaning                                                           |
| ------------------- | -------------- | ----------------------------------------------------------------- |
| `X.Y.Z`             | `1.14.3`       | Stable release                                                    |
| `X.Y.Z-<channel>.N` | `2.0.0-beta.2` | Pre-release, where `<channel>` is `alpha`, `beta`, `rc` or `next` |

An npm tag is a moving pointer to a version. To see what `latest`, `v1-latest` or `beta` resolves to **now**, query the registry:

```sh
npm view @adyen/adyen-platform-experience-web dist-tags --json
```

## Choosing a version bump

Use [Semantic Versioning](https://semver.org/) to classify the impact on an existing integration. Examples from the [changelog](../../CHANGELOG.md):

| Bump  | When                                                     | Example                                        |
| ----- | -------------------------------------------------------- | ---------------------------------------------- |
| Patch | Fix incorrect behaviour without changing the contract    | Reset pagination when a filter changes         |
| Minor | Add functionality without breaking existing integrations | Add `CashOutOverview` and `CashOutRequest`     |
| Major | Require integrators to change their code                 | Remove the `availableTranslations` Core option |

Only patch changesets are allowed on `version/v1.x`.

## What counts as a breaking change

Ask whether an existing integration would still compile, run and look as intended. A passing publish check alone cannot answer that question.

| Public contract                                                                                                                           | What to check                                                                                                                                                                                                                           |
| ----------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Runtime and type exports](../../packages/sdk/src/index.ts) and [package entry points](../../package.json)                                | `pnpm run check-publish-contract` checks exported names and package metadata against the [allowed exports](../../scripts/check-publish-contract/allowed-exports.ts) and [baseline](../../scripts/check-publish-contract/baseline.json). |
| [`CoreOptions`](../../packages/shared/core/src/types.ts) and component props                                                              | The [type tests](../../packages/sdk/tests/types/props.types.ts) check factory and constructor signatures against published types. Review changes to required fields, defaults and callbacks separately.                                 |
| [CSS variables](../../config/vite/rewriteBentoCssVariables.ts) and [root class](../../packages/shared/core/src/vue/UIElementProvider.vue) | Renaming `--adyen-sdk-*` tokens or `.adyen-pe-component` can break integrator styles.                                                                                                                                                   |
| [Translation keys](../../packages/sdk/translations/en-US.json)                                                                            | Renaming a key can silently disable an integrator's `translations` override.                                                                                                                                                            |
| Browser globals                                                                                                                           | Check the [CDN API tests](../../packages/sdk/src/cdn.test.ts) for `window.AdyenPlatformExperienceWeb` and [metadata tests](../../packages/sdk/tests/integration/metadata/default.spec.ts) for `window.AdyenPlatformExperienceMetadata`. |
| [Skills CLI](../../packages/tools/cli/)                                                                                                   | Check command names, flags and output against the CLI tests.                                                                                                                                                                            |

Generated classes, internal DOM structure and Bento internals are not public API. Neither is [`loadingContext`](../../packages/shared/core/src/types.ts), but the BETA UI smoke tests rely on it. Check them before changing it.

## How a version is decided

**Changesets, not commit messages, determine the version.** For a PR that changes published behaviour, run `pnpm changeset`. The description in [`.changeset/`](../../.changeset/) becomes the changelog entry, so describe the effect on integrators:

```md
---
'@adyen/adyen-platform-experience-web': patch
---

Reset pagination when the user changes filters.
```

The [version workflow](../../.github/workflows/version-bump.yml) runs `pnpm changeset version`. For a stable release, the highest pending bump wins: a patch and a minor together produce one minor release. Do not edit the version by hand.

In pre-release mode (`"mode": "pre"` in `.changeset/pre.json`), Changesets uses the channel in `"tag"` and increments the pre-release counter. Exiting pre-release mode prepares the stable version. The [Changesets base branch](../../.changeset/config.json) is `main` on mainline and `version/v1.x` on v1.

## Release lines

|                      | Mainline (v2)                      | V1 maintenance                            |
| -------------------- | ---------------------------------- | ----------------------------------------- |
| Development          | `develop` (Vue 3)                  | `version/v1.x` (Preact)                   |
| Release branch       | `main`                             | `version/v1.x`                            |
| Changes              | Features, fixes and major releases | Patches only                              |
| Stable npm tag       | `latest`                           | `v1-latest`                               |
| Pre-release npm tags | `alpha`, `beta`, `rc`, `next`      | `v1-alpha`, `v1-beta`, `v1-rc`, `v1-next` |
| CDN channels         | `v2-cdn-test`, `v2-cdn-live`       | `v1-cdn-test`, `v1-cdn-live`              |

**A v1 release does not move `latest` back from v2.** During the V1-to-V2 transition, stable V1 publication can advance `latest` if it is absent or behind the new V1 version. V1 rollback also moves `latest` if it points to the same version as `v1-latest`. See [V1 maintenance releases](release-process-and-distributions.md#releasing-v1-maintenance-patches).

To get the newest stable v1, use `@adyen/adyen-platform-experience-web@v1-latest`. Avoid `v1` or `v2` as tag names: npm interprets them as version ranges.

The [npm release validator](../../scripts/npm-publish/determine-release.mjs) checks the major and tag against the release line. Stable 2.x publishing also requires `v1-latest` to point to a stable 1.x version. Before publishing a new major, follow the [transition checklist](../../RELEASE_CHANNEL_STRATEGY.md#update-for-the-next-major).

### How the two lines evolve

V1 patches can ship while v2 is in beta. These example sequences show how each line advances, not a shared release schedule.

```mermaid
flowchart LR
    subgraph V2 [Mainline v2]
        direction LR
        A[2.0.0-alpha.1] -->|Switch to beta| B[2.0.0-beta.0] --> C[2.0.0-beta.1] -->|Promote| D[2.0.0]
    end
    subgraph V1 [Maintenance v1]
        direction LR
        E[1.14.3] -->|Direct patch| F[1.14.4] --> G[1.14.5-beta.0] -->|Promote| H[1.14.5]
    end
```

- **V2:** [Switching channels](../../.github/workflows/prepare-release.yml) resets the counter to `.0`. Staying on the same channel increments it by one.
- **V1:** The [v1 validator](../../scripts/release-v1/release-v1.mjs) allows only the next patch, either directly or starting at `.0` on one pre-release channel. The counter must advance by one without switching channels.

On both lines, promotion removes the pre-release suffix without another version bump.

## The version at runtime

To check the SDK on an integrator's page, run this in the browser console:

```js
window.AdyenPlatformExperienceMetadata.version;
```

The [build](../../config/defines/base-env.ts) injects the [package version](../../config/version.ts) into [`Core.version`](../../packages/shared/core/src/Core.ts). The [metadata global](../../src/global.ts) keeps the first value set on the page. If multiple versions are loaded, check the [`SDK-Version` header](../../packages/shared/core/src/Http/utils.ts) on the relevant API request. Analytics includes [`sdkVersion`](../../packages/shared/core/src/setupAnalytics.ts).

**Pinning the npm version does not pin CDN assets.** The [SDK major](../../packages/shared/core/src/constants.ts) selects the channel family. Translations, images and domain configuration on a channel must remain compatible with older builds that read from it.

Publishing and loading assets follow different rules:

- The [upload workflow](../../.github/workflows/upload-assets-to-release-tag.yml) allows pre-release assets only on the test CDN.
- In a standard build, [`environment: 'test'`](../../packages/shared/core/src/utils.ts) selects the test API but still reads live CDN assets. The [build configuration](../../config/defines/base-env.ts) selects the test CDN in development or with `USE_TEST_CDN=true`.

The [Skills CLI](../../packages/tools/cli/src/cli.ts) checks that its version matches the SDK installed in the project. Run the project's installed CLI rather than `@latest` when they differ.

## Support policy

When using the [public component guides](https://docs.adyen.com/platforms/components-overview/), select the same SDK major version as the integration. An example for v1 may use options that changed or no longer exist in v2.

Fixes ship in a new release on the affected line. The repository does not maintain separate branches for older minor or patch versions. If a bug affects both v1 and v2, verify the fix on both: a Vue 3 change may need a different implementation in Preact.

The [published package](../../package.json) bundles Vue and Bento. Integrators do not need to match a Vue peer dependency.

Direct integration questions to [Adyen Support](../../SUPPORT.md), bugs and feature requests to the [GitHub issue templates](../../.github/ISSUE_TEMPLATE/), and security reports to [responsible disclosure](../../SECURITY.md).
