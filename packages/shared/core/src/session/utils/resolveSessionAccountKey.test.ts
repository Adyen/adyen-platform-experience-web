import { describe, expect, it } from 'vitest';
import resolveSessionAccountKey from './resolveSessionAccountKey';

describe('resolveSessionAccountKey', () => {
    it('returns undefined without accounts', () => {
        expect(resolveSessionAccountKey()).toBeUndefined();
        expect(resolveSessionAccountKey([])).toBeUndefined();
    });

    it('prefers the account holder over earlier accounts', () => {
        expect(
            resolveSessionAccountKey([
                { accountKey: 'balance-account-key', accountType: 'BalanceAccount' },
                { accountKey: 'holder-key', accountType: 'BalanceAccountHolder' },
            ])
        ).toBe('holder-key');
    });

    it('falls back to the first account without an account holder', () => {
        expect(
            resolveSessionAccountKey([
                { accountKey: 'first-key', accountType: 'BalanceAccount' },
                { accountKey: 'second-key', accountType: 'BalanceAccount' },
            ])
        ).toBe('first-key');
    });
});
