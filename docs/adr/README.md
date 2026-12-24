# Architecture decision records

These records explain why the SDK is built the way it is, which alternatives we rejected and what each decision costs. To learn how something works today, read the [architecture docs](../architecture/).

| ADR                                                     | Decision                                                              | Status   |
| ------------------------------------------------------- | --------------------------------------------------------------------- | -------- |
| [1](0001-ship-ai-skills-in-the-package.md)              | Ship AI assistant skills in the library package                       | Accepted |
| [2](0002-first-release-migration-skill-only.md)         | Release the CLI and the migration skill first                         | Accepted |
| [4](0004-organize-by-domain-publish-one-sdk.md)         | Organize the code by business domain and publish one SDK              | Accepted |
| [5](0005-keep-class-names-private.md)                   | Keep class names and DOM private, customize through supported options | Accepted |
| [6](0006-load-cdn-components-as-verified-es-modules.md) | Load CDN components on demand as verified ES modules                  | Accepted |

Write an ADR when a decision is expensive to reverse and a future maintainer could reasonably ask why we didn't choose something simpler. If a decision changes, add a new ADR and mark the old one as superseded.
