import type { ISessionAccount } from '@integration-components/types';

type SessionAccounts = ReadonlyArray<Readonly<Pick<ISessionAccount, 'accountKey' | 'accountType'>>>;

/** Resolve the session account key: the account holder's key, else the key of the first account. */
const resolveSessionAccountKey = (accounts?: SessionAccounts): string | undefined =>
    accounts?.find(account => account.accountType === 'BalanceAccountHolder')?.accountKey ?? accounts?.[0]?.accountKey;

export default resolveSessionAccountKey;
