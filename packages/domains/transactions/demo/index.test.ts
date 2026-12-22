import { expect, it, vi } from 'vitest';
import { getResponse } from 'msw';
import { API_ENVIRONMENTS, API_VERSION, Core } from '@integration-components/core';
import { BALANCE_ACCOUNTS } from '@integration-components/testing/fixtures';
import { TRANSACTIONS } from '../mocks/mock-data/transactions';
import { TransactionDetails, TransactionsOverview } from '../publish/src';
import { sampleTransaction } from './scenarios/default';
import { transactionDetails, transactionsOverview } from './index';

// Keep Vue and Bento CSS in the browser check; exercise real scenario props and handlers here.
vi.mock('../publish/src', () => ({ TransactionsOverview: vi.fn(), TransactionDetails: vi.fn() }));

it('serves the sample payment on the first overview page and resolves its matching detail record', async () => {
    const core = new Core({ onSessionCreate: vi.fn() });
    transactionsOverview.default.create(core);
    transactionDetails.default.create(core);
    expect(TransactionsOverview).toHaveBeenCalledWith({ core });
    expect(TransactionDetails).toHaveBeenCalledWith({ core, ...sampleTransaction });

    const api = `${API_ENVIRONMENTS.test}${API_VERSION}/transactions`;
    const sample = TRANSACTIONS.find(transaction => transaction.id === sampleTransaction.id);
    expect.assert(sample?.paymentPspReference);
    const payment = { ...sampleTransaction, paymentPspReference: sample.paymentPspReference, amountBeforeDeductions: sample.amountBeforeDeductions };

    const overview = await getResponse(
        await transactionsOverview.default.loadHandlers(),
        new Request(`${api}?balanceAccountId=${BALANCE_ACCOUNTS[0].id}`)
    );
    expect(await overview?.json()).toMatchObject({ data: expect.arrayContaining([expect.objectContaining(payment)]) });

    const details = await getResponse(await transactionDetails.default.loadHandlers(), new Request(`${api}/${sampleTransaction.id}`));
    expect(await details?.json()).toMatchObject(payment);
});
