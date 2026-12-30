// @vitest-environment jsdom
import { createApp, reactive } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import { useConfigContext, useCoreContext } from '@integration-components/core/vue';
import { createDeferred } from '@integration-components/utils';
import { CAPITAL_STATE_ACTIVE, CAPITAL_STATE_INELIGIBLE } from '../../../../mocks/mock-data';
import { useEnhancedCapitalState } from './useEnhancedCapitalState';

vi.mock('@integration-components/core/vue', () => ({ useConfigContext: vi.fn(), useCoreContext: vi.fn() }));
vi.mock('@integration-components/composables-vue', async () => ({
    ...(await import('@integration-components/composables-vue/useAsyncRequest')),
}));

type Accounts = ReturnType<typeof useConfigContext>['accounts'];

const mountEnhancedCapitalState = (accounts: Accounts, getCapitalState: ReturnType<typeof vi.fn>) => {
    const config = reactive({ accounts, endpoints: { getCapitalState } });
    vi.mocked(useConfigContext).mockReturnValue(config as unknown as ReturnType<typeof useConfigContext>);
    vi.mocked(useCoreContext).mockReturnValue({ getCdnConfig: undefined } as unknown as ReturnType<typeof useCoreContext>);
    let result!: ReturnType<typeof useEnhancedCapitalState>;
    const app = createApp({
        setup() {
            result = useEnhancedCapitalState(true);
            return () => null;
        },
    });
    app.mount(document.createElement('div'));
    return { app, config, getResult: () => result };
};

describe('useEnhancedCapitalState account keys', () => {
    it('waits for the session account key before fetching the capital state', async () => {
        const getCapitalState = vi.fn().mockResolvedValue(CAPITAL_STATE_ACTIVE);
        const { app, config, getResult } = mountEnhancedCapitalState(undefined, getCapitalState);
        try {
            expect(getCapitalState).not.toHaveBeenCalled();
            config.accounts = [{ accountType: 'BalanceAccount', accountKey: 'session-balance-key' }];
            await vi.waitFor(() => expect(getCapitalState).toHaveBeenCalledOnce());
            expect(getCapitalState.mock.lastCall?.[1]).toEqual({ path: { accountKey: 'session-balance-key' } });
            await vi.waitFor(() => expect(getResult().capitalState.value).toBeDefined());
        } finally {
            app.unmount();
        }
    });

    it('aborts the previous request, clears stale state and refetches when the account key changes', async () => {
        const firstRequest = createDeferred<typeof CAPITAL_STATE_ACTIVE>();
        const getCapitalState = vi.fn().mockReturnValueOnce(firstRequest.promise).mockResolvedValueOnce(CAPITAL_STATE_INELIGIBLE);
        const { app, config, getResult } = mountEnhancedCapitalState(
            [
                { accountType: 'BalanceAccount', accountKey: 'unselected-balance-key' },
                { accountType: 'BalanceAccountHolder', accountKey: 'first-holder-key' },
            ],
            getCapitalState
        );
        try {
            await vi.waitFor(() => expect(getCapitalState).toHaveBeenCalledOnce());
            expect(getCapitalState.mock.lastCall?.[1]).toEqual({ path: { accountKey: 'first-holder-key' } });
            const firstSignal: AbortSignal = getCapitalState.mock.lastCall?.[0]?.signal;

            config.accounts = [{ accountType: 'BalanceAccountHolder', accountKey: 'next-holder-key' }];
            await vi.waitFor(() => expect(getCapitalState).toHaveBeenCalledTimes(2));
            expect(firstSignal.aborted).toBe(true);
            expect(getCapitalState.mock.lastCall?.[1]).toEqual({ path: { accountKey: 'next-holder-key' } });
            await vi.waitFor(() => expect(getResult().capitalState.value?.dynamicOfferConfig).toBeUndefined());
            const nextState = getResult().capitalState.value;

            firstRequest.resolve(CAPITAL_STATE_ACTIVE);
            await firstRequest.promise;
            expect(getResult().capitalState.value).toBe(nextState);
        } finally {
            app.unmount();
        }
    });
});
