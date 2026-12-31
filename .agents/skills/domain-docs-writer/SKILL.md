---
name: domain-docs-writer
description: Create or refresh code-verified documentation for a domain package in this repository (README plus per-component integration, architecture, and behaviors guides) in the shared structure used by every domain. Use for requests such as "document the transactions domain" or "refresh the disputes docs against current source", not for generating a repository-wide wiki.
user-invocable: true
disable-model-invocation: false
---

# Domain Docs Writer

## Goal and scope

Produce accurate, useful documentation for `packages/domains/<domain>/` that looks and reads the same as every other domain's docs. Two references divide the work:

- [Templates](references/templates.md) give every page the same layout, headings, and standard sentences. Start from them; they leave room for domain-specific sections.
- [Writing principles](references/principles.md) guide what goes inside each section, with reports and disputes as worked examples.

Only change documentation in the requested domain unless the user asks for more. Review/audit requests are read-only. Do not fix product code, commit, stage files, or post review comments as part of this workflow.

Example requests:

- `/domain-docs-writer Document the transactions domain.`
- `/domain-docs-writer Refresh disputes docs against the current source.`
- `/domain-docs-writer Inventory transactions and propose its docs structure without writing files.`

## Read first

1. Repository instructions and any instructions beneath the target domain.
2. Existing target docs and working-tree changes. Preserve user edits.
3. The [templates](references/templates.md), then the [writing principles](references/principles.md) and the examples they link (for quality and tone, not as evidence for another domain).
4. The [source inventory](references/source-inventory.md) and [review checklist](references/review-checklist.md).

Resolve paths in this skill from the repository root unless they are Markdown links. If a reference moved, find its current equivalent; never recreate an old layout just to match these instructions.

## Workflow

### 1. Establish the scope

- Identify the domain and requested components. Ask only if the request does not identify a target or the scope is genuinely ambiguous.
- Inspect tracked, untracked, and ignored docs. Use `git status --short` and `git check-ignore -v -- <new-paths>` to detect ignore rules, including local excludes.
- Do not overwrite or move existing work blindly. When reorganizing existing docs, update inbound links as well as links inside moved files.
- Treat existing docs and public documentation as leads. Current source determines current implementation behavior; record version differences rather than silently mixing them.

### 2. Inventory before drafting

Follow [source-inventory.md](references/source-inventory.md). Build a compact working evidence table:

| Component / topic | Claim or question                      | Source symbol and file                     | Evidence / status      | Destination        |
| ----------------- | -------------------------------------- | ------------------------------------------ | ---------------------- | ------------------ |
| Component         | SDK export and constructor props       | Publish barrels, SDK entry, external types | Verified or unresolved | Integration        |
| Component         | Availability endpoint and action gates | Registry, container, composables           | Verified or unresolved | README / behaviors |

Keep this table in working notes, not as a new permanent domain document unless requested. For every export, callback, role, default, limit, time zone, reset, retry, and permission claim, identify its source. Mark unresolved items; investigate or omit them instead of guessing.

Trace important flows end to end: element → container → UI/composable → endpoint → state update/callback. Read relevant tests as independent evidence of intended behavior. A fixture demonstrates a scenario, not the full backend contract.

### 3. Map the inventory onto the templates

Place each verified fact where the [templates](references/templates.md) put it: one `docs/<component>/` folder per public component, README for domain-wide context, integration/architecture/behaviors guides for the rest. Decide the open parts here: optional sections, extra integration steps, flow sections, and behavior rules.

- If existing docs in the target domain differ from the templates, align them where it helps readers and report what changed. Do not invent a new layout.
- If something genuinely does not fit, add a section rather than bending a standard one, and mention it in the report so the templates can evolve.
- If the user asked only for an inventory or proposal, stop here and present the file list with planned sections.

### 4. Write

- Immediately before drafting each page, reread its closest worked example in full: Disputes for a multi-component domain, Reports for a single component. Do not draft structure from memory or from an earlier summary.
- Keep the standard headings and sentences from the templates. Write everything else for this domain.
- README: purpose and boundaries, components and how they relate, session needs, and where to read next. Keep component-specific edge cases out of it. A cross-cutting claim must hold for every component, or name the differences.
- Integration: what a host can import, mount, configure, and clean up, using only public options.
- Architecture: helps maintainers find and change code; internal wiring belongs here.
- Behaviors: non-obvious rules a maintainer could break, with the reason when it is not obvious.
- When unsure how to phrase or size something, match the closest equivalent section in reports or disputes.

Link to the publish barrel when discussing export selection, the type definition when discussing a shape, and implementation files when explaining behavior. Name the relevant symbol in prose. Avoid line-number anchors such as `#L4`, which drift.

### 5. Verify content and examples

Apply [review-checklist.md](references/review-checklist.md) to every file. In particular:

- Validate imports through the SDK entry, not just internal barrels. Do not invent exported callback-payload types; use a real SDK type or derive a type from the exported props when appropriate.
- Verify callback timing and payloads at call sites; distinguish successful submission from final business resolution.
- Distinguish a missing endpoint that prevents rendering, hides an action, disables it, or silently skips a request. Read the template and handler together.
- Trace date display and request bounds separately, including standalone vs embedded details.
- Label **public contract** only for externally consumed behavior supported by source/tests or explicit compatibility policy, not every current implementation detail.
- Ensure examples match public types, required props, customization keys, defaults, and lifecycle. Type-check representative examples using the repository's existing TypeScript setup where feasible. Report when examples were only source-reviewed.

Do not claim runtime validation from source review or link validation. If a behavior remains ambiguous, narrow the wording or report the gap.

### 6. Validate the files

From the repository root (substitute the actual domain):

```bash
pnpm exec prettier --check "packages/domains/transactions/{README.md,docs/**/*.md}"
git diff --check
git status --short
```

Compare each page side by side with its template and the matching worked-example page before finishing. Walk both in order and confirm the same headings, the quoted standard sentences, the `> **Note:**` blocks, list shapes, table columns, and diagram format. Record every intentional difference and give its reason in the report; fix every unintentional one. Fact, link, and type checks do not cover structure. Manually verify local Markdown link targets and heading anchors in changed docs, resolving relative paths from the directory containing each Markdown file. Check public URLs separately with the available fetch/browser tools; preserve known-valid paths such as `/marketplaces/` rather than rewriting them by convention.

Passing paths explicitly also checks files Git ignores. Inspect ignored new paths explicitly with `git check-ignore -v`; `git status` alone can miss new docs. Report ignore rules without changing them or force-adding files.

For moved guides, search the repository for references to the old paths and repair affected links within the authorized scope. Report out-of-scope broken references.

Docs-only work does not require the full product build or test suite. Run narrow checks when examples or claims need them. Fix validation failures before calling the docs complete.

## Completion report

List the files created/updated, the component coverage, and the checks run with their results. State any unverified examples, inaccessible public links, uncertain behaviors, ignored files, or out-of-scope references. Do not imply the docs were committed or staged.
