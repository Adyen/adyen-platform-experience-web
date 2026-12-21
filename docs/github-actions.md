# GitHub Actions

Start with [PR checks](#pull-request-checks), [releases](#releases), or [translations and scheduled work](#translations-and-scheduled-work).
The [Actions tab](https://github.com/Adyen/adyen-platform-experience-web/actions) shows runs. The files in
[`.github/workflows`](../.github/workflows) define what can run, not whether GitHub has enabled it.

## Pull request checks

These workflows start independently, not from `pull-request.yml`. A PR event means opening, reopening or pushing
changes to a PR. Branch filters match the **target** branch. Review events can start a run even when its jobs are skipped.

| Workflow | When | What it does |
| --- | --- | --- |
| [Pull Request workflow](../.github/workflows/pull-request.yml) | PR or approval targeting `develop`, `main`, `group/*` or `version/v1.x` | Checks translation catalogs, keys and instructions, reports key changes, checks commit messages and builds the SDK. Lint and type checks run for `develop` and `group/*`; the built SDK contract check runs for `develop` and `main`. See the V1 differences below. |
| [Unit Test Coverage](../.github/workflows/test-coverage.yml) | PR or approval targeting `develop`, `main` or `group/*` | Runs unit tests. Only same-repository PR events targeting `develop` or `group/*` produce LCOV and a changed-code coverage comment. The changed-lines result is advisory, not the unit tests themselves. |
| [SonarCloud](../.github/workflows/sonarcloud.yml) | Called by `test-coverage.yml` for eligible `develop` PRs; independently on pushes to `develop` | Downloads the PR's unit coverage artifact or regenerates coverage on push, verifies source paths and runs analysis. Skips Dependabot. |
| [Integration Tests](../.github/workflows/integration-tests.yml) | PR or submitted review targeting `develop`, `main`, `group/*` or `pre-release/*` | Checks for approval of the current head commit, builds Vue Storybook once, then runs two Playwright shards against mocked APIs. Uploads reports on failure. |
| [Compressed Size](../.github/workflows/compressed-size.yml) | PR targeting `develop`, `main`, `group/*` or `version/v1.x` | Compares compressed JavaScript sizes under `dist/es` and reports the difference on the PR. |
| [Leaked Secrets Scan](../.github/workflows/trufflehog.yml) | PR targeting `develop`, `main` or `version/v1.x` | Runs TruffleHog between the PR base and head commits. |

**Why did a check skip?**

- PR changes limited to `README.md`, `LICENSE` and `.gitignore` do not trigger the build or unit coverage workflows. That filter does not apply to reviews.
- A new commit needs its own approval for integration tests. Another approval can skip the expensive steps if the same commit already passed.
- The build, unit and integration workflows recognize the release bot's `chore/sync-main-into-develop*` PRs and skip the expensive work.
- On `version/v1.x`, the [V1 build](https://github.com/Adyen/adyen-platform-experience-web/blob/version/v1.x/.github/workflows/pull-request.yml) runs unit tests, lint and type checks itself. Release-impacting changes require a new patch Changeset. The [V1 integration workflow](https://github.com/Adyen/adyen-platform-experience-web/blob/version/v1.x/.github/workflows/integration-tests.yml) includes that target and tests Preact instead of Vue.

## Releases

Solid arrows are direct reusable workflow calls (`jobs.<job>.uses`) inside the same run. Dotted arrows require a
**PR merge** and start a new run. Creating a PR is not enough to publish. The release workflow uses the definitions
on the release branch, which can differ from `develop`.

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

### Mainline

1. Manually run [Prepare Release](../.github/workflows/prepare-release.yml). It starts from `develop`, calculates the
   proposed version with Changesets and opens a PR into `main`. A prerelease uses `pre-release/<channel>`; stable
   uses `develop` or a promotion branch from `main` when exiting prerelease mode.
2. Merge the PR with its `Start release v` or `Start pre-release v` title prefix. [Version Bump](../.github/workflows/version-bump.yml)
   runs Changesets against `main` and opens or updates the version PR. It also supports manual dispatch.
3. Merge a `changeset-release/*` or `bump/*` branch into `main`. [Create a tag and GitHub release](../.github/workflows/tag-and-release.yml)
   validates the version, builds the package, creates `v<version>` and attaches the npm tarball and versioned CDN archive.
   Manual dispatch on `main` starts here directly, **not** at release preparation.
4. After the GitHub release, npm publication and the stable-only live CDN asset update can run in parallel.
   Successful npm publication opens a sync PR back to `develop` without waiting for the CDN job.
   The [V2.0.0-beta.2 run](https://github.com/Adyen/adyen-platform-experience-web/actions/runs/47089989605) shows npm and sync succeeding with the live update skipped.

### V1 maintenance

1. [Configure V1 Changesets](../.github/workflows/configure-v1-changesets.yml) is a manual bootstrap from `main`,
   not a step for each release. If needed, it opens a PR to install release automation and set the Changesets base to `version/v1.x`.
2. Run [Prepare V1 release](../.github/workflows/prepare-v1-release.yml) on `version/v1.x` with `stable`, `alpha`, `beta`, `rc` or `next`.
   If it opens a PR only to enter or exit prerelease mode, merge it and rerun preparation. Otherwise it applies
   Changesets and opens the version PR with the changelog and version changes.
3. Merging the repository bot's `chore/v1-release-<version>` PR titled `chore(release): prepare v1...` into
   `version/v1.x` routes through `tag-and-release.yml` to [Release V1](../.github/workflows/release-v1.yml).
   It verifies the PR contents, version transition and previous tag, then creates a GitHub release with checksums and rollback assets.
4. After the `v1-release` environment gate, `release-v1.yml` calls `npm-publish.yml`, verifies publication, then replaces
   the V1 CDN asset itself using the archived build. It does **not** call `upload-assets-to-release-tag.yml` or sync to `develop`.

### Publication and manual tools

| Workflow | Purpose and constraints |
| --- | --- |
| [NPM publish package](../.github/workflows/npm-publish.yml) | Called only. Checks out the source SHA, validates the release line, version and npm tag, then verifies and publishes the caller's tarball with provenance. A V1 retry can reuse an existing package only if integrity and tag match. Stable V2 requires `v1-latest` to resolve to stable V1. |
| [Upload assets to release tag](../.github/workflows/upload-assets-to-release-tag.yml) | Called for stable mainline or run manually with `test`/`live`, `v1`/`v2` and a full SHA or version tag. Validates the source, rebuilds and replaces the asset on `v<major>-cdn-<environment>`, then downloads and compares it. Prereleases are test-only. This is separate from attaching an archive to `v<version>`. |
| [Generate SRI Hashes](../.github/workflows/generate-integrity-hash.yml) | Run manually with a stable `vX.Y.Z` to fetch the CDN entry JS and CSS and print SHA-384 integrity values and integration examples. Supports `workflow_call` but has no active caller here. |
| [Rehearse V1 release](../.github/workflows/rehearse-v1-release.yml) | Manual on `version/v1.x`. Exercises prerelease and stable versioning, checks and builds. npm publication is a dry run; it requires confirmation of a manual npm tag rehearsal and **temporarily replaces the test CDN asset** before restoring it. |
| [Verify V1 maintenance release tag](../.github/workflows/verify-v1-maintenance-tag.yml) | Manual on `main`. Checks that `v1-latest` points to the exact stable version on `version/v1.x`. Does not move tags. |
| [Roll back V1 release](https://github.com/Adyen/adyen-platform-experience-web/blob/version/v1.x/.github/workflows/rollback-v1-release.yml) | On `version/v1.x`, manually dispatch [the release entry point](https://github.com/Adyen/adyen-platform-experience-web/blob/version/v1.x/.github/workflows/tag-and-release.yml) with the version to restore. It calls rollback to validate the existing release, restore npm tags and replace the CDN asset from the checksummed archive. The `develop` copy instead declares manual dispatch and expects npm tags to have been moved already. |

See the [release channel strategy](../RELEASE_CHANNEL_STRATEGY.md) and [V1 channel mapping](../config/release-v1.json).
One transition rule differs from the general strategy: the [V1 publisher](https://github.com/Adyen/adyen-platform-experience-web/blob/version/v1.x/.github/workflows/npm-publish.yml)
can also advance `latest` when it is absent or behind the new stable V1 version. It does not move `latest` back from V2.
V1 rollback moves `latest` only if it already points to the same version as `v1-latest`.

## Translations and scheduled work

The two Smartling workflows are **separate manual runs**. Select `develop` for V2 or `version/v1.x` for V1.

| Workflow | What it does |
| --- | --- |
| [Upload translations](../.github/workflows/upload-translations.yml) | Sends source files to Smartling and creates a translation job. `authorize_job` optionally authorizes it immediately; the default is off. |
| [Download translations](../.github/workflows/download-translations.yml) | Downloads completed translations. On `develop`, the [post-download script](../scripts/process-translations/post-download.sh) splits the SDK catalogs into domains and regenerates the SDK catalogs. Changes open or refresh a PR from `bot/translations-v2` or `bot/translations-v1` into the selected branch. |
| [Close Stale Issues and Pull Requests](../.github/workflows/stale.yml) | Mondays at 08:00 UTC. Marks issues stale after 30 days and PRs after 14, then closes them after 7 more inactive days. Exempts `pinned` issues and `work-in-progress` PRs. |
| [Daily Contract Tests](../.github/workflows/contract-tests.yml) | **Disabled in GitHub.** Configured for 14:00 UTC daily or manual dispatch. Runs `test:contract` against test and live environments and sends the combined result to Slack. This is separate from the SDK contract check in PR builds. |
