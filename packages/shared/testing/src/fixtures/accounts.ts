import type { ISessionAccount } from '@integration-components/types';

// Like a session for an account holder, whose balance accounts can be picked from.
export const SESSION_ACCOUNT_HOLDER: ISessionAccount = {
    accountKey: 'BalanceAccountHolder.AH1111TEST1111TEST1111TEST',
    accountType: 'BalanceAccountHolder',
};

export const ACCOUNTS: ISessionAccount[] = [SESSION_ACCOUNT_HOLDER];
