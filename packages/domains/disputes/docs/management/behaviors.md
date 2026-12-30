---
verified_against:
    v2: '859d89adf76432db28c49b888f6c910e8e3b15f4'
---

# Dispute management: implementation behaviors

Behaviors to keep in mind when changing this component, with the surrounding code and flows in [architecture](architecture.md); they reflect current choices and can change with future requirements. Items marked **public contract** would affect the external public API in a non-backwards-compatible way and must stay intact.

## Actions require both business eligibility and session capability

- Defend requires `DEFENDABLE` and a callable `getApplicableDefenseDocuments` endpoint; submission separately checks `defendDispute`.
- Accept requires `ACCEPTABLE` or `DEFENDABLE` and a callable `acceptDispute` endpoint.
- Contact support requires a host `onContactSupport` callback and the applicable defensibility/type (`ACCEPTABLE`, `DEFENDABLE_EXTERNALLY`, or NOF).
- Alerts distinguish auto-defense, non-actionable cases, external support, and expired/lost undefended cases.

## Flow state and files stay tied to the current dispute and reason

- Changing `id` clears state and returns to `Details`.
- Changing the defense reason rebuilds the payload and invalidates previously applicable documents.
- Going back from upload clears files but keeps the reason.
- Upload success and failure both clear files; evidence is not retained across these transitions.

## Defense content has an offline fallback

- Core requests `disputes/defenseReasonConfig` and `disputes/defenseDocumentConfig` from the CDN; [local JSON](../../domain/src/config/) is used initially and whenever the remote configuration is unavailable.

## File limits are per file and MIME type

| Format          | Maximum size             |
| --------------- | ------------------------ |
| PDF             | 2 MB (2,097,152 bytes)   |
| JPEG, JPG, TIFF | 10 MB (10,485,760 bytes) |

## Success callbacks fire once per successful flow

- Accept/defend callbacks fire once per successful flow instance, not for errors or final dispute resolution; the once-only success semantics is **public contract**.
- The callbacks are separate from the overview's list refresh, which happens when its modal closes; see [overview behaviors](../overview/behaviors.md#the-list-refreshes-after-a-successful-action).

## Detail customization respects reserved fields

- Custom button values become action-bar buttons, not detail rows.
- Reserved detail fields cannot be replaced by custom values (**public contract**).
- Copy buttons for dispute, payment, and merchant references keep distinct accessible names.

## Dates use the dispute's balance-account time zone

Detail rows and alerts format dates in the time zone of the dispute's own balance account (`payment.balanceAccount.timeZone`), not the account selected in the Overview. This applies both inside the Overview modal and when the component is mounted standalone.

## Shared behaviors

- Shared appearance settings can hide the title; the detail title is also hidden inside the overview modal.
- Landed-page events use category `Dispute component` and subcategory `Dispute details`; the names are **public contract** for analytics consumers. Detail analytics waits for dispute data.
