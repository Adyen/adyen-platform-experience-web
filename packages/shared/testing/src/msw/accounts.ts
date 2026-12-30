import { http, HttpResponse } from 'msw';
import type { EndpointData } from '@integration-components/types/api/endpoints';
import { ACCOUNTS } from '../fixtures/accounts';
import { BALANCE_ACCOUNTS_SINGLE } from '../fixtures/balanceAccounts';
import { ACCOUNTS_ENDPOINT } from './endpoints';
import { withDelay } from './delay';

export const accountsMock = ({ singleBalanceAccount = false }: { singleBalanceAccount?: boolean } = {}) => [
    http.get(
        ACCOUNTS_ENDPOINT,
        withDelay(() =>
            HttpResponse.json({
                data: singleBalanceAccount
                    ? BALANCE_ACCOUNTS_SINGLE.map(({ id }) => ({ accountKey: `BalanceAccount.${id}`, accountType: 'BalanceAccount' as const }))
                    : ACCOUNTS,
            } satisfies EndpointData<'getAccounts'>)
        )
    ),
];
