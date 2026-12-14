/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createApp, defineComponent, h, nextTick, reactive } from 'vue';
import type { App } from 'vue';
import type { IPayoutDetails } from '@integration-components/types';
import { usePayoutDetails } from './usePayoutDetails';

const getPayout = vi.fn();

vi.mock('@integration-components/core/vue', () => ({
    useConfigContext: () => ({ endpoints: { getPayout } }),
}));

describe('usePayoutDetails currency selection', () => {
    let app: App | undefined;

    function mountDetails(currencyCode?: string) {
        const props = reactive({
            fetchEnabled: true,
            balanceAccountId: 'BA123',
            createdAt: '2026-11-01T00:00:00Z',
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
        getPayout.mockReset();
        getPayout.mockResolvedValue({});
    });

    afterEach(() => {
        app?.unmount();
        app = undefined;
    });

    test('includes the selected currency in the payout details request', async () => {
        const { details } = mountDetails('EUR');

        await vi.waitFor(() => expect(details.isFetching.value).toBe(false));

        expect(getPayout).toHaveBeenCalledExactlyOnceWith(
            { signal: expect.any(AbortSignal) },
            { query: { balanceAccountId: 'BA123', createdAt: '2026-11-01T00:00:00Z', currencyCode: 'EUR' } }
        );
    });

    test.each([undefined, ''])('omits currencyCode when it is %s', async currencyCode => {
        const { details } = mountDetails(currencyCode);

        await vi.waitFor(() => expect(details.isFetching.value).toBe(false));

        expect(getPayout).toHaveBeenCalledExactlyOnceWith(
            { signal: expect.any(AbortSignal) },
            { query: { balanceAccountId: 'BA123', createdAt: '2026-11-01T00:00:00Z' } }
        );
    });

    test('refetches when only the currency changes and ignores the previous in-flight response', async () => {
        let resolvePrevious!: (value: IPayoutDetails) => void;
        let resolveCurrent!: (value: IPayoutDetails) => void;
        getPayout
            .mockImplementationOnce(() => new Promise<IPayoutDetails>(resolve => (resolvePrevious = resolve)))
            .mockImplementationOnce(() => new Promise<IPayoutDetails>(resolve => (resolveCurrent = resolve)));
        const { props, details } = mountDetails('EUR');
        const previousSignal = getPayout.mock.calls[0]![0].signal as AbortSignal;

        props.currencyCode = 'USD';
        await nextTick();

        expect(getPayout).toHaveBeenCalledTimes(2);
        expect(getPayout).toHaveBeenLastCalledWith(
            { signal: expect.any(AbortSignal) },
            { query: { balanceAccountId: 'BA123', createdAt: '2026-11-01T00:00:00Z', currencyCode: 'USD' } }
        );
        expect(previousSignal.aborted).toBe(true);

        const currentDetails: IPayoutDetails = { amountBreakdowns: { adjustmentBreakdown: [] } };
        resolveCurrent(currentDetails);
        await vi.waitFor(() => expect(details.data.value).toEqual(currentDetails));
        resolvePrevious({ amountBreakdowns: { fundsCapturedBreakdown: [] } });
        await nextTick();

        expect(details.data.value).toEqual(currentDetails);
        expect(details.isFetching.value).toBe(false);
        expect(details.error.value).toBeUndefined();
    });

    test('clears loaded details and refetches without currencyCode when the currency is removed', async () => {
        getPayout.mockResolvedValueOnce({ amountBreakdowns: { adjustmentBreakdown: [] } });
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
            { query: { balanceAccountId: 'BA123', createdAt: '2026-11-01T00:00:00Z' } }
        );
    });
});
