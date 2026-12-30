import { getRequestURL } from '@integration-components/testing/playwright/contract-utils';
import { sessionAwareTest } from '@integration-components/testing/playwright/session-request-function';
import { ExtractResponseType } from '@integration-components/types/api/endpoints';
import { operations } from '@integration-components/types/api/resources/TransactionsResourceV2';
import type { components as AccountsComponents } from '@integration-components/types/api/resources/AccountsResourceV1';
import { APIRequestContext, expect } from '@playwright/test';
import { ENVS } from './env_constants';
import process from 'node:process';
import dotenv from 'dotenv';

dotenv.config({ path: './envs/.env' });

const environment = process.env.NODE_ENV as 'live' | 'test';
const ENV = ENVS[environment] || ENVS.test;

const confirmTransactionDetails = async (
    transactionId: string,
    transactionResponse: ExtractResponseType<operations['getTransaction']>,
    requestContext: APIRequestContext,
    headers?: { [p: string]: string }
) => {
    const accountsResponse = await requestContext.get('v1/accounts', { headers });
    expect(accountsResponse.status()).toBe(200);

    const accounts: AccountsComponents['schemas']['AccountsResponse'] = await accountsResponse.json();
    const accountKey = accounts.data.find(account => account.accountType === 'BalanceAccountHolder')?.accountKey ?? accounts.data[0]?.accountKey;
    if (!accountKey) throw new Error('No account key returned by the accounts endpoint');

    const getTransaction = await requestContext.get(
        getRequestURL({
            version: 2,
            method: 'get',
            endpoint: '/{accountKey}/transactions/{transactionId}',
            params: {
                path: { accountKey, transactionId },
            },
        }),
        { headers }
    );

    const responseData = await getTransaction.json();

    expect(getTransaction.status()).toBe(200);
    expect(responseData).toStrictEqual(transactionResponse);
};

sessionAwareTest(
    '/{accountKey}/transactions/{transactionId} endpoint for refunded payment should return consistent data',
    async ({ requestContext, headers }) => {
        await confirmTransactionDetails(ENV.transactionId, ENV.transaction_details_response, requestContext, headers);
    }
);

sessionAwareTest(
    '/{accountKey}/transactions/{transactionId} endpoint for refund should return consistent data',
    async ({ requestContext, headers }) => {
        await confirmTransactionDetails(ENV.refundTransactionId, ENV.refund_details_response, requestContext, headers);
    }
);
