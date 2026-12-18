import { capitalOffer, capitalOverview } from '../../domains/capital/demo';
import { payoutDetails, payoutsOverview } from '../../domains/payouts/demo';
import { reportsOverview } from '../../domains/reports/demo';
import { transactionDetails, transactionsOverview } from '../../domains/transactions/demo';
import { demoComponent } from './demoRuntime';

export { updateDemo } from './demoRuntime';

export const DemoCapitalOverview = demoComponent(capitalOverview);
export const DemoCapitalOffer = demoComponent(capitalOffer);
export const DemoPayoutsOverview = demoComponent(payoutsOverview);
export const DemoPayoutDetails = demoComponent(payoutDetails);
export const DemoReportsOverview = demoComponent(reportsOverview);
export const DemoTransactionsOverview = demoComponent(transactionsOverview);
export const DemoTransactionDetails = demoComponent(transactionDetails);
