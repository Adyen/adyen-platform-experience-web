# Source inventory

Paths below are relative to the repository root. Confirm them on each run; do not substitute legacy `src/components/external/` paths for the domain packages.

| Question                      | Starting points                                                                                                                  | Verify                                                                                                                                                                                                                     |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What is public?               | `packages/domains/<domain>/publish/src/index.ts`, `vue/publish/src/index.ts`, `domain/src/index.ts`; `packages/sdk/src/index.ts` | Follow re-exports and aliases through the SDK. Internal exports are not automatically SDK exports.                                                                                                                         |
| What constructs a component?  | `vue/src/<Component>/<Component>Element.ts`, adjacent `types.ts`, domain prop types                                              | Class alias, `static readonly type`, required fields, `UIElementProps` composition, inherited appearance/callbacks.                                                                                                        |
| What renders and fetches?     | Containers, components, composables under `vue/src/<Component>/`                                                                 | Request prerequisites, actual endpoint args, parent/child prop forwarding, loading/empty/error states.                                                                                                                     |
| What makes it available?      | `packages/shared/core/src/session/utils/sessionAwareComponentAvailability/helpers/componentAvailabilityRegistry.ts`              | Match the element's type to its availability endpoint. Do not infer it from the component name.                                                                                                                            |
| What roles/endpoints exist?   | `packages/shared/testing/src/storybook-helpers/sessionRequest.ts`, `packages/shared/testing/src/msw/rolesToEndpointsMapping.ts`  | Exact role strings vs named mock endpoint sets, spreads/inherited endpoints, endpoint operation names. This is mock configuration, not proof of live backend role policy. Cross-check public session docs where available. |
| What enables an action?       | Component template, handler, composable, session endpoint lookup                                                                 | Business eligibility AND endpoint capability; hidden vs disabled vs no-op; nested component availability.                                                                                                                  |
| What are defaults and limits? | Domain constants/types, Vue defaults, shared helpers                                                                             | Effective precedence, enum values, units, per-file vs total limits, fallback values.                                                                                                                                       |
| What happens on transitions?  | Watchers, computed state, handlers, cleanup callbacks                                                                            | ID changes, filter changes, back/close, retry, success/error, overlapping or repeated actions.                                                                                                                             |
| What do dates mean?           | Formatters, account lookup, filter utilities, API request construction                                                           | Source time zone for each component, standalone/embedded differences, UTC bounds vs local display.                                                                                                                         |
| What is emitted?              | Callback call sites, domain `analyticsConstants.ts`, `packages/shared/core/src/EventDispatcher/eventDispatcher/core-events.ts`   | Payload shape, once/repeated semantics, category/subcategory spelling, prerequisites and timing.                                                                                                                           |
| Where is copy maintained?     | `vue/translations/`, domain translation bindings and helpers                                                                     | Source catalogs vs SDK delivery artifacts, fallback behavior, unknown enum values.                                                                                                                                         |
| What demonstrates behavior?   | `vue/stories/`, `vue/tests/integration/`, colocated unit tests, `domain/tests/contract/`, `mocks/`, `fixtures/`                  | Existing scenario coverage, fixture assumptions, API version differences; no invented test locations.                                                                                                                      |
| What belongs elsewhere?       | `docs/architecture/`, `docs/coding-standards/`, `BOUNDARIES.md`                                                                  | Link shared Core, auth, customization, translation, and test rules rather than duplicating them.                                                                                                                           |

## Useful discovery searches

Use the agent's file/search tools where available. With a shell, run these from the repository root and replace `<domain>`:

```bash
rg --files packages/domains/<domain>
rg -n 'export|static readonly type' packages/domains/<domain>/publish packages/domains/<domain>/vue/publish packages/domains/<domain>/vue/src packages/sdk/src/index.ts
rg -n 'on[A-Z]|watch\(|watchEffect|timeZone|available|refund|download' packages/domains/<domain>/vue/src
```

These are discovery prompts, not an exhaustive behavior audit. Follow imports into shared code whenever a documented claim depends on it.

## Example: Disputes

The Disputes docs provide an example of applying this inventory to a domain with more than one component. Start with `packages/domains/disputes/README.md` and its `docs/overview/` and `docs/management/` guides to see how domain-wide context and component-specific detail fit together. Treat existing docs as navigation aids, not evidence; confirm every claim in current source before drafting or updating.

For example, trace each component from the public barrels through props, availability and action gates, callbacks, and tests. Check cross-component flows and shared behaviors in their implementations rather than copying them from the docs. This example is illustrative only; apply the inventory to the domain the user actually requested.
