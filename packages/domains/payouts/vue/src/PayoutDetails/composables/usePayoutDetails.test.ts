/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createApp, defineComponent, h, nextTick, reactive } from 'vue';
import type { App } from 'vue';
import type { IPayoutDetails } from '@integration-components/types';
import { usePayoutDetails } from './usePayoutDetails';

const getPayout = vi.fn();
let getBalanceAccounts = vi.fn();

vi.mock('@integration-components/core/vue', () => ({
    useConfigContext: () => ({
        endpoints: { getPayout, getBalanceAccounts },
        accounts: [{ accountKey: 'holder-key', accountType: 'BalanceAccountHolder' }],
    }),
}));

const createdAt = '2026-11-01T00:00:00Z';
const createPayoutDetails = (
    currency: string,
    adjustmentBreakdown: IPayoutDetails['amountBreakdowns']['adjustmentBreakdown'] = []
): IPayoutDetails => ({
    amountBreakdowns: { adjustmentBreakdown, fundsCapturedBreakdown: [] },
    payout: {
        createdAt,
        adjustmentAmount: { currency, value: 0 },
        fundsCapturedAmount: { currency, value: 1000 },
        payoutAmount: { currency, value: 1000 },
        unpaidAmount: { currency, value: 0 },
    },
});

describe('usePayoutDetails', () => {
    let app: App | undefined;

    function mountDetails(currencyCode?: string) {
        const props = reactive({
            fetchEnabled: true,
            balanceAccountId: 'BA123' as string | undefined,
            createdAt,
            currencyCode,
        });
        let details!: ReturnType<typeof usePayoutDetails>;
        app = createApp(
            defineComponent({
                setup() {
                    details = usePayoutDetails(() => props);
                    return () => h('div');
                },
            })
        );
        app.mount(document.createElement('div'));
        return { props, details };
    }

    beforeEach(() => {
        // A new endpoint per test keeps the balance accounts cache, which is keyed by endpoint, from leaking between tests.
        getBalanceAccounts = vi.fn().mockResolvedValue({
            data: [
                { id: 'BA123', accountKey: 'selected-balance-key' },
                { id: 'BA456', accountKey: 'other-balance-key' },
            ],
        });
        getPayout.mockReset();
        getPayout.mockResolvedValue({});
    });

    afterEach(() => {
        app?.unmount();
        app = undefined;
    });

    test('fetches details with the selected balance account key in the path', async () => {
        const { details } = mountDetails();

        await vi.waitFor(() => expect(getPayout).toHaveBeenCalledOnce());
        await vi.waitFor(() => expect(details.isFetching.value).toBe(false));

        expect(getBalanceAccounts).toHaveBeenCalledWith({}, { path: { accountKey: 'holder-key' } });
        expect(getPayout).toHaveBeenCalledExactlyOnceWith(
            { signal: expect.any(AbortSignal) },
            { path: { accountKey: 'selected-balance-key' }, query: { createdAt } }
        );
    });

    test('does not fetch details until the balance account resolves to a key', async () => {
        const { props } = mountDetails();
        props.balanceAccountId = 'missing-id';
        await vi.waitFor(() => expect(getBalanceAccounts).toHaveBeenCalledOnce());
        await nextTick();
        expect(getPayout).not.toHaveBeenCalled();

        props.balanceAccountId = 'BA123';
        await vi.waitFor(() => expect(getPayout).toHaveBeenCalledOnce());
        expect(getPayout.mock.lastCall?.[1]?.path).toEqual({ accountKey: 'selected-balance-key' });
    });

    test('aborts the previous request and uses the new key when the balance account changes', async () => {
        getPayout.mockImplementation(() => new Promise(() => {}));
        const { props } = mountDetails();
        await vi.waitFor(() => expect(getPayout).toHaveBeenCalledOnce());
        const previousSignal = getPayout.mock.lastCall![0].signal as AbortSignal;

        props.balanceAccountId = 'BA456';
        await vi.waitFor(() => expect(getPayout).toHaveBeenCalledTimes(2));

        expect(previousSignal.aborted).toBe(true);
        expect(getPayout.mock.lastCall?.[1]?.path).toEqual({ accountKey: 'other-balance-key' });
        const lastSignal = getPayout.mock.lastCall![0].signal as AbortSignal;
        app?.unmount();
        app = undefined;
        expect(lastSignal.aborted).toBe(true);
    });

    test('includes the selected currency in the payout details request', async () => {
        const { details } = mountDetails('EUR');

        await vi.waitFor(() => expect(getPayout).toHaveBeenCalledOnce());
        await vi.waitFor(() => expect(details.isFetching.value).toBe(false));

        expect(getPayout).toHaveBeenCalledExactlyOnceWith(
            { signal: expect.any(AbortSignal) },
            { path: { accountKey: 'selected-balance-key' }, query: { createdAt, currencyCode: 'EUR' } }
        );
    });

    test.each([undefined, ''])('omits currencyCode when it is %s', async currencyCode => {
        const { details } = mountDetails(currencyCode);

        await vi.waitFor(() => expect(getPayout).toHaveBeenCalledOnce());
        await vi.waitFor(() => expect(details.isFetching.value).toBe(false));

        expect(getPayout).toHaveBeenCalledExactlyOnceWith(
            { signal: expect.any(AbortSignal) },
            { path: { accountKey: 'selected-balance-key' }, query: { createdAt } }
        );
    });

    test('refetches when only the currency changes and ignores the previous in-flight response', async () => {
        let resolvePrevious!: (value: IPayoutDetails) => void;
        let resolveCurrent!: (value: IPayoutDetails) => void;
        getPayout
            .mockImplementationOnce(() => new Promise<IPayoutDetails>(resolve => (resolvePrevious = resolve)))
            .mockImplementationOnce(() => new Promise<IPayoutDetails>(resolve => (resolveCurrent = resolve)));
        const { props, details } = mountDetails('EUR');
        await vi.waitFor(() => expect(getPayout).toHaveBeenCalledOnce());
        const previousSignal = getPayout.mock.calls[0]![0].signal as AbortSignal;

        props.currencyCode = 'USD';
        await nextTick();

        expect(getPayout).toHaveBeenCalledTimes(2);
        expect(getPayout).toHaveBeenLastCalledWith(
            { signal: expect.any(AbortSignal) },
            { path: { accountKey: 'selected-balance-key' }, query: { createdAt, currencyCode: 'USD' } }
        );
        expect(previousSignal.aborted).toBe(true);

        const currentDetails = createPayoutDetails('USD', [{ amount: { currency: 'USD', value: 100 }, category: 'fee' }]);
        resolveCurrent(currentDetails);
        await vi.waitFor(() => expect(details.data.value).toEqual(currentDetails));
        resolvePrevious(createPayoutDetails('EUR'));
        await nextTick();

        expect(details.data.value).toEqual(currentDetails);
        expect(details.isFetching.value).toBe(false);
        expect(details.error.value).toBeUndefined();
    });

    test('clears loaded details and refetches without currencyCode when the currency is removed', async () => {
        getPayout.mockResolvedValueOnce(createPayoutDetails('EUR'));
        const { props, details } = mountDetails('EUR');
        await vi.waitFor(() => expect(details.data.value).toBeDefined());
        getPayout.mockImplementationOnce(() => new Promise(() => {}));

        props.currencyCode = undefined;
        await nextTick();

        expect(details.data.value).toBeUndefined();
        expect(details.isFetching.value).toBe(true);
        expect(getPayout).toHaveBeenCalledTimes(2);
        expect(getPayout).toHaveBeenLastCalledWith(
            { signal: expect.any(AbortSignal) },
            { path: { accountKey: 'selected-balance-key' }, query: { createdAt } }
        );
    });
});
