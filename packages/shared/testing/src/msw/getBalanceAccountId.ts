import type { PathParams } from 'msw';
import type { IBalanceAccountBase } from '@integration-components/types';
import { BALANCE_ACCOUNTS } from '../fixtures/balanceAccounts';

/** Resolve balance-scoped path keys, leaving session-scoped keys unfiltered. */
export function getBalanceAccountId(params: PathParams, balanceAccounts: readonly IBalanceAccountBase[] = BALANCE_ACCOUNTS): string | undefined {
    const accountKey = params.accountKey;
    if (typeof accountKey !== 'string') return undefined;

    const account = balanceAccounts.find(balanceAccount => accountKey === balanceAccount.accountKey);
    if (account) return account.id;

    const prefix = 'BalanceAccount.';
    return accountKey.startsWith(prefix) ? accountKey.slice(prefix.length) : undefined;
}
