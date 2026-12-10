import { effectScope, ref } from 'vue';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { useConfigContext } from '@integration-components/core/vue';
import { useAccountBalances } from './useAccountBalances';

vi.mock('@integration-components/core/vue', () => ({
    useConfigContext: vi.fn(),
}));

describe('useAccountBalances', () => {
    const mockUseConfigContext = vi.mocked(useConfigContext);

    const configureBalancesEndpoint = (getBalances: ReturnType<typeof vi.fn>) => {
        mockUseConfigContext.mockReturnValue({
            endpoints: { getBalances },
        } as unknown as ReturnType<typeof useConfigContext>);
    };

    const createHook = (initialAccountKey?: string) => {
        const accountKey = ref(initialAccountKey);
        const scope = effectScope();
        const accountBalances = scope.run(() => useAccountBalances(() => accountKey.value))!;

        return { accountBalances, accountKey, scope };
    };

    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('loads balances and enables refresh after the initial request', async () => {
        const balances = [{ currency: 'USD', reservedValue: 30, value: 150 }];
        const getBalances = vi.fn().mockResolvedValue({ data: balances });
        configureBalancesEndpoint(getBalances);

        const { accountBalances, scope } = createHook('balance-account-key');

        await vi.waitFor(() => expect(accountBalances.balances.value).toEqual(balances));

        expect(getBalances).toHaveBeenCalledOnce();
        expect(getBalances.mock.lastCall?.[1]?.path).toEqual({ accountKey: 'balance-account-key' });
        expect(accountBalances.error.value).toBeUndefined();
        expect(accountBalances.isAvailable.value).toBe(true);
        expect(accountBalances.isFetching.value).toBe(false);
        expect(accountBalances.canRefresh.value).toBe(true);

        scope.stop();
    });

    test('fetches balances again when refreshed', async () => {
        const initialBalances = [{ currency: 'USD', reservedValue: 30, value: 150 }];
        const refreshedBalances = [{ currency: 'EUR', reservedValue: 20, value: 120 }];
        const getBalances = vi.fn().mockResolvedValueOnce({ data: initialBalances }).mockResolvedValueOnce({ data: refreshedBalances });
        configureBalancesEndpoint(getBalances);

        const { accountBalances, scope } = createHook('balance-account-key');

        await vi.waitFor(() => expect(accountBalances.balances.value).toEqual(initialBalances));

        accountBalances.refresh();

        await vi.waitFor(() => expect(accountBalances.balances.value).toEqual(refreshedBalances));
        expect(getBalances).toHaveBeenCalledTimes(2);
        expect(getBalances.mock.lastCall?.[1]?.path).toEqual({ accountKey: 'balance-account-key' });

        scope.stop();
    });

    test('recovers from a failed request when refreshed', async () => {
        const balances = [{ currency: 'USD', reservedValue: 30, value: 150 }];
        const error = new Error('Balances unavailable');
        const getBalances = vi.fn().mockRejectedValueOnce(error).mockResolvedValueOnce({ data: balances });
        configureBalancesEndpoint(getBalances);

        const { accountBalances, scope } = createHook('balance-account-key');

        await vi.waitFor(() => expect(accountBalances.error.value).toBe(error));
        expect(accountBalances.canRefresh.value).toBe(true);

        accountBalances.refresh();

        await vi.waitFor(() => expect(accountBalances.balances.value).toEqual(balances));
        expect(accountBalances.error.value).toBeUndefined();
        expect(getBalances).toHaveBeenCalledTimes(2);

        scope.stop();
    });

    test('waits for the account key before fetching balances', async () => {
        const getBalances = vi.fn().mockResolvedValue({ data: [] });
        configureBalancesEndpoint(getBalances);

        const { accountBalances, accountKey, scope } = createHook();

        await vi.waitFor(() => expect(accountBalances.isFetching.value).toBe(false));
        accountBalances.refresh();
        expect(getBalances).not.toHaveBeenCalled();
        expect(accountBalances.canRefresh.value).toBe(false);

        accountKey.value = 'balance-account-key';

        await vi.waitFor(() => expect(getBalances).toHaveBeenCalledOnce());
        expect(getBalances.mock.lastCall?.[1]?.path).toEqual({ accountKey: 'balance-account-key' });

        scope.stop();
    });

    test('aborts a stale request when the account key changes', async () => {
        const getBalances = vi.fn().mockResolvedValue({ data: [] });
        configureBalancesEndpoint(getBalances);

        const { accountKey, scope } = createHook('first-account-key');

        await vi.waitFor(() => expect(getBalances).toHaveBeenCalledOnce());
        const firstSignal = getBalances.mock.calls[0]?.[0]?.signal;

        accountKey.value = 'second-account-key';

        await vi.waitFor(() => expect(getBalances).toHaveBeenCalledTimes(2));
        expect(firstSignal?.aborted).toBe(true);
        expect(getBalances.mock.lastCall?.[1]?.path).toEqual({ accountKey: 'second-account-key' });

        scope.stop();
    });

    test('clears balances and aborts the request when the account key is removed', async () => {
        const getBalances = vi.fn().mockReturnValue(new Promise(() => undefined));
        configureBalancesEndpoint(getBalances);

        const { accountBalances, accountKey, scope } = createHook('balance-account-key');

        await vi.waitFor(() => expect(getBalances).toHaveBeenCalledOnce());
        const signal = getBalances.mock.calls[0]?.[0]?.signal;

        accountKey.value = undefined;

        await vi.waitFor(() => expect(signal?.aborted).toBe(true));
        expect(accountBalances.balances.value).toEqual([]);
        expect(accountBalances.isFetching.value).toBe(false);
        expect(accountBalances.canRefresh.value).toBe(false);

        scope.stop();
    });

    test('aborts an in-flight request when disposed', async () => {
        const getBalances = vi.fn().mockReturnValue(new Promise(() => undefined));
        configureBalancesEndpoint(getBalances);

        const { scope } = createHook('balance-account-key');

        await vi.waitFor(() => expect(getBalances).toHaveBeenCalledOnce());
        const signal = getBalances.mock.calls[0]?.[0]?.signal;

        scope.stop();

        expect(signal?.aborted).toBe(true);
    });
});
