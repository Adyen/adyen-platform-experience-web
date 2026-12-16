import { effectScope, nextTick, ref, shallowReactive } from 'vue';
import { beforeEach, expect, test, vi } from 'vitest';
import { BALANCE_ACCOUNTS, SESSION_ACCOUNT_HOLDER } from '@integration-components/testing/fixtures';
import type { ISessionAccount } from '@integration-components/types';
import { useDisputesList } from './useDisputesList';

const getDisputeList = vi.fn();
const config = shallowReactive({
    accounts: [SESSION_ACCOUNT_HOLDER] as ISessionAccount[] | undefined,
    endpoints: { getDisputeList, getBalanceAccounts: vi.fn() },
});

vi.mock('@integration-components/core/vue', () => ({
    useConfigContext: () => config,
}));

beforeEach(() => {
    config.accounts = [SESSION_ACCOUNT_HOLDER];
    config.endpoints = { getDisputeList, getBalanceAccounts: vi.fn().mockResolvedValue({ data: BALANCE_ACCOUNTS }) };
});

test('fetches the next page when paginating', async () => {
    getDisputeList.mockReset();
    getDisputeList.mockResolvedValue({
        data: [],
        _links: {
            next: { cursor: 'next-cursor' },
        },
    });

    const scope = effectScope();
    const disputes = scope.run(() =>
        useDisputesList(() => ({
            fetchEnabled: true,
            balanceAccountId: BALANCE_ACCOUNTS[0]!.id,
            statusGroup: 'CHARGEBACKS',
            reasonCategories: undefined,
            schemeCodes: undefined,
            createdSince: '2024-01-01T00:00:00.000Z',
            createdUntil: '2024-01-31T23:59:59.999Z',
        }))
    )!;

    await vi.waitFor(() => expect(disputes.hasNext.value).toBe(true));

    disputes.goToNextPage();

    await vi.waitFor(() => expect(getDisputeList).toHaveBeenCalledTimes(2));
    expect(getDisputeList).toHaveBeenLastCalledWith(expect.objectContaining({ errorLevel: 'error' }), {
        path: { accountKey: BALANCE_ACCOUNTS[0]!.accountKey },
        query: expect.objectContaining({ cursor: 'next-cursor' }),
    });
    expect(getDisputeList.mock.calls[0]![1].query).not.toHaveProperty('balanceAccountId');
    scope.stop();
});

test.each(['CHARGEBACKS', 'FRAUD_ALERTS', 'ONGOING_AND_CLOSED'] as const)('passes createdAt sorting for %s', async statusGroup => {
    getDisputeList.mockReset().mockResolvedValue({ data: [] });

    const scope = effectScope();
    scope.run(() =>
        useDisputesList(() => ({
            fetchEnabled: true,
            balanceAccountId: BALANCE_ACCOUNTS[0]!.id,
            statusGroup,
            reasonCategories: undefined,
            schemeCodes: undefined,
            createdSince: undefined,
            createdUntil: undefined,
            sort: { statusGroup, sort: 'createdAt', sortDirection: 'asc' },
        }))
    );

    await vi.waitFor(() => expect(getDisputeList).toHaveBeenCalled());
    expect(getDisputeList).toHaveBeenCalledWith(expect.anything(), {
        path: { accountKey: BALANCE_ACCOUNTS[0]!.accountKey },
        query: expect.objectContaining({
            statusGroup,
            sort: 'createdAt',
            sortDirection: 'asc',
        }),
    });
    scope.stop();
});

test('uses the holder key for all balance accounts and switches to the selected account key', async () => {
    getDisputeList.mockReset().mockResolvedValue({ data: [], _links: { next: { cursor: 'next-cursor' } } });
    const balanceAccountId = ref<string>();
    const scope = effectScope();
    const disputes = scope.run(() =>
        useDisputesList(() => ({
            fetchEnabled: true,
            balanceAccountId: balanceAccountId.value,
            statusGroup: 'CHARGEBACKS',
            reasonCategories: undefined,
            schemeCodes: undefined,
            createdSince: undefined,
            createdUntil: undefined,
        }))
    )!;
    await vi.waitFor(() => expect(disputes.hasNext.value).toBe(true));
    expect(getDisputeList.mock.calls[0]![1].path).toEqual({ accountKey: SESSION_ACCOUNT_HOLDER.accountKey });
    disputes.goToNextPage();
    await vi.waitFor(() => expect(getDisputeList).toHaveBeenCalledTimes(2));
    balanceAccountId.value = BALANCE_ACCOUNTS[1]!.id;
    await vi.waitFor(() => expect(getDisputeList).toHaveBeenCalledTimes(3));
    expect(getDisputeList.mock.calls[2]![1].path).toEqual({ accountKey: BALANCE_ACCOUNTS[1]!.accountKey });
    expect(getDisputeList.mock.calls[2]![1].query).not.toHaveProperty('cursor');
    expect(getDisputeList.mock.calls[2]![1].query).not.toHaveProperty('balanceAccountId');
    balanceAccountId.value = undefined;
    await vi.waitFor(() => expect(getDisputeList).toHaveBeenCalledTimes(4));
    expect(getDisputeList.mock.calls[3]![1].path).toEqual({ accountKey: SESSION_ACCOUNT_HOLDER.accountKey });
    scope.stop();
});

test.each([undefined, BALANCE_ACCOUNTS[0]!.id])('waits for the account key with balanceAccountId %s', async balanceAccountId => {
    getDisputeList.mockReset().mockResolvedValue({ data: [] });
    config.accounts = undefined;
    const scope = effectScope();
    scope.run(() =>
        useDisputesList(() => ({
            fetchEnabled: true,
            balanceAccountId,
            statusGroup: 'CHARGEBACKS',
            reasonCategories: undefined,
            schemeCodes: undefined,
            createdSince: undefined,
            createdUntil: undefined,
        }))
    );
    await nextTick();
    expect(getDisputeList).not.toHaveBeenCalled();
    expect(config.endpoints.getBalanceAccounts).not.toHaveBeenCalled();
    config.accounts = [SESSION_ACCOUNT_HOLDER];
    await vi.waitFor(() => expect(getDisputeList).toHaveBeenCalledOnce());
    expect(getDisputeList.mock.calls[0]![1].path).toEqual({
        accountKey: balanceAccountId ? BALANCE_ACCOUNTS[0]!.accountKey : SESSION_ACCOUNT_HOLDER.accountKey,
    });
    scope.stop();
});

test('does not fall back to the holder key for an unknown selected balance account', async () => {
    getDisputeList.mockReset().mockResolvedValue({ data: [] });
    const scope = effectScope();
    scope.run(() =>
        useDisputesList(() => ({
            fetchEnabled: true,
            balanceAccountId: 'missing',
            statusGroup: 'CHARGEBACKS',
            reasonCategories: undefined,
            schemeCodes: undefined,
            createdSince: undefined,
            createdUntil: undefined,
        }))
    );
    await vi.waitFor(() => expect(config.endpoints.getBalanceAccounts).toHaveBeenCalledOnce());
    await nextTick();
    expect(getDisputeList).not.toHaveBeenCalled();
    scope.stop();
});
