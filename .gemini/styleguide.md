<!-- Generated from CODING_STANDARDS.md by pnpm run standards:sync. Do not edit directly. -->

# SDK pull request reviews

Use the `Applies to` paths below to select relevant rules. Paths are relative to the repository root.

- Report concrete problems introduced by the diff. Check the surrounding implementation before suggesting a change.
- Start each finding with **SDK impact:** and explain who is affected and when. Suggest the smallest change that addresses the cause.
- When a standard applies, cite its exact rule ID and the first `Evidence` link from that rule. Do not invent a citation.
- Report a repeated problem once, listing the other affected locations. Skip formatting issues already caught by automated checks.

## reuse-shared-code: Reuse behaviour that should change together

Applies to: `packages/**/*.{ts,vue}`

Check shared packages before adding a helper. If domains need the same behaviour, share the implementation without importing one domain from another. Keep domain-specific defaults local.

Why: Duplicating an eligibility check can make different screens offer conflicting actions.

Evidence: https://github.com/Adyen/adyen-platform-experience-web/pull/1663#discussion_r4693820183

## keep-types-tight: Preserve the business constraints in types

Applies to: `packages/**/*.{ts,vue}`

Use generated API types and narrow unions for closed sets. Check what happens when an optional value is absent before accepting a fallback or a non-null assertion.

Why: A fabricated default can turn missing data into a valid-looking request.

Evidence: https://github.com/Adyen/adyen-platform-experience-web/pull/1710#discussion_r4945975707

## explicit-business-intent: Check the combinations that change eligibility

Applies to: `packages/domains/**/*.{ts,vue}`

Check region, contract and role conditions independently. Verify that an action requires both business eligibility and the relevant session endpoint.

Why: A valid contract in one region may require a different notice or action in another.

Evidence: https://github.com/Adyen/adyen-platform-experience-web/pull/1637#discussion_r4625908559

## consistent-naming: Keep equivalent public callbacks consistent

Applies to: `packages/**/*.{ts,vue}`

Compare names, payloads and timing with equivalent public callbacks. Keep wiring between Vue components internal unless the host needs to act on it.

Why: Forwarding an internal callback creates a public compatibility obligation.

Evidence: https://github.com/Adyen/adyen-platform-experience-web/pull/1704#discussion_r4927519298

## document-public-surface: Verify the published contract

Applies to: `packages/sdk/**`, `packages/domains/**/*.ts`, `packages/domains/**/*.md`, `docs/**`

Verify public props, exports and examples against the SDK entry point. Publish barrels are the correct references for export boundaries; link to implementation files for behaviour. Check changesets and migration guidance for breaking changes.

Why: An internal type or runtime-only property is not necessarily available to integrators.

Evidence: https://github.com/Adyen/adyen-platform-experience-web/pull/1508#discussion_r4271300203

## protect-in-flight-actions: Prevent duplicate and conflicting submissions

Applies to: `packages/**/*.{ts,vue}`

Check double submission, navigation and account switches while a request is pending. Apply the result to the account that started the operation and restore controls when it finishes.

Why: A late response can refresh the wrong account or leave a completed action available to submit again.

Evidence: https://github.com/Adyen/adyen-platform-experience-web/pull/1629#discussion_r4613447196

## no-silent-failures: Distinguish failures from empty results

Applies to: `packages/**/*.{ts,vue}`

Keep failed requests distinguishable from successful empty results. Provide a recovery path, roll back optimistic updates on failure and handle intentional cancellation separately.

Why: An empty list can wrongly tell a user there is nothing to act on.

Evidence: https://github.com/Adyen/adyen-platform-experience-web/pull/1235#discussion_r3394524051

## isolate-host-callbacks: Separate request outcomes from integrator errors

Applies to: `packages/**/*.{ts,vue}`

Check what happens if a host callback throws after a successful request. Preserve the successful outcome, complete cleanup and keep callback errors observable.

Why: Reporting a successful save as a failure can prompt a duplicate submission.

Evidence: https://github.com/Adyen/adyen-platform-experience-web/pull/1704#discussion_r4927820321

## analytics-fire-once: Track the event when it happens

Applies to: `packages/**/*.{ts,vue}`

Check that a render, remount or retry does not duplicate an event, and that embedded and standalone flows track equivalent actions consistently.

Why: Counting renders instead of user actions distorts the reported outcome.

Evidence: https://github.com/Adyen/adyen-platform-experience-web/pull/1670#discussion_r4708952785

## use-bento-behaviour: Prefer supported Bento behaviour

Applies to: `packages/**/*.vue`, `packages/**/*.scss`

Check existing Bento props, slots and tokens before accepting custom controls or overrides. Preserve keyboard behaviour and accessible labels in compact layouts.

Why: A local replacement can lose behaviour provided by the design system.

Evidence: https://github.com/Adyen/adyen-platform-experience-web/pull/1538#discussion_r4357796232

## stable-loading-states: Preserve layout while data loads

Applies to: `packages/**/*.vue`, `packages/**/*.scss`

Compare loading, empty and populated states at narrow and wide container sizes. Reserve space for persistent controls without rendering empty placeholders for optional content.

Why: A shifting header can move an action while the user is trying to select it.

Evidence: https://github.com/Adyen/adyen-platform-experience-web/pull/1529#discussion_r4323619380

## consistent-copy: Keep messages translatable

Applies to: `packages/**/translations/**/*.json`, `packages/**/*.{ts,vue}`

Use consistent terms and complete translated messages with placeholders. Format lists and values for the active locale rather than joining translated fragments.

Why: Word order and punctuation vary by language.

Evidence: https://github.com/Adyen/adyen-platform-experience-web/pull/1673#discussion_r4695701493

## tests-follow-stories: Match integration tests to Storybook scenarios

Applies to: `**/*.spec.ts`, `**/*.stories.ts`

Match the Playwright suite title to the mocked story name. Check that the story ID selects that scenario and wait for visible results rather than fixed delays.

Why: A misleading suite name makes it harder to reproduce a failure in Storybook.

Evidence: https://github.com/Adyen/adyen-platform-experience-web/pull/1574#discussion_r4457422467

## exercise-the-branch: Make the test fail without the behaviour

Applies to: `**/*.spec.ts`, `**/*.test.ts`, `**/*.stories.ts`, `packages/**/mocks/**`, `packages/**/fixtures/**`

Check whether the assertion would pass with the relevant condition removed. For a hidden field, supply a value that would otherwise be visible. For a failure scenario, verify the operation is actually attempted.

Why: An absent value or an action that never runs can make a regression test pass for the wrong reason.

Evidence: https://github.com/Adyen/adyen-platform-experience-web/pull/1616#discussion_r4540290632
