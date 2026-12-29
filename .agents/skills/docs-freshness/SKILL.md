---
name: docs-freshness
description: This skill should be used when the user asks to "check the docs for staleness", "update the developer docs", "refresh verified_against", "advance the doc SHAs", "verify the docs against V1/V2", or otherwise review or update documents that carry `verified_against` frontmatter.
user-invocable: true
disable-model-invocation: false
---

# Documentation Freshness

## Goal

Keep developer documents accurate against the source they describe. Each document records the exact commits its claims were verified against in `verified_against` frontmatter. Review those claims against a newer snapshot, report or fix what is stale, and advance a SHA only after a complete review.

The rules in the `Documentation freshness` section of `AGENTS.md` are authoritative. This skill is the step-by-step procedure for applying them.

## Metadata format

```yaml
---
verified_against:
    v1: '<full V1 commit SHA>'
    v2: '<full V2 commit SHA>'
---
```

- The block belongs in the YAML frontmatter at the top of the file. Other frontmatter fields can come before or after it; the checker ignores them.
- Keys are major versions (`v1`, `v2`). Values are full 40-character commit SHAs in single quotes, indented four spaces. This is Prettier's YAML style; the pre-commit hook rewrites other styles under `packages/`.
- Include only versions that were verified. An omitted version means unverified, not incompatible.
- Never record a branch, tag or other moving ref. Never add file lists or path mappings; the document's claims define what to compare.

## Choose the mode first

| Request                                       | Mode        | May edit                                  |
| --------------------------------------------- | ----------- | ----------------------------------------- |
| "Check", "review", "is this stale?", "audit"  | Review only | Nothing. Report findings.                 |
| "Update", "fix", "refresh", "advance the SHA" | Update      | Prose and metadata, under the rules below |

If the request does not say which, ask. Do not edit during a review-only request, even to fix an obvious typo.

## Find the documents

Use Git, not a filesystem search. Some local setups ignore `docs/` through `.git/info/exclude`, so `rg` and editor search can silently skip tracked documents.

```sh
git grep -l '^verified_against:' -- '*.md'
```

Expected scope: root technical guides (`README.md`, `CONTRIBUTING.md`, `BOUNDARIES.md`, `RELEASE_CHANNEL_STRATEGY.md`), shared guides under `docs/architecture/`, `docs/coding-standards/` and `docs/github-actions.md`, and domain `README.md` plus `docs/*.md` under `packages/domains/<domain>/`.

Out of scope unless the user asks: `AGENTS.md` (its schema is an example, not metadata), `CHANGELOG.md`, policies (`CODE_OF_CONDUCT.md`, `SECURITY.md`, `SUPPORT.md`), ADRs in `docs/adr/`, skills, templates, and untracked or ignored local notes. `docs/external-documentation.md` is deliberately unstamped: its claims are about ownership and publication, which source commits cannot attest.

## Establish baselines and targets

1. Read each document's `verified_against` entries. These are the baselines.
2. Pick one target commit per requested major and resolve it to a full SHA:
    - V2 (current major): the commit the user names, otherwise the tip of `develop`.
    - V1 (maintenance): the commit the user names, otherwise the tip of `version/v1.x`.
    - Fetch first if the remote may have moved, and say which ref and SHA you used.

    ```sh
    git fetch origin develop version/v1.x
    git rev-parse origin/develop origin/version/v1.x
    ```

3. Confirm the target belongs to the right major by branch, not by `package.json`. The version number lags behind the branch split: `develop` reported 1.x for 194 commits after `version/v1.x` split off. A V2 target must be on `develop` and not on `version/v1.x`; a V1 target must be on `version/v1.x`.

    ```sh
    git merge-base --is-ancestor <sha> origin/develop && ! git merge-base --is-ancestor <sha> origin/version/v1.x
    ```

4. If a baseline is identical to its target, the claims for that version need no source review. Say so and leave the entry unchanged.
5. Never compare V1 claims against V2 source, or the reverse.

## Review the claims

Work claim by claim, not file by file.

1. List the document's factual claims: commands, versions, paths, exports, defaults, limits, timings, workflow triggers, behavior rules and links into the source.
2. Inspect the change between snapshots:

    ```sh
    git diff --stat <baseline-sha> <target-sha>
    git diff <baseline-sha> <target-sha> -- <paths the claims depend on>
    git show <target-sha>:<path>
    ```

