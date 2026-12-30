import { effectScope, nextTick, reactive } from 'vue';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useReportsList } from './useReportsList';

const getReports = vi.fn();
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
const endpoints = reactive({ getReports });

vi.mock('@integration-components/core/vue', () => ({
    useConfigContext: () => ({
        endpoints,
    }),
}));

beforeEach(() => {
    props.accountKey = 'selected-balance-key';
    props.fetchEnabled = true;
    endpoints.getReports = getReports;
    getReports.mockReset().mockResolvedValue({ data: [], _links: { next: { cursor: 'next-cursor' } } });
});

test('fetches the next page with the selected balance account key and cursor', async () => {
    const reports = createScope().run(() => useReportsList(() => props))!;
    await vi.waitFor(() => expect(reports.hasNext.value).toBe(true));
    reports.goToNextPage();
    await vi.waitFor(() => expect(getReports).toHaveBeenCalledTimes(2));
    expect(getReports.mock.lastCall?.[1]).toEqual({
        path: { accountKey: 'selected-balance-key' },
        query: {
            limit: 10,
            type: 'payout',
            cursor: 'next-cursor',
            createdSince: props.createdSince,
            createdUntil: props.createdUntil,
        },
    });
});

test.each([undefined, ''])('waits for a non-empty account key for %s', async accountKey => {
    props.accountKey = accountKey;
    createScope().run(() => useReportsList(() => props));
    await nextTick();
    expect(getReports).not.toHaveBeenCalled();
    props.accountKey = 'selected-balance-key';
    await vi.waitFor(() => expect(getReports).toHaveBeenCalledOnce());
    expect(getReports.mock.lastCall?.[1]?.path).toEqual({ accountKey: 'selected-balance-key' });
});

test('does not fetch while disabled', async () => {
    props.fetchEnabled = false;
    createScope().run(() => useReportsList(() => props));
    await nextTick();
    expect(getReports).not.toHaveBeenCalled();
    props.fetchEnabled = true;
    await vi.waitFor(() => expect(getReports).toHaveBeenCalledOnce());
});

test('resets pagination when selecting another balance account', async () => {
    const reports = createScope().run(() => useReportsList(() => props))!;
    await vi.waitFor(() => expect(reports.hasNext.value).toBe(true));
    reports.goToNextPage();
    await vi.waitFor(() => expect(getReports).toHaveBeenCalledTimes(2));
    props.accountKey = 'other-balance-key';
    await vi.waitFor(() => expect(getReports).toHaveBeenCalledTimes(3));
    expect(getReports.mock.lastCall?.[1]?.path).toEqual({ accountKey: 'other-balance-key' });
    expect(getReports.mock.lastCall?.[1]?.query).not.toHaveProperty('cursor');
    expect(reports.page.value).toBe(0);
});

test('refreshes the list with the currently applied filters', async () => {
    const reports = createScope().run(() => useReportsList(() => props))!;
    await vi.waitFor(() => expect(reports.hasFetchedOnce.value).toBe(true));
    reports.refresh();
    await vi.waitFor(() => expect(getReports).toHaveBeenCalledTimes(2));
    for (const call of [1, 2]) {
        expect(getReports).toHaveBeenNthCalledWith(call, expect.anything(), {
            path: { accountKey: 'selected-balance-key' },
            query: {
                type: 'payout',
                limit: 10,
                createdSince: props.createdSince,
                createdUntil: props.createdUntil,
            },
        });
    }
});
