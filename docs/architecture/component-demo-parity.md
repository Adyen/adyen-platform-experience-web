# Component demo parity

The comparison is against the `adyen-demos` source at `50c3d28f`, not a live recording. The reference page is `app/pages/se/[slug]/platform-tx.vue`; the evidence for its behavior is `app/components/platforms/Platforms*.vue`, `app/composables/usePlatforms.ts`, `app/data/platforms/mocks/` and `tests/data/platforms-mocks.spec.ts`. The SDK's public constructors and generated API types take precedence over older reference endpoints.

The page mounts six overviews. It uses backend sessions for Transactions, Payouts and Reports and local state for Capital, Payment Links and Disputes. Standalone detail, management, creation, settings and offer views use the corresponding embedded journey or SDK story. Cash Out is SDK-only.

The [CDN smoke test](../../packages/sdk/tests/cdn/demo.spec.ts) checks each export against the built distribution. The links below point to domain tests for data and state transitions. See [running the checks](component-demos.md#verification).

| Exports | Demo behavior and limits |
| --- | --- |
| `DemoTransactionsOverview`, `DemoTransactionDetails` | [Matching sample payment](../../packages/domains/transactions/demo/index.test.ts). The standalone detail view uses a fixed ID, not the selection in another wrapper. |
| `DemoPayoutsOverview`, `DemoPayoutDetails` | [Dated sample payouts and matching breakdowns](../../packages/domains/payouts/demo/index.test.ts) replace live payouts. |
| `DemoReportsOverview` | [Generated CSV](../../packages/domains/reports/demo/index.test.ts) uses the selected account and date with a sample total, not a real ledger. |
| `DemoCapitalOverview`, `DemoCapitalOffer` | [Application, onboarding and repayment](../../packages/domains/capital/demo/index.test.ts) use real KYC forms with synthetic data. No legal signature, verification or funds transfer. The standalone offer omits host navigation. |
| `DemoPaymentLinksOverview`, `DemoPaymentLinkCreation`, `DemoPaymentLinkDetails`, `DemoPaymentLinkSettings` | [Creation, expiry and per-store settings](../../packages/domains/payByLink/demo/index.test.ts) use three sample stores and non-payable URLs. The standalone details start with a seeded link. Logos stay in memory. |
| `DemoDisputesOverview`, `DemoDisputeManagement` | [Acceptance and defense](../../packages/domains/disputes/demo/index.test.ts) retain evidence metadata, not file contents. No scheme processing. |
| `DemoCashOutOverview`, `DemoCashOutRequest` | [Quotes and balance updates](../../packages/domains/cashOut/demo/index.test.ts) follow the SDK story. No bank transfer or settlement. |

## Host controls and limits

- The default Capital journey starts with no grants, offers up to EUR 50,000 and requires terms. Above EUR 25,000 it also requires information. Listen for `adyen-demo-capital-progress` on the mount target. Only an active event supplies `detail.repay`: call it with `'half'`, then `'remaining'` to simulate repayment of the submitted loan, including its selected term's fees. Each successful call refreshes the overview and returns `true`; duplicate, out-of-order and stale calls return `false`. The `active`, `halfRepaid` and `repaid` presets remain separate EUR 20,000 examples.
- The reference host supplies sidebar navigation, add-on flags, currency selection, account/session setup, informational modals and reset buttons. They are not SDK exports. Reset a journey by unmounting its last view. A tab change, refresh or remount within a still-open session reads updated records. Conflicting simultaneous scenarios for the same endpoint are not supported.
- Chromium blocks external images such as card logos. The suite exercises local build artifacts, not a live API or deployment.
