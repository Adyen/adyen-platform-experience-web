import { payoutDetails, payoutsOverview } from '../../domains/payouts/demo';
import { transactionDetails, transactionsOverview } from '../../domains/transactions/demo';
import { demoComponent } from './demoRuntime';

export { updateDemo } from './demoRuntime';

export const DemoPayoutsOverview = demoComponent(payoutsOverview);
export const DemoPayoutDetails = demoComponent(payoutDetails);
export const DemoTransactionsOverview = demoComponent(transactionsOverview);
export const DemoTransactionDetails = demoComponent(transactionDetails);
