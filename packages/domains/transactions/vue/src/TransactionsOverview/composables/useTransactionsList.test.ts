import { effectScope, reactive, ref } from 'vue';
import { expect, test, vi } from 'vitest';
import { useConfigContext } from '@integration-components/core/vue';
import { useTransactionsList } from './useTransactionsList';
import type { TransactionsFilters } from '../types';

const getTransactions = vi.fn();

vi.mock('@integration-components/core/vue', () => ({
    useConfigContext: vi.fn(() => ({
        endpoints: {
            getTransactions,
        },
    })),
}));

vi.mock('@integration-components/composables-vue', () => ({
    useCustomColumnsData: () => ({
        customRecords: ref([]),
        loadingCustomRecords: ref(false),
    }),
}));

test('fetches the next page when paginating', async () => {
    getTransactions.mockResolvedValue({
        data: [],
        _links: {
            next: { cursor: 'next-cursor' },
        },
    });

    const scope = effectScope();

    const transactions = scope.run(() =>
        useTransactionsList(() => ({
            fetchEnabled: true,
            accountKey: 'returned-balance-key',
            filters: {
                balanceAccountId: 'balance-account-id',
                categories: [],
                statuses: [],
                currencies: [],
                createdSince: '2024-01-01T00:00:00.000Z',
                createdUntil: '2024-01-31T23:59:59.999Z',
            },
        }))
    )!;

    await vi.waitFor(() => expect(transactions.hasNext.value).toBe(true));

    transactions.goToNextPage();

    await vi.waitFor(() => expect(getTransactions).toHaveBeenCalledTimes(2));
    expect(getTransactions.mock.lastCall?.[1]?.path).toEqual({ accountKey: 'returned-balance-key' });
    expect(getTransactions.mock.lastCall?.[1]?.query).not.toHaveProperty('balanceAccountId');
    scope.stop();
});

test('refreshes the list with the currently applied filters', async () => {
    getTransactions.mockReset();
    getTransactions.mockResolvedValue({
        data: [],
        _links: {},
    });

    const filters: TransactionsFilters = {
        balanceAccountId: 'balance-account-id',
        categories: ['Payment'],
        statuses: ['Booked'],
        currencies: ['EUR'],
        createdSince: '2024-01-01T00:00:00.000Z',
        createdUntil: '2024-01-31T23:59:59.999Z',
        paymentPspReference: 'PSP123',
    };
    const scope = effectScope();

    const transactions = scope.run(() =>
        useTransactionsList(() => ({
            fetchEnabled: true,
            accountKey: 'returned-balance-key',
            filters,
        }))
    )!;

    await vi.waitFor(() => expect(transactions.hasFetchedOnce.value).toBe(true));

    transactions.refresh();

    await vi.waitFor(() => expect(getTransactions).toHaveBeenCalledTimes(2));
    for (const call of [1, 2]) {
        const queryFilters = { ...filters };
        delete queryFilters.balanceAccountId;
        expect(getTransactions).toHaveBeenNthCalledWith(call, expect.anything(), {
            path: { accountKey: 'returned-balance-key' },
            query: expect.objectContaining(queryFilters),
        });
        expect(getTransactions.mock.calls[call - 1]?.[1]?.query).not.toHaveProperty('balanceAccountId');
    }

    scope.stop();
});

test('waits for the selected account key and resets pagination when it changes', async () => {
    getTransactions.mockReset().mockResolvedValue({ data: [], _links: { next: { cursor: 'next-cursor' } } });
    const accountKey = ref<string>();
    const scope = effectScope();
    const result = scope.run(() =>
        useTransactionsList(() => ({
            accountKey: accountKey.value,
            fetchEnabled: true,
            filters: {
                balanceAccountId: 'unchanged-id',
                categories: [],
                statuses: ['Booked'],
                currencies: [],
                createdSince: '2024-01-01T00:00:00.000Z',
                createdUntil: '2024-01-31T23:59:59.999Z',
            },
        }))
    )!;
    expect(getTransactions).not.toHaveBeenCalled();
    accountKey.value = 'first-key';
    await vi.waitFor(() => expect(result.hasNext.value).toBe(true));
    result.goToNextPage();
    await vi.waitFor(() => expect(getTransactions).toHaveBeenCalledTimes(2));
    accountKey.value = 'second-key';
    await vi.waitFor(() => expect(getTransactions).toHaveBeenCalledTimes(3));
    expect(getTransactions.mock.lastCall?.[1]?.path).toEqual({ accountKey: 'second-key' });
    expect(getTransactions.mock.lastCall?.[1]?.query).not.toHaveProperty('cursor');
    scope.stop();
});

test('reloads the first page when setup refresh replaces the endpoint with the same account key', async () => {
    const firstEndpoint = vi.fn().mockResolvedValue({ data: [], _links: { next: { cursor: 'next-cursor' } } });
    const nextEndpoint = vi.fn().mockResolvedValue({ data: [], _links: {} });
    const config = reactive({ endpoints: { getTransactions: firstEndpoint } });
    vi.mocked(useConfigContext).mockReturnValueOnce(config as unknown as ReturnType<typeof useConfigContext>);
    const scope = effectScope();
    const result = scope.run(() =>
        useTransactionsList(() => ({
            accountKey: 'unchanged-key',
            fetchEnabled: true,
            filters: {
                balanceAccountId: 'unchanged-id',
                categories: [],
                statuses: ['Booked'],
                currencies: [],
                createdSince: '2024-01-01T00:00:00.000Z',
                createdUntil: '2024-01-31T23:59:59.999Z',
            },
        }))
    )!;
    try {
        await vi.waitFor(() => expect(result.hasNext.value).toBe(true));
        result.goToNextPage();
        await vi.waitFor(() => expect(firstEndpoint).toHaveBeenCalledTimes(2));
        config.endpoints.getTransactions = nextEndpoint;
        await vi.waitFor(() => expect(nextEndpoint).toHaveBeenCalledOnce());
        expect(nextEndpoint.mock.lastCall?.[1]?.path).toEqual({ accountKey: 'unchanged-key' });
        expect(nextEndpoint.mock.lastCall?.[1]?.query).not.toHaveProperty('cursor');
    } finally {
        scope.stop();
    }
});
