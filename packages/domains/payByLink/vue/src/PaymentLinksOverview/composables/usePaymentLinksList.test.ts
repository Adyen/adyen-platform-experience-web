import { effectScope, reactive, ref } from 'vue';
import { beforeEach, expect, test, vi } from 'vitest';
import { SESSION_ACCOUNT_HOLDER } from '@integration-components/testing/fixtures';
import { usePaymentLinksList } from './usePaymentLinksList';

const getPaymentLinks = vi.fn();
const config = reactive({
    accounts: [SESSION_ACCOUNT_HOLDER],
    endpoints: { getPaymentLinks },
});

vi.mock('@integration-components/core/vue', () => ({
    useConfigContext: () => config,
}));

beforeEach(() => {
    config.accounts = [SESSION_ACCOUNT_HOLDER];
});

test('uses the updated external store IDs and resets pagination when the selected store is no longer available', async () => {
    getPaymentLinks.mockReset();
    getPaymentLinks.mockResolvedValue({
        data: [],
        _links: {
            next: { cursor: 'next-cursor' },
        },
    });

    const props = ref({
        fetchEnabled: true,
        statusGroup: 'active' as const,
        statuses: [],
        linkTypes: [],
        filterStoreIds: ['STORE_NY_001'],
        propStoreIds: ['STORE_NY_001', 'STORE_LON_001'],
        createdSince: '2024-01-01T00:00:00.000Z',
        createdUntil: '2024-01-31T23:59:59.999Z',
        lastRefreshTimestamp: 0,
    });
    const scope = effectScope();
    const paymentLinks = scope.run(() => usePaymentLinksList(() => props.value))!;

    await vi.waitFor(() => expect(getPaymentLinks).toHaveBeenCalledTimes(1));
    await vi.waitFor(() => expect(paymentLinks.hasNext.value).toBe(true));
    expect(getPaymentLinks.mock.calls[0]?.[1]?.query?.storeIds).toEqual(['STORE_NY_001']);

    paymentLinks.goToNextPage();
    await vi.waitFor(() => expect(getPaymentLinks).toHaveBeenCalledTimes(2));

    props.value = {
        ...props.value,
        propStoreIds: ['STORE_LON_001'],
    };

    await vi.waitFor(() => expect(getPaymentLinks).toHaveBeenCalledTimes(3));

    expect(getPaymentLinks).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.objectContaining({
            path: { accountKey: SESSION_ACCOUNT_HOLDER.accountKey },
            query: expect.objectContaining({
                storeIds: ['STORE_LON_001'],
            }),
        })
    );
    expect(getPaymentLinks.mock.calls[2]?.[1]?.query?.cursor).toBeUndefined();
    expect(paymentLinks.page.value).toBe(0);
    scope.stop();
});

test('waits for an account and resets pagination when the account changes', async () => {
    getPaymentLinks.mockReset();
    getPaymentLinks.mockResolvedValue({ data: [], _links: { next: { cursor: 'next-cursor' } } });
    config.accounts = [];
    const scope = effectScope();
    const paymentLinks = scope.run(() =>
        usePaymentLinksList(() => ({
            fetchEnabled: true,
            statusGroup: 'active',
            statuses: [],
            linkTypes: [],
            filterStoreIds: [],
            createdSince: '2024-01-01T00:00:00.000Z',
            createdUntil: '2024-01-31T23:59:59.999Z',
            lastRefreshTimestamp: 0,
        }))
    )!;

    expect(getPaymentLinks).not.toHaveBeenCalled();
    config.accounts = [SESSION_ACCOUNT_HOLDER];
    await vi.waitFor(() => expect(paymentLinks.hasNext.value).toBe(true));
    paymentLinks.goToNextPage();
    await vi.waitFor(() => expect(getPaymentLinks).toHaveBeenCalledTimes(2));

    const accountKey = 'BalanceAccountHolder.other-account';
    config.accounts = [{ ...SESSION_ACCOUNT_HOLDER, accountKey }];
    await vi.waitFor(() => expect(getPaymentLinks).toHaveBeenCalledTimes(3));
    expect(getPaymentLinks.mock.lastCall?.[1]?.path).toEqual({ accountKey });
    expect(getPaymentLinks.mock.lastCall?.[1]?.query?.cursor).toBeUndefined();
    expect(paymentLinks.page.value).toBe(0);
    scope.stop();
});

test('fetches the next page when paginating', async () => {
    getPaymentLinks.mockReset();
    getPaymentLinks.mockResolvedValue({
        data: [],
        _links: {
            next: { cursor: 'next-cursor' },
        },
    });

    const scope = effectScope();
    const paymentLinks = scope.run(() =>
        usePaymentLinksList(() => ({
            fetchEnabled: true,
            statusGroup: 'active',
            statuses: [],
            linkTypes: [],
            filterStoreIds: [],
            createdSince: '2024-01-01T00:00:00.000Z',
            createdUntil: '2024-01-31T23:59:59.999Z',
            lastRefreshTimestamp: 0,
        }))
    )!;

    await vi.waitFor(() => expect(paymentLinks.hasNext.value).toBe(true));

    paymentLinks.goToNextPage();

    await vi.waitFor(() => expect(getPaymentLinks).toHaveBeenCalledTimes(2));
    scope.stop();
});
