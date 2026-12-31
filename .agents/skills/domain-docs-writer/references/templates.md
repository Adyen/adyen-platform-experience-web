# Templates

Start every page from these templates so all domains share the same shape. They fix the headings, their order, and a few standard sentences. Everything else is yours to write for the domain.

How to use them:

- Keep headings marked as standard, in the order shown. Copy sentences in quotes as written.
- Sections marked _(optional)_ appear only when they have something to say.
- Hints in angle brackets describe the content; replace them, never copy them.
- Add sections when the domain needs them, after the standard ones on that page. Shorten a section rather than padding it.
- When a template and a good existing page disagree, prefer the existing page and mention it in your report so the template can be updated.

The reports and disputes docs are worked examples of these templates; see the [writing principles](principles.md).

## Layout

```text
packages/domains/<domain>/
├── README.md
└── docs/
    └── <component>/       # one folder per public component, even when there is only one
        ├── integration.md
        ├── architecture.md
        └── behaviors.md
```

Name each folder after the word that distinguishes the component: `overview` for `ReportsOverview`, `management` for `DisputeManagement`, `details` for `TransactionDetails` or `PaymentLinkDetails`. Use `details`, never `detail`, for a `*Details` component. Use the same word in the guide titles.

## README.md

```markdown
# <Domain>

The <domain> domain provides <one component | N components> that let platform users <task> from a host portal.

<Single-component domain: name the component in this sentence and skip the list. Multi-component domain: one numbered item per component, a blank line between items, the bolded backticked name alone on the numbered line, and exactly two nested bullets: what it shows or does, then how it relates to the others or can be mounted.>

1. **`<Component>`**
    - <What it shows or does.>
    - <How it relates to the other components, or "Can also be mounted standalone.">

2. **`<Component>`**
    - <What it shows or does.>
    - <How it relates to the other components, or "Can also be mounted standalone.">

This domain owns <interactions>. It does not <exclusions>.

## Domain guides

Component guides live in [docs](docs), one folder per component. Each folder has the same three guides.

| Component     | Integration                                    | Architecture                                     | Behaviors                                  |
| ------------- | ---------------------------------------------- | ------------------------------------------------ | ------------------------------------------ |
| `<Component>` | [Integration](docs/<component>/integration.md) | [Architecture](docs/<component>/architecture.md) | [Behaviors](docs/<component>/behaviors.md) |

| Guide        | Contents                                                                                        |
| ------------ | ----------------------------------------------------------------------------------------------- |
| Integration  | Exports, props, Core setup, mounting, and configuration examples.                               |
| Architecture | Code structure, where to start, where to make a change, and the component flows.                |
| Behaviors    | Implementation behaviors, validation and permission rules, error mapping, and public contracts. |

## Shared setup

<Link Core initialization and Auth session; say whether components share one Core instance.>

### Roles decide what each component can do

| Role     | Endpoints it exposes       |
| -------- | -------------------------- |
| `<Role>` | `<endpoint>`, `<endpoint>` |

"The [mock role mapping](../../shared/testing/src/msw/rolesToEndpointsMapping.ts) also includes shared analytics endpoints (`sendEngageEvent`, `sendTrackEvent`). It describes the repository's test sessions, not an independent guarantee of live backend policy. The [public <Domain> guide](<public guide URL, with #create-token when that anchor exists>) documents the role required by the API credential and session."

### Component availability and action permissions

The [component availability registry](../../shared/core/src/session/utils/sessionAwareComponentAvailability/helpers/componentAvailabilityRegistry.ts) defines the endpoint required to make each component available. If that endpoint is missing from the session, the component shows an availability error instead of mounting its content.

| Component     | Availability endpoint |
| ------------- | --------------------- |
| `<Component>` | `<endpoint>`          |

<Multi-component domains with embedded rendering: "These are the public element gates." followed by one sentence on what the embedded component uses and still needs.>

Availability does not guarantee that every action or supporting endpoint is available:

<Bullets for supporting endpoints and action gates, one per action. Distinguish business eligibility from capability, and missing-endpoint effects: hidden, disabled, unavailable, or skipped request. Optionally follow with one sentence linking the behavior that separates eligibility from capability.>

## Source layout

<Short annotated tree of the domain package.>

### How the components relate _(optional: multi-component domains)_

<A Mermaid `flowchart TD` of default composition, host override, and standalone use, labelled with the ID passed between components. Then one paragraph on the default and the `onRecordSelection`-style override, naming what the ID is and is not, and one on what the host owns when mounting standalone, linking both integration guides.>

## Cross-cutting behaviors _(optional)_

<Behaviors that hold for every component, or that name the differences.>

## Internal guides

<Copy the table from an existing domain README, adjusting relative paths.>

## Public documentation

| Documentation                                                                                           | Contents                                                                 |
| ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| [<Domain> component guide](<public guide URL>)                                                          | <Topics it covers>. The current source is authoritative for version 2.x. |
| <Domain-specific references, if any>                                                                    | <Contents>                                                               |
| [Session authentication API](https://docs.adyen.com/api-explorer/sessionauthentication/latest/overview) | Backend session contract.                                                |
| [Component libraries](https://docs.adyen.com/platforms/components-overview/)                            | Integration model and platform/browser support.                          |
```

## `docs/<component>/integration.md`

