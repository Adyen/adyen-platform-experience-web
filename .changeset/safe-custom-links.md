---
'@adyen/adyen-platform-experience-web': patch
---

- Fixed custom data links accepting unsafe URLs. Links now support only `http:`, `https:`, `mailto:`, `tel:` and relative URLs; any other link is shown as plain text.