3. Follow each claim to its real implementation, types, tests, configuration and shared dependencies, including renamed or moved code (`git diff -M --name-status`). Do not limit the search to the document's own directory or to the document's Git history.
4. Decide for each claim: still accurate, stale, or could not be verified. Changed code is a reason to look, not proof that the prose is wrong.
5. Distinguish descriptions from requirements. If a document states a rule ("domains must not import other domains") and the code now violates it, report the violation; do not rewrite the rule to match.

### Version-specific traps

- **V1 publishes Preact.** The V1 snapshot also contains Vue sources, but the public domain barrels (`packages/domains/<domain>/publish/src/index.ts`) re-export from `../../preact/publish/src`. Verify V1 claims against the published Preact path, not the unused Vue code.
- **V1 and V2 differ in kind, not only in detail.** V2 introduced the Vue runtime, Bento components and translations, `UIElement` props composition, CDN lazy loading and the Cash Out domain. A V2 guide on those topics does not become V1-verified because the business concept exists in V1.
- **`develop` is not what is deployed.** Release workflows on `main` can differ from `develop`. When a claim concerns released or deployed behavior, check the branch that actually runs it.
- **A README's verification does not cover the guides it links to.** Each linked guide has its own metadata.

## Report (review mode)

For each stale claim give:

- document and line or heading
- version, baseline SHA and target SHA
- source evidence (path at the target commit, plus the relevant lines or diff)
- the proposed correction

Then list claims confirmed accurate and claims you could not verify, with the reason. Make no edits.

## Update (update mode)

1. Re-read each file immediately before editing; users edit these documents directly.
2. Correct only verified stale claims. Keep the document's structure, domain-specific details and unrelated content. Do not reformat tables or rewrite paragraphs you did not need to change.
3. Advance a version's SHA only when every claim applicable to that version has been checked against the target. A complete review with no prose changes still advances the SHA. A partial review leaves it unchanged; report what remains.
4. Add a missing version (for example a first `v1` entry) only after verifying all of the document's applicable claims against that version's snapshot. Do not invent a baseline.
5. Do not record a target whose claims depend on uncommitted or unpushed source changes. Verify against a committed snapshot that others can check out.
6. Never advance a SHA just because the document was edited.

## Validate

Run the bundled checker from the repository root:

```sh
node .agents/skills/docs-freshness/scripts/check-verified-against.mjs
```

It checks every tracked Markdown file with `verified_against`: the block format, that keys are `vN` with full SHAs, that each `vN` SHA is on that major's branch and not on an older major's branch, and that relative links in the document point to existing files. Fix every reported error.

The branch for each major is set in `VERSION_BRANCHES` at the top of the script. When a new major starts, update that map. The checker requires each SHA to be reachable from a matching remote-tracking branch; local branches never qualify. Missing commits, missing remote-tracking branches (including those needed to exclude older majors), and unconfigured majors fail validation rather than skipping the check. Fetch the required branches and history before running it, especially in shallow or stale clones. The checker uses fetched refs, not a live remote query; it cannot detect a remote history rewrite until those refs are updated.

Also:

- Check anchors (`file.md#heading`) and code examples you changed by hand; the checker only confirms the target file exists.
- Run `pnpm exec prettier --check <changed files under packages/>`.
- Run `git diff --check` and review `git diff` to confirm only intended lines changed.

## Commit

Only commit when the user asks. Follow the commit rules in `AGENTS.md` (Conventional Commits, body lines of 100 characters or fewer, no agent attribution). A typical message is `docs: refresh verified sources for <scope>`; list the stale claims corrected and the SHAs advanced in the body.

The pre-commit hook runs Prettier on Markdown under `packages/`. If a local ignore rule covers `docs/`, lint-staged can report that `packages/domains/*/docs` paths are ignored while still committing. Stage with `git add -u -- <paths>` and confirm afterwards that `git diff HEAD` is empty for the documents.

## Summary to give the user

- documents reviewed, per version, with baseline and target SHAs
- stale claims found and, in update mode, how each was corrected
- SHAs advanced and SHAs deliberately left unchanged (with the reason)
- claims that could not be verified
- validation commands run and their results
