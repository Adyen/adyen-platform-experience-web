---
'@adyen/adyen-platform-experience-web': patch
---

- Fixed the Capital Business Financing form sending `balanceSheetTotal` instead of `netAssets`, which caused KYC verification to fail with "Net assets was missing". Updated `@adyen/kyc-components` to `4.32.1-compact.0`.
