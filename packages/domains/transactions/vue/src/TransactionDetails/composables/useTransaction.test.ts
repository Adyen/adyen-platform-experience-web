// @vitest-environment jsdom
import { createApp, reactive, ref, watch } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import { useConfigContext } from '@integration-components/core/vue';
import { createDeferred } from '@integration-components/utils';
import { useTransaction } from './useTransaction';

vi.mock('@integration-components/core/vue', () => ({ useConfigContext: vi.fn() }));
vi.mock('@integration-components/composables-vue', async () => ({
    ...(await import('@integration-components/composables-vue/useBalanceAccounts')),
    ...(await import('@integration-components/composables-vue/useSessionAccountKey')),
}));

describe('useTransaction account keys', () => {
    it('uses the session key for details and balance accounts, then reloads after setup refresh', async () => {
        const oldRequest = createDeferred<{ id: string; category: string }>();
        const firstEndpoint = vi.fn().mockReturnValue(oldRequest.promise);
        const secondEndpoint = vi.fn().mockResolvedValue({ id: 'transaction-id', category: 'Payment' });
        const getBalanceAccounts = vi.fn().mockResolvedValue({ data: [] });
        const config = reactive({
            accounts: [
                { accountType: 'BalanceAccount', accountKey: 'unselected-balance-key' },
                { accountType: 'BalanceAccountHolder', accountKey: 'first-holder-key' },
            ],
            endpoints: { getTransaction: firstEndpoint, getBalanceAccounts },
        });
        vi.mocked(useConfigContext).mockReturnValue(config as unknown as ReturnType<typeof useConfigContext>);
        let result!: ReturnType<typeof useTransaction>;
        const app = createApp({
            setup() {
                result = useTransaction(() => 'transaction-id');
                return () => null;
            },
        });
        app.mount(document.createElement('div'));
        try {
            await vi.waitFor(() => expect(firstEndpoint).toHaveBeenCalledOnce());
            expect(firstEndpoint.mock.lastCall?.[1]).toEqual({ path: { accountKey: 'first-holder-key', transactionId: 'transaction-id' } });
            await vi.waitFor(() => expect(getBalanceAccounts).toHaveBeenCalledOnce());
            expect(getBalanceAccounts.mock.lastCall?.[1]).toEqual({ path: { accountKey: 'first-holder-key' } });
            const signal = firstEndpoint.mock.lastCall?.[0]?.signal;

            config.accounts = [{ accountType: 'BalanceAccountHolder', accountKey: 'next-holder-key' }];
            config.endpoints.getTransaction = secondEndpoint;
            await vi.waitFor(() => expect(secondEndpoint).toHaveBeenCalledOnce());
            expect(signal.aborted).toBe(true);
            expect(secondEndpoint.mock.lastCall?.[1]).toEqual({ path: { accountKey: 'next-holder-key', transactionId: 'transaction-id' } });
            await vi.waitFor(() => expect(result.transaction.value?.category).toBe('Payment'));

            oldRequest.resolve({ id: 'transaction-id', category: 'Other' });
            await oldRequest.promise;
            expect(result.transaction.value?.category).toBe('Payment');
        } finally {
            app.unmount();
        }
    });

    it('waits for the stored accounts without fetching them itself and supports a balance-account session', async () => {
        const getTransaction = vi.fn().mockResolvedValue({ id: 'transaction-id', category: 'Payment' });
        const getAccounts = vi.fn();
        const config = reactive({
            accounts: undefined as ReturnType<typeof useConfigContext>['accounts'],
            endpoints: { getTransaction, getAccounts },
        });
        vi.mocked(useConfigContext).mockReturnValue(config as unknown as ReturnType<typeof useConfigContext>);
        const id = ref('transaction-id');
        const app = createApp({
            setup() {
                useTransaction(() => id.value);
                return () => null;
            },
        });
        app.mount(document.createElement('div'));
        try {
            expect(getTransaction).not.toHaveBeenCalled();
            config.accounts = [{ accountType: 'BalanceAccount', accountKey: 'session-balance-key' }];
            await vi.waitFor(() => expect(getTransaction).toHaveBeenCalledOnce());
            expect(getTransaction.mock.lastCall?.[1]).toEqual({ path: { accountKey: 'session-balance-key', transactionId: 'transaction-id' } });
            expect(getAccounts).not.toHaveBeenCalled();
        } finally {
            app.unmount();
        }
    });

    it('keeps the loaded transaction when a token refresh replaces the endpoint but keeps the accounts', async () => {
        const firstEndpoint = vi.fn().mockResolvedValue({ id: 'transaction-id', category: 'Payment' });
        const refreshedRequest = createDeferred<{ id: string; category: string }>();
        const refreshedEndpoint = vi.fn().mockReturnValue(refreshedRequest.promise);
        const config = reactive({
            accounts: [{ accountType: 'BalanceAccountHolder', accountKey: 'holder-key' }],
            endpoints: { getTransaction: firstEndpoint },
        });
        vi.mocked(useConfigContext).mockReturnValue(config as unknown as ReturnType<typeof useConfigContext>);
        let result!: ReturnType<typeof useTransaction>;
        const observed: (string | undefined)[] = [];
        const app = createApp({
            setup() {
                result = useTransaction(() => 'transaction-id');
                watch(result.transaction, value => observed.push(value?.category), { flush: 'sync' });
                return () => null;
            },
        });
        app.mount(document.createElement('div'));
        try {
            await vi.waitFor(() => expect(result.transaction.value?.category).toBe('Payment'));
            observed.length = 0;

            config.endpoints.getTransaction = refreshedEndpoint;
            await vi.waitFor(() => expect(refreshedEndpoint).toHaveBeenCalledOnce());
            expect(result.transaction.value?.category).toBe('Payment');

            refreshedRequest.resolve({ id: 'transaction-id', category: 'Refund' });
            await vi.waitFor(() => expect(result.transaction.value?.category).toBe('Refund'));
            expect(observed).not.toContain(undefined);
        } finally {
            app.unmount();
        }
    });
});
