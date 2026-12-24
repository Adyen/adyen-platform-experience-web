---
verified_against:
    v1: 'fb0515a6d97b5ff4c0459bcd265273ef90eb4d58'
    v2: 'eca1d12a43082c2e7ff6f5ffdf15e2474afa7090'
---

# Release process and distributions

Each Platform Experience Web SDK release produces two distributions from the same commit. Both carry the same version, but integrations load them differently.

| Distribution | How integrations use it | GitHub release asset |
| --- | --- | --- |
| npm package | Install `@adyen/adyen-platform-experience-web` and import the SDK and stylesheet into the application. The package includes ES modules, CommonJS and TypeScript declarations. | `adyen-adyen-platform-experience-web-{version}.tgz` |
| Adyen CDN bundle | Load the stylesheet and JavaScript entry directly from the CDN, without a bundler. In v2, the entry is an ES module that loads component code on demand. | `platform-components_cdn_{version}.tar.gz` |

## Release workflow diagram

Dotted arrows mark **PR merges** that start new runs. Solid arrows are reusable workflow calls within the same run.
The diagram shows the workflows on `main` and `version/v1.x`. See [GitHub Actions](../github-actions.md#releases) for the exact triggers and manual tools.

```mermaid
flowchart TD
    Prepare["prepare-release.yml"] -.->|Merge start PR into main| Bump["version-bump.yml"]
    Bump -.->|Merge version PR into main| Tag["tag-and-release.yml"]
    PrepareV1["prepare-v1-release.yml"] -.->|Merge version PR into version/v1.x| Tag
    Tag -->|Mainline| Npm["npm-publish.yml"]
    Tag -->|Stable mainline only| Assets["upload-assets-to-release-tag.yml"]
    Tag -->|V1 version PR| V1["release-v1.yml"]
    V1 --> Npm
    Tag -->|Manual on version/v1.x only| Rollback["rollback-v1-release.yml"]
```

On `main`, npm publication and the stable-only shared asset update can run in parallel. The sync PR to `develop`
depends on npm publication, not the asset update. The diagram ends at GitHub and npm; CDN deployment is a separate step.

## Releasing the current major

1. **Prepare the release.** Merge changes into `develop` with changesets describing their impact. Run **Prepare Release** and choose stable or a prerelease channel (`alpha`, `beta`, `rc` or `next`). The workflow automatically opens a release PR targeting `main`. When promoting a prerelease to stable, the PR uses the prerelease already on `main` rather than the latest changes on `develop`.
2. **Review the release PR.** Check which changes are included, then merge the PR into `main`. Merging it triggers Changesets to automatically open a second PR with the proposed package version and changelog.
3. **Publish the version.** Review and merge the version bump PR. This creates a [GitHub release](https://github.com/Adyen/adyen-platform-experience-web/releases) tagged `v{version}` with both archives and publishes the package to npm. Stable releases update `latest`; prereleases update only the selected prerelease tag.
4. **Publish the CDN assets.** Use [Assets Manager](https://adyen.atlassian.net/wiki/spaces/TECH/pages/356222897/Assets+Manager) to upload the assets from GitHub Releases to the Adyen CDN. Publishing the GitHub release alone does not deploy them to the CDN. Prereleases go to **test** only.
5. **Generate and share the integrity hashes (stable releases only).** Once the JavaScript and CSS files are available on the CDN, manually run [Generate SRI Hashes](https://github.com/Adyen/adyen-platform-experience-web/actions/workflows/generate-integrity-hash.yml) with the release tag (for example, `v2.0.0`). Send the technical writer the version, both CDN URLs and their corresponding Subresource Integrity (SRI) hashes from the run summary for publication in the new version's documentation.
6. **Sync `develop`.** Merge the follow-up PR from `main` to bring the released version, changelog and changeset updates back into `develop`.

## Releasing V1 maintenance patches

Run **Prepare V1 release** on `version/v1.x`. If it opens a PR only to enter or exit prerelease mode, merge that PR and rerun preparation.
Only merging the bot's **version PR** starts publication. After creating the GitHub release, the workflow waits for the `v1-release`
environment gate, publishes to npm and verifies publication before updating the V1 shared asset from the archived build.
It does not open a sync PR to `develop`.

See the [release channel strategy](../../RELEASE_CHANNEL_STRATEGY.md) and [V1 channel mapping](../../config/release-v1.json).
During the transition to V2, the [V1 publisher](https://github.com/Adyen/adyen-platform-experience-web/blob/version/v1.x/.github/workflows/npm-publish.yml)
can also advance `latest` if it is absent or behind the new stable V1 version. It does not move `latest` back from V2.
V1 rollback moves `latest` only if it already points to the same version as `v1-latest`.

## npm trusted publishing and provenance

We publish [@adyen/adyen-platform-experience-web](https://www.npmjs.com/package/@adyen/adyen-platform-experience-web) to the public npm registry using [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/). npm verifies the identity of the GitHub Actions release workflow through OpenID Connect (OIDC), so we do not need a long-lived npm publish token.

To trace a published version back to its source, open **Provenance** on that version's npm page. npm lists [`.github/workflows/tag-and-release.yml`](../../.github/workflows/tag-and-release.yml) as the **Build File** because it starts the release, even though it delegates the publish step to a reusable workflow.

For example, the provenance for [version 1.14.1](https://www.npmjs.com/package/@adyen/adyen-platform-experience-web/v/1.14.1) links to:

- **Built and signed on:** [GitHub Actions build summary](https://github.com/Adyen/adyen-platform-experience-web/actions/runs/34211524663/attempts/2)
- **Source Commit:** [`Adyen/adyen-platform-experience-web@4b102e0`](https://github.com/Adyen/adyen-platform-experience-web/commit/4b102e004803cfab8a330ec816d392ce69debf0d)
- **Build File:** [`.github/workflows/tag-and-release.yml` at that commit](https://github.com/Adyen/adyen-platform-experience-web/blob/4b102e004803cfab8a330ec816d392ce69debf0d/.github/workflows/tag-and-release.yml)
- **Public Ledger:** [Sigstore transparency log entry](https://search.sigstore.dev/?logIndex=2756327231)

## Which assets go to the CDN?

The **versioned bundle** comes from `v{version}`. Keep the JavaScript entry, `chunks/` directory and stylesheet together so the entry can load the matching components.

The **shared assets** come from a GitHub release for the major version and environment. For v2, look for `platform-components-v2_cdn.tar.gz` on `v2-cdn-test` or `v2-cdn-live`. The test archive includes the browser bundle alongside the shared assets. The live archive contains only shared assets, so it does not replace the versioned bundle.

Both npm and CDN integrations fetch [runtime data from the CDN](cdn-translations-datasets-and-domain-configuration.md), including translations, datasets and domain configuration. Updating these files can affect integrations pinned to an older SDK version within the same major.
