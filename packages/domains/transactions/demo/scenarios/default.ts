import type { DemoScenario } from '@integration-components/testing/demo';
import { TransactionDetails, TransactionsOverview } from '../../publish/src';

// Pin a synthetic payment without loading the full fixture catalogue into the entry.
export const sampleTransaction = { id: 'B78I76Y77072H127' };

const loadHandlers = async () => (await import('../../mocks/mock-server/transactions')).transactionsMocks;

export const overview = {
    create: core => new TransactionsOverview({ core }),
    loadHandlers,
} satisfies DemoScenario;

export const details = {
    create: core => new TransactionDetails({ core, ...sampleTransaction }),
    loadHandlers,
} satisfies DemoScenario;
