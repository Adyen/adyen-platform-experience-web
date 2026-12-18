import { transactionDetails, transactionsOverview } from '../../domains/transactions/demo';
import { demoComponent } from './demoRuntime';

export { updateDemo } from './demoRuntime';

export const DemoTransactionsOverview = demoComponent(transactionsOverview);
export const DemoTransactionDetails = demoComponent(transactionDetails);
