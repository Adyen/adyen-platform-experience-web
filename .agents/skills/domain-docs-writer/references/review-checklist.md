# Review checklist

## Evidence and scope

- [ ] Every component comes from current public exports, not guessed folder names.
- [ ] Claims about source, defaults, constants, and test coverage have been checked in current files.
- [ ] Each documented flow was traced through its request and state/callback result.
- [ ] Mock behavior is not presented as proof of backend policy.
- [ ] Existing user edits are preserved; only authorized docs changed.

## Structure

- [ ] Each page follows its [template](templates.md): standard headings in order, standard sentences kept, optional sections only when useful.
- [ ] `*Details` components use a `docs/details/` folder, not `docs/detail/`.
- [ ] Terminology and backtick use match the templates' wording section.
- [ ] Flexible sections (integration steps, flows, behavior rules) are named in the same style as reports and disputes.
- [ ] Each page was compared side by side with its matching worked-example page; intentional differences are listed in the report.
- [ ] Quoted standard sentences and `> **Note:**` blocks from the templates appear verbatim.
- [ ] Flow and relationship diagrams use Mermaid, not plain-text trees.

## README

- [ ] Purpose, ownership, exclusions, and annotated source layout are present.
- [ ] Shared Core/auth links are direct; the README is not a second Core guide.
- [ ] Exact role names and complete mock endpoint sets are separate from availability/action gates.
- [ ] Roles table is followed by "Component availability and action permissions", a registry-linked component/endpoint table, and action-gate bullets.
- [ ] Multi-component lists put the bolded, backticked name alone on each numbered line, with exactly two nested bullets (what it does; how it relates or mounts) and a blank line between items.
- [ ] The action-gate bullets are introduced by a sentence ending with a colon.
- [ ] Public documentation lists the component guide (with the version 2.x sentence), the Session authentication API, and Component libraries.
- [ ] Missing endpoints are described accurately: unavailable, hidden, disabled, or no-op.
- [ ] Multi-component relationships include verified defaults, host overrides, IDs, and standalone support.
- [ ] Every cross-cutting claim applies to every component, or explicitly names the differences.
- [ ] Internal guides include Engineering Principles, boundaries, Core/auth, coding standards, tests, and development.
- [ ] Public docs are relevant, reachable or reported inaccessible, and version differences are explicit.

## Component guides

- [ ] Integration imports exist through the SDK entry; aliases and callback payloads match source.
- [ ] Integration has a Props table after Exports covering every public constructor prop, inherited props, required fields, callback payloads, and relevant limits.
- [ ] Integration has required public props, styles, a stable mount target, and cleanup; no internal wiring props.
- [ ] Internal-only props and embedding callbacks live in architecture; public-type/runtime mismatches have a clear caveat rather than an invented public API.
- [ ] Examples do not accidentally mount multiple instances into one target.
- [ ] Architecture separates code navigation from actionable change locations; the public exports row in "Where to start" links to the publish barrel (e.g. `publish/src/index.ts`), not an implementation file.
- [ ] “Where to make a change” links shared Stories and tests guidance.
- [ ] Stories, fixtures, mocks, tests, and translation paths actually exist.
- [ ] Behaviors explain non-obvious conditions, resets, failures, and precedence without duplicating flows.
- [ ] Time zones and IDs are checked separately for each component and for embedded/standalone use.
- [ ] Limits have units and scope; callbacks distinguish request success from final business outcomes.
- [ ] Public-contract labels are justified, not applied indiscriminately to implementation choices.

## Mechanical checks and report

- [ ] No placeholders or stale flat-doc paths remain in generated domain docs.
- [ ] Local link targets and heading anchors are manually verified, resolving relative paths from the source Markdown file.
- [ ] Source links name symbols in surrounding text and do not use brittle line anchors.
- [ ] Inbound references to moved files are searched and handled within scope.
- [ ] Prettier and `git diff --check` pass for the intended changes.
- [ ] New docs are checked for ignore rules; no force-add or ignore-file changes without permission.
- [ ] Final report distinguishes source review, example type-checking, link checks, and runtime tests, with gaps stated.
