---
verified_against:
    v1: 'fb0515a6d97b5ff4c0459bcd265273ef90eb4d58'
    v2: 'eca1d12a43082c2e7ff6f5ffdf15e2474afa7090'
---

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
| [Unit Test Coverage](../.github/workflows/test-coverage.yml) | PR or approval targeting `develop`, `main` or `group/*` | Runs unit tests. Only same-repository PR events targeting `develop` or `group/*` produce LCOV and a changed-code coverage comment. The changed-code check fails if a changed file is missing from the coverage report, or if coverage is below 80% once at least 20 changed lines need covering. |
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

See the [release workflow diagram](architecture/release-process-and-distributions.md#release-workflow-diagram) and the
instructions for [the current major](architecture/release-process-and-distributions.md#releasing-the-current-major)
and [V1 maintenance](architecture/release-process-and-distributions.md#releasing-v1-maintenance-patches).
GitHub runs the definitions on the release branch, which can differ from `develop`.

| Workflow | Trigger and responsibility |
| --- | --- |
| [Prepare Release](../.github/workflows/prepare-release.yml) | Manual. Opens the initial release PR into `main`. |
| [Version Bump](../.github/workflows/version-bump.yml) | Manual or triggered by merging a PR titled `Start release v...` or `Start pre-release v...` into `main`. Opens or updates the Changesets version PR. |
| [Create a tag and GitHub release](../.github/workflows/tag-and-release.yml) | A merge from `changeset-release/*` or `bump/*` into `main`, or manual dispatch on `main`, starts mainline publication. On `version/v1.x` it routes version PRs to Release V1 and manual runs to rollback. |
| [Prepare V1 release](../.github/workflows/prepare-v1-release.yml) | Manual on `version/v1.x`. Opens a prerelease state PR or a version PR. |
| [Release V1](../.github/workflows/release-v1.yml) | Called for a merged same-repository bot PR from `chore/v1-release-<version>` titled `chore(release): prepare v1...`. Validates the changes and builds the release and rollback archives. |
| [NPM publish package](../.github/workflows/npm-publish.yml) | Called by both release paths. Verifies the caller's tarball and publishes it with [npm provenance](architecture/release-process-and-distributions.md#npm-trusted-publishing-and-provenance). |
| [Upload assets to release tag](../.github/workflows/upload-assets-to-release-tag.yml) | Called for stable mainline or dispatched manually with an environment, major and source SHA or tag. Replaces and verifies the [shared asset archive](architecture/release-process-and-distributions.md#which-assets-go-to-the-cdn) on GitHub, not the CDN itself. |
| [Generate SRI Hashes](../.github/workflows/generate-integrity-hash.yml) | Manual. Reports integrity hashes for the deployed JS and CSS. Supports `workflow_call` but has no active caller here. |

### V1 maintenance tools

| Workflow | Trigger and responsibility |
| --- | --- |
| [Configure V1 Changesets](../.github/workflows/configure-v1-changesets.yml) | Manual on `main`. Opens a bootstrap PR to install V1 automation and configure the Changesets base branch if needed. |
| [Rehearse V1 release](../.github/workflows/rehearse-v1-release.yml) | Manual on `version/v1.x`. Exercises prerelease and stable versioning, checks and builds. npm publication is a dry run; it requires confirmation of a manual npm tag rehearsal and **temporarily replaces the test CDN asset** before restoring it. |
| [Verify V1 maintenance release tag](../.github/workflows/verify-v1-maintenance-tag.yml) | Manual on `main`. Checks that `v1-latest` points to the exact stable version on `version/v1.x`. Does not move tags. |
| [Roll back V1 release](https://github.com/Adyen/adyen-platform-experience-web/blob/version/v1.x/.github/workflows/rollback-v1-release.yml) | On `version/v1.x`, manually dispatch [the release entry point](https://github.com/Adyen/adyen-platform-experience-web/blob/version/v1.x/.github/workflows/tag-and-release.yml) with the version to restore. It calls rollback to validate the existing release, restore npm tags and replace the CDN asset from the checksummed archive. The `develop` copy instead declares manual dispatch and expects npm tags to have been moved already. |

## Translations and scheduled work

The two Smartling workflows are **separate manual runs**. Select `develop` for V2 or `version/v1.x` for V1.
See [Translations](architecture/translations.md#getting-text-translated) for when to run them and how the results reach the SDK.

| Workflow | What it does |
| --- | --- |
| [Upload translations](../.github/workflows/upload-translations.yml) | Sends source files to Smartling and creates a translation job. `authorize_job` optionally authorizes it immediately; the default is off. |
| [Download translations](../.github/workflows/download-translations.yml) | Downloads completed translations. On `develop`, the [post-download script](../scripts/process-translations/post-download.sh) splits the SDK catalogs into domains and regenerates the SDK catalogs. Changes open or refresh a PR from `bot/translations-v2` or `bot/translations-v1` into the selected branch. |
| [Close Stale Issues and Pull Requests](../.github/workflows/stale.yml) | Mondays at 08:00 UTC. Marks issues stale after 30 days and PRs after 14, then closes them after 7 more inactive days. Exempts `pinned` issues and `work-in-progress` PRs. |
| [Daily Contract Tests](../.github/workflows/contract-tests.yml) | **Disabled in GitHub.** Configured for 14:00 UTC daily or manual dispatch. Runs `test:contract` against test and live environments and sends the combined result to Slack. This is separate from the SDK contract check in PR builds. |
