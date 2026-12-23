# 4. Organize the code by business domain and publish one SDK

**Status:** Accepted. Decided in March 2026 and recorded here afterwards.

## Context

In v1, every component lived in one flat `src/` folder, built for a single team. Two changes arrived together:

- **More teams.** Different teams were going to own payouts, disputes, capital and other areas. Nothing stopped one area from importing another's internals, and ownership wasn't visible in the code.
- **A new framework.** The SDK was moving from Preact to Vue, so business logic had to be separated from UI code.

Integrators, however, use the SDK as one product: one install, one Core and one version.

## Decision

**Each business domain is a separate Nx project, and all domains ship in one npm package with one version.**

- A domain keeps framework-neutral logic in `domain/`, UI in `vue/` and its public names in `publish/`.
- Domains import shared packages, never each other. ESLint enforces this, and inline comments can't disable the rule.
- Workspace packages are private. Only the SDK package is published.

We chose one project per domain, not one per layer. Splitting the layers would have tripled the number of projects and divided code that one team owns.

## Alternatives considered

| Option                                           | Why not                                                                                                        |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| Keep the flat `src/`, add conventions            | Rules without a matching structure get bypassed                                                                |
| Split by framework first                         | Vue work could start sooner, but the code would be restructured twice, with a risk of stopping after the first |
| Turborepo                                        | No boundary enforcement or generators, and weaker analysis of affected projects                                |
| pnpm workspaces only                             | No dependency graph, caching or boundary enforcement                                                           |
| Publish one package per domain (discussed later) | Integrators would have to install and align several versions, and support would have to untangle combinations  |

## Consequences

- A team can change its domain without reading the others, and the Vue migration could proceed one domain at a time.
- **A change in one domain can version the whole SDK.** A breaking change in Reports is a major release for an integrator who only uses Payouts.
- Domains can't reuse each other's code directly. Shared code must move to a shared package, where a change can affect every team.
- The restructuring needed a long-lived branch and delayed the Vue work. Contributors also have to learn Nx.
- Lint doesn't cover every rule in `BOUNDARIES.md`. For example, reviewers must catch a shared package that imports a domain.
- Part of the case for Nx is still unused: CI doesn't select tests by affected project, and the repository has no generators.

## References

- [Boundary rules](../../BOUNDARIES.md) and [ESLint configuration](../../eslint.config.cjs)
- [Domains and subcomponents](../architecture/domains-and-subcomponents.md) and [Versioning and support](../architecture/versioning-and-support.md)
- [#1069](https://github.com/Adyen/adyen-platform-experience-web/pull/1069) (Nx setup), [#1089](https://github.com/Adyen/adyen-platform-experience-web/pull/1089) (first migration phase), [#1401](https://github.com/Adyen/adyen-platform-experience-web/pull/1401) (Preact removal)
