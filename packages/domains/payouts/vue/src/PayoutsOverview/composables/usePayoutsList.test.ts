import { effectScope, nextTick, reactive } from 'vue';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { usePayoutsList } from './usePayoutsList';

const getPayouts = vi.fn();
const scopes: ReturnType<typeof effectScope>[] = [];
const createScope = () => {
    const scope = effectScope();
    scopes.push(scope);
    return scope;
};
afterEach(() => scopes.splice(0).forEach(scope => scope.stop()));
const props = reactive({
    fetchEnabled: true,
    accountKey: 'selected-balance-key' as string | undefined,
    createdSince: '2024-01-01T00:00:00.000Z',
    createdUntil: '2024-01-31T23:59:59.999Z',
});

vi.mock('@integration-components/core/vue', () => ({
    useConfigContext: () => ({
        endpoints: {
            getPayouts,
        },
    }),
}));

beforeEach(() => {
    props.accountKey = 'selected-balance-key';
    props.fetchEnabled = true;
    getPayouts.mockReset().mockResolvedValue({ data: [], _links: { next: { cursor: 'next-cursor' } } });
});

test('fetches the next page when paginating', async () => {
    const scope = createScope();
    const payouts = scope.run(() => usePayoutsList(() => props))!;

    await vi.waitFor(() => expect(payouts.hasNext.value).toBe(true));

    payouts.goToNextPage();

    await vi.waitFor(() => expect(getPayouts).toHaveBeenCalledTimes(2));
    expect(getPayouts.mock.lastCall?.[1]).toEqual({
        path: { accountKey: 'selected-balance-key' },
        query: expect.objectContaining({ cursor: 'next-cursor', createdSince: props.createdSince, createdUntil: props.createdUntil }),
    });
    expect(getPayouts.mock.lastCall?.[1]?.query).not.toHaveProperty('balanceAccountId');
    scope.stop();
});

test('waits for the account key before fetching', async () => {
    props.accountKey = undefined;
    const scope = createScope();
    scope.run(() => usePayoutsList(() => props));
    await nextTick();
    expect(getPayouts).not.toHaveBeenCalled();
    props.accountKey = 'selected-balance-key';
    await vi.waitFor(() => expect(getPayouts).toHaveBeenCalledOnce());
    expect(getPayouts.mock.lastCall?.[1]?.path).toEqual({ accountKey: 'selected-balance-key' });
    scope.stop();
});

test('resets pagination when selecting another balance account', async () => {
    const scope = createScope();
    const payouts = scope.run(() => usePayoutsList(() => props))!;
    await vi.waitFor(() => expect(payouts.hasNext.value).toBe(true));
    payouts.goToNextPage();
    await vi.waitFor(() => expect(getPayouts).toHaveBeenCalledTimes(2));
    props.accountKey = 'other-balance-key';
    await vi.waitFor(() => expect(getPayouts).toHaveBeenCalledTimes(3));
    expect(getPayouts.mock.lastCall?.[1]?.path).toEqual({ accountKey: 'other-balance-key' });
    expect(getPayouts.mock.lastCall?.[1]?.query).not.toHaveProperty('cursor');
    expect(payouts.page.value).toBe(0);
    scope.stop();
});
