import { capitalOffer, capitalOverview } from '../../domains/capital/demo';
import { cashOutOverview, cashOutRequest } from '../../domains/cashOut/demo';
import { disputeManagement, disputesOverview } from '../../domains/disputes/demo';
import { paymentLinkCreation, paymentLinkDetails, paymentLinkSettings, paymentLinksOverview } from '../../domains/payByLink/demo';
import { payoutDetails, payoutsOverview } from '../../domains/payouts/demo';
import { reportsOverview } from '../../domains/reports/demo';
import { transactionDetails, transactionsOverview } from '../../domains/transactions/demo';
import { demoComponent } from './demoRuntime';

export { updateDemo } from './demoRuntime';

export const DemoCapitalOverview = demoComponent(capitalOverview);
export const DemoCapitalOffer = demoComponent(capitalOffer);
export const DemoCashOutOverview = demoComponent(cashOutOverview);
export const DemoCashOutRequest = demoComponent(cashOutRequest);
export const DemoDisputesOverview = demoComponent(disputesOverview);
export const DemoDisputeManagement = demoComponent(disputeManagement);
export const DemoPaymentLinkCreation = demoComponent(paymentLinkCreation);
export const DemoPaymentLinkDetails = demoComponent(paymentLinkDetails);
export const DemoPaymentLinkSettings = demoComponent(paymentLinkSettings);
export const DemoPaymentLinksOverview = demoComponent(paymentLinksOverview);
export const DemoPayoutsOverview = demoComponent(payoutsOverview);
export const DemoPayoutDetails = demoComponent(payoutDetails);
export const DemoReportsOverview = demoComponent(reportsOverview);
export const DemoTransactionsOverview = demoComponent(transactionsOverview);
export const DemoTransactionDetails = demoComponent(transactionDetails);
