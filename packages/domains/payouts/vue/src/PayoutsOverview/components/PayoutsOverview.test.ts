/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createApp, defineComponent, h, nextTick, onMounted, ref } from 'vue';
import type { App, PropType } from 'vue';
import type { IBalanceAccountBase, IPayout } from '@integration-components/types';
import type { PayoutsOverviewComponentProps } from '../types';
import PayoutsOverview from './PayoutsOverview.vue';

const getPayout = vi.fn();
const getPayouts = vi.fn();
let getBalanceAccounts = vi.fn();

vi.mock('@integration-components/core/vue', () => ({
    useCoreContext: () => ({ i18n: { get: (key: string) => key } }),
    useConfigContext: () => ({
        endpoints: { getBalanceAccounts, getPayout, getPayouts },
        accounts: [{ accountKey: 'holder-key', accountType: 'BalanceAccountHolder' }],
    }),
    ModalContextProvider: defineComponent({
        setup:
            (_, { slots }) =>
            () =>
                slots.default?.(),
    }),
}));

vi.mock('@integration-components/composables-vue', async importOriginal => ({
    ...(await importOriginal<typeof import('@integration-components/composables-vue')>()),
    useLandedPageEvent: vi.fn(),
    useResponsiveContainer: () => ref(false),
    useShouldHideTitles: () => ref(false),
    useBalanceAccounts: () => ({ balanceAccounts: ref([]) }),
    ComponentShell: defineComponent({
        setup:
            (_, { slots }) =>
            () =>
                h('div', slots.default?.()),
    }),
}));

vi.mock('@adyen/bento-vue3', () => ({
    BentoTypography: defineComponent({
        setup:
            (_, { slots }) =>
            () =>
                h('span', slots.default?.()),
    }),
    BentoLoadingIndicator: defineComponent({ setup: () => () => h('span') }),
    BentoModal: defineComponent({
        setup:
            (_, { slots }) =>
            () =>
                h('div', { role: 'dialog' }, slots.content?.()),
    }),
}));

// Keep the overview, modal, container, and fetching composables real. Replace
// the filter/table UI with controls that use their normal props and callbacks.
vi.mock('./PayoutsFilters.vue', () => ({
    default: defineComponent({
        props: {
            balanceAccounts: { type: Array as PropType<IBalanceAccountBase[]>, required: true },
            onChange: {
                type: Function as PropType<(params: { balanceAccountId: string | undefined; createdSince: string; createdUntil: string }) => void>,
                required: true,
            },
        },
        setup(props) {
            onMounted(() =>
                props.onChange?.({
                    balanceAccountId: props.balanceAccounts?.[0]?.id,
                    createdSince: '2026-11-01T00:00:00Z',
                    createdUntil: '2026-11-30T23:59:59Z',
                })
            );
            return () => h('div');
        },
    }),
}));

vi.mock('./PayoutsTable.vue', () => ({
    default: defineComponent({
        props: {
            data: { type: Array as PropType<IPayout[]>, default: () => [] },
            onRowClick: { type: Function as PropType<(payout: IPayout) => void>, required: true },
        },
        setup: props => () =>
            h(
                'div',
                props.data?.map(payout => h('button', { onClick: () => props.onRowClick?.(payout) }, `Open ${payout.payoutAmount.currency} payout`))
            ),
    }),
}));

vi.mock('../../PayoutDetails/components/PayoutData.vue', () => ({
    default: defineComponent({ setup: () => () => h('div') }),
}));

vi.mock('../../PayoutDetails/components/PayoutSkeleton.vue', () => ({
    default: defineComponent({ setup: () => () => h('div') }),
}));

describe('PayoutsOverview currency forwarding', () => {
    let app: App | undefined;
    let target: HTMLDivElement;
    const createdAt = '2026-11-01T00:00:00Z';
    const payouts: IPayout[] = ['EUR', 'USD'].map(currency => ({
        createdAt,
        adjustmentAmount: { value: 0, currency },
        fundsCapturedAmount: { value: 1000, currency },
        payoutAmount: { value: 1000, currency },
        unpaidAmount: { value: 0, currency },
    }));

    async function mountOverview(onRecordSelection?: PayoutsOverviewComponentProps['onRecordSelection']) {
        target = document.createElement('div');
        app = createApp(PayoutsOverview, {
            balanceAccounts: [{ id: 'BA123', accountKey: 'BalanceAccount.BA123', description: 'Test balance account' }],
            isLoadingBalanceAccount: false,
            onRecordSelection,
        });
        app.mount(target);
        await vi.waitFor(() => expect(target.querySelectorAll('button')).toHaveLength(2));
        expect(getPayouts.mock.lastCall?.[1]?.path).toEqual({ accountKey: 'BalanceAccount.BA123' });
    }

    function clickPayout(currency: string) {
        const button = Array.from(target.querySelectorAll('button')).find(item => item.textContent === `Open ${currency} payout`);
        expect(button).toBeDefined();
        button!.click();
    }

    beforeEach(() => {
        getBalanceAccounts = vi.fn().mockResolvedValue({ data: [{ id: 'BA123', accountKey: 'BalanceAccount.BA123' }] });
        getPayout.mockReset().mockResolvedValue({});
        getPayouts.mockReset().mockResolvedValue({ data: payouts, _links: {} });
    });

    afterEach(() => {
        app?.unmount();
        app = undefined;
    });

    test.each(['EUR', 'USD'])('requests the selected %s currency through the built-in details modal', async currencyCode => {
        await mountOverview();

        clickPayout(currencyCode);

        await vi.waitFor(() =>
            expect(getPayout).toHaveBeenCalledExactlyOnceWith(
                { signal: expect.any(AbortSignal) },
                { path: { accountKey: 'BalanceAccount.BA123' }, query: { createdAt, currencyCode } }
            )
        );
        expect(target.querySelector('[role="dialog"]')).not.toBeNull();
    });

    test.each(['EUR', 'USD'])('exposes %s in the selection callback and preserves showDetails currency forwarding', async currencyCode => {
        const onRecordSelection = vi.fn<NonNullable<PayoutsOverviewComponentProps['onRecordSelection']>>();
        await mountOverview(onRecordSelection);

        clickPayout(currencyCode);
        await nextTick();

        expect(onRecordSelection).toHaveBeenCalledExactlyOnceWith({
            id: 'BA123',
            date: createdAt,
            currencyCode,
            showDetails: expect.any(Function),
        });
        expect(getPayout).not.toHaveBeenCalled();
        expect(target.querySelector('[role="dialog"]')).toBeNull();

        onRecordSelection.mock.calls[0]![0].showDetails();

        await vi.waitFor(() =>
            expect(getPayout).toHaveBeenCalledExactlyOnceWith(
                { signal: expect.any(AbortSignal) },
                { path: { accountKey: 'BalanceAccount.BA123' }, query: { createdAt, currencyCode } }
            )
        );
    });
});