```markdown
# <Domain> <component word>: integration guide

<What the component does, in one sentence.> See the [README](../../README.md) for roles and domain-wide behaviors.

## Exports

"The [domain publish barrel](../../publish/src/index.ts) selects these exports, while the [SDK entry point](../../../../sdk/src/index.ts) exposes them publicly."

| Export             | Kind  | Purpose                                              |
| ------------------ | ----- | ---------------------------------------------------- |
| `<Component>`      | Class | Creates the <what> component.                        |
| `<Component>Props` | Type  | `<Component>` constructor options.                   |
| `<Customization>`  | Type  | Custom data fields and retrieve callback for <what>. |

<For a component the overview also embeds: "The same component is opened by the [Overview](../overview/integration.md) in a modal, so you only need a separate instance to show a <record> on your own page.">

## Props

"The public `<Component>Props` combines [Vue external props](../../vue/src/<Component>/types.ts), [domain props](../../domain/src/<Component>/types.ts), and shared [UIElementProps](../../../../shared/core/src/vue/types.ts). Only `core` is required; all other props are optional." <Adjust the last sentence when other props are required, e.g. "Only `core` and `id` are required; all other props are optional.">

| Prop   | Type          | Purpose                                        |
| ------ | ------------- | ---------------------------------------------- |
| `core` | Core instance | Required. Owns the session and shared runtime. |

<List every public constructor prop, including inherited appearance and support callbacks. Include required IDs, customization shapes, callback payloads, and relevant limits. Keep internal-only props in architecture, not here.>

## 1. Initialize Core

"Initialize a shared `core` instance as described in [Core initialization](../../../../../docs/architecture/core.md#initialize-core). See [Auth session](../../../../../docs/architecture/auth-session.md) for session creation and refresh behavior."

"> **Note:** Your session endpoint must authenticate and authorize the current user before creating an Adyen session. Never put an Adyen API key in frontend code."

"The session and API credential need the **<Role>** role. See the [public documentation](<public guide URL>) for more information about creating session tokens." <Name additional roles in bold in the same sentence when actions need them.>

<Optional note when a role does not make every record actionable: "> **Note:** A role alone does not make every <record> <actionable>.">

## 2. Mount the component

<Either an HTML mount target block followed by "Then construct and mount the <component> component with the Core instance.", or for a component that needs an ID, "Create a mount target such as `<div id="…"></div>` and mount the component with the <ID>:".>

<Minimal TypeScript construction with required props and the styles import.>

"> **Note:** Be sure to also import the library styles."

"Call `<instance>.unmount()` when the host view is removed. In framework applications, mount only after the target exists and keep it stable for the instance's lifetime." <Or the same points as bullets, as in Dispute management.>

<For a list component with record selection: show the `onRecordSelection` example here, followed by "**Providing this callback intercepts automatic modal opening.**" and what the host can do.>

## 3. <Configure something> _(optional; add further numbered steps as needed)_

"Replace the minimal construction with an options object:"

<Typed example of meaningful public configuration, built only from SDK exports.>
```

## `docs/<component>/architecture.md`

```markdown
# <Domain> <component word>: architecture

The flows below rely on the rules in [behaviors](behaviors.md); props and setup are in [integration](integration.md).

## Code navigation

"The tree is relative to `vue/src/<Component>/`."

<Small annotated tree of the component's source folder, rooted at `<Component>/`.>

<One or two sentences on where domain-level types, constants, and shared helpers live.>

## Where to start

<Looking for | Start here. Always include rows for public exports (link to the publish barrel, e.g. `publish/src/index.ts`) and constructor types, mounting, user-facing text, mock requests and scenario data, and stories and tests, plus component-specific rows.>

## Where to make a change

"Use the shared [Stories and tests](../../../../../docs/coding-standards/testing.md) guide for scenario design and test conventions; the table below lists <Domain>-specific locations and coverage."

<Change | Start here | Cover. Always include Translations ("Follow the shared [translation workflow](../../../../../docs/coding-standards/translations.md#where-does-the-copy-live)") and Public API ("Update prop types and barrels together; follow the [public API standards](../../../../../docs/coding-standards/components-and-composables.md#public-api) and [publish boundary rules](../../../../../BOUNDARIES.md)") rows, copied from an existing domain.>

## Internal wiring _(optional)_

<Internal-only props, embedding options, and parent callbacks. Keep these out of the integration guide. Document public-type/runtime mismatches here and link a brief integrator-facing caveat when needed.>

## <Flow named as an action, such as "Fetch reports">

<A Mermaid diagram (`flowchart TD`, or `stateDiagram-v2` for multi-step flows) followed by short bullets: requests, state, errors. Do not use plain-text trees for flows. Add one section per flow worth explaining.>
```

## `docs/<component>/behaviors.md`

```markdown
# <Domain> <component word>: implementation behaviors

Behaviors to keep in mind when changing this component, with the surrounding code and flows in [architecture](architecture.md); they reflect current choices and can change with future requirements. Items marked **public contract** would affect the external public API in a non-backwards-compatible way and must stay intact.

## <Rule named as an outcome, such as "Dates use balance-account time zones">

<Conditions, exceptions, and why it matters. Add one section per rule.>

## Shared behaviors _(optional)_

<Shared settings, such as titles and analytics, as they apply to this component.>
```

## Wording

- Use the same terms everywhere: **Core**, **session**, **role**, **endpoint**, **availability** (whether a component renders), **host** (the integrating application), and bold **public contract**.
- Put component, export, endpoint, and role names in backticks.
