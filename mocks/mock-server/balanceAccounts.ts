import { BALANCE_ACCOUNTS, BALANCES } from '../mock-data/balanceAccounts';
import { endpoints } from '../../endpoints/endpoints';
import { http, HttpResponse } from 'msw';
import { getBalanceAccountId, MSW_BASE_URL, withDelay } from '@integration-components/testing/msw';

const mockEndpoints = endpoints();
const networkError = false;

export const balanceAccountMock = [
    http.get(
        mockEndpoints.balanceAccounts,
        withDelay(() => {
            if (networkError) {
                return HttpResponse.error();
            }
            return HttpResponse.json({
                data: BALANCE_ACCOUNTS,
            });
        })
    ),
    http.get(
        `${MSW_BASE_URL}/:accountKey/balances`,
        withDelay(({ params }) => {
            const balanceAccountId = getBalanceAccountId(params);
            return HttpResponse.json({ data: balanceAccountId ? (BALANCES[balanceAccountId] ?? []) : [] });
        })
    ),
    http.get(
        mockEndpoints.balances,
        withDelay(({ params }) => {
            const balanceAccountId = params.id as string;
            return HttpResponse.json({
                data: BALANCES[balanceAccountId],
            });
        })
    ),
];
