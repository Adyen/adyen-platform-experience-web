# Writing principles

Domain docs exist for three readers: a **host integrator** who mounts components, a **maintainer** who changes them, and a **reviewer** who needs to know what must not break. Decide what each reader needs from this domain, then place it in the shared structure from the [templates](templates.md).

## What good domain docs do

- **Start from the reader's task.** Answer "how do I use it", "where do I change it", and "what could I break" before describing internals.
- **Say only what the code supports.** Every specific claim (export, default, limit, endpoint, callback, time zone, reset) has been traced in current source. Leave out what you could not verify, or state it as open.
- **Put each fact in one place.** Link to it from elsewhere instead of repeating it. Link shared topics (Core setup, auth sessions, customization, translations, testing) to the repository guides instead of restating them.
- **Stay proportionate.** A simple component gets short sections; a complex one gets more rules and flows. Length follows complexity, but every guide keeps its standard headings.
- **Explain why when it is not obvious.** A rule is easier to keep when the reader knows what it protects.
- **Age well.** Link files and name symbols. For public exports, link to the publish barrel (e.g. `publish/src/index.ts`), not implementation files. Avoid line anchors, exhaustive file lists, and narrating every branch.

## Content to consider

Within the fixed sections, cover what fits the domain and skip topics that do not apply.

**Domain entry point (README).** Purpose and boundaries (what the domain owns and does not own), the components and how they relate, how to reach the detailed docs, what a session needs, a light source map, and links to shared and public docs. Use a Roles table followed by "Component availability and action permissions": a Component | Availability endpoint table linked to the registry, then action-gate bullets. Keep supporting endpoints and business eligibility distinct from component availability. Nest component-description bullets under their numbered items.

**Integration content.** What a host can import from the SDK, a standard Props table after Exports, the minimum to mount and unmount, meaningful public configuration, callbacks and host-controlled navigation. Include inherited public props, required vs optional fields, and verified callback shapes. Keep internal wiring props out, even when a constructor type exposes them. Put implementation/type mismatches in architecture and link a short caveat when hosts need it.

**Architecture content.** Where code lives and why, where to start for common questions, where to make common changes (including copy and tests), and the few flows worth a diagram. Internal-only props and parent/child wiring belong here.

**Behavior content.** Non-obvious rules a maintainer could break: eligibility vs capability, precedence, resets, failure paths, dates and time zones, limits with units, callback timing, and which behaviors are **public contract**.

## Structure

The [templates](templates.md) give every domain the same layout, headings, and standard sentences, so readers can move between domains easily. These principles decide what goes inside those sections: depth, examples, which flows and rules to include, and how to phrase them.

## Examples

These are worked examples of the templates. Match their structure and wording patterns, use them to calibrate depth and tone, and do not reuse their facts for another domain.

| Example                                                                                            | Worth noticing                                                                                                                         |
| -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| [Reports README](../../../../packages/domains/reports/README.md)                                   | Single-component domain; separates the role's endpoint set from what each endpoint decides.                                            |
| [Disputes README](../../../../packages/domains/disputes/README.md)                                 | Multi-component domain; shows how components relate, which ID passes between them, and per-component differences in a shared behavior. |
| [Reports integration](../../../../packages/domains/reports/docs/overview/integration.md)           | Minimal mount first, then one typed configuration example built only from SDK exports.                                                 |
| [Reports architecture](../../../../packages/domains/reports/docs/overview/architecture.md)         | "Where to start" and "Where to make a change" tables, then small focused flow diagrams.                                                |
| [Dispute management behaviors](../../../../packages/domains/disputes/docs/management/behaviors.md) | Rules phrased as outcomes, with conditions, resets, and justified public-contract labels.                                              |

If these files have moved or changed, use their current equivalents.
