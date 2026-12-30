// @vitest-environment jsdom
import { createApp, reactive } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import { useConfigContext } from '@integration-components/core/vue';
import { createDeferred } from '@integration-components/utils';
import type { IGrant, IOffer } from '@integration-components/types';
import { useCreateOffer } from './useCreateOffer';
import { useRequestFunds } from './useRequestFunds';

vi.mock('@integration-components/core/vue', () => ({ useConfigContext: vi.fn() }));
vi.mock('@integration-components/composables-vue', async () => ({
    ...(await import('@integration-components/composables-vue/useAsyncRequest')),
}));

const OFFER = {
    id: 'offer-id',
    grantAmount: { value: 100000, currency: 'EUR' },
    feesAmount: { value: 1000, currency: 'EUR' },
    totalAmount: { value: 101000, currency: 'EUR' },
    thresholdAmount: { value: 1000, currency: 'EUR' },
    repaymentRate: 1000,
    expectedRepaymentPeriodDays: 120,
    maximumRepaymentPeriodDays: 540,
    contractType: 'loan',
} as unknown as IOffer;

const mount = <T>(endpoints: Record<string, unknown>, composable: () => T) => {
    const config = reactive({
        accounts: [{ accountType: 'BalanceAccountHolder', accountKey: 'first-holder-key' }] as ReturnType<typeof useConfigContext>['accounts'],
        endpoints,
    });
    vi.mocked(useConfigContext).mockReturnValue(config as unknown as ReturnType<typeof useConfigContext>);
    let result!: T;
    const app = createApp({
        setup() {
            result = composable();
            return () => null;
        },
    });
    app.mount(document.createElement('div'));
    return { app, config, result };
};

describe('useCreateOffer account keys', () => {
    it('creates the offer under the session account key', async () => {
        const createGrantOffer = vi.fn().mockResolvedValue(OFFER);
        const { app, result } = mount({ createGrantOffer }, useCreateOffer);
        try {
            await expect(result.createOffer(OFFER)).resolves.toEqual(OFFER);
            expect(createGrantOffer.mock.lastCall?.[1]).toEqual({ path: { accountKey: 'first-holder-key' } });
        } finally {
            app.unmount();
        }
    });

    it('does not create an offer without a session account key', async () => {
        const createGrantOffer = vi.fn();
        const { app, config, result } = mount({ createGrantOffer }, useCreateOffer);
        try {
            config.accounts = undefined;
            await expect(result.createOffer(OFFER)).resolves.toBeUndefined();
            expect(createGrantOffer).not.toHaveBeenCalled();
        } finally {
            app.unmount();
        }
    });

    it('drops an offer created for a previous account key', async () => {
        const request = createDeferred<IOffer>();
        const createGrantOffer = vi.fn().mockReturnValue(request.promise);
        const { app, config, result } = mount({ createGrantOffer }, useCreateOffer);
        try {
            const pending = result.createOffer(OFFER);
            const signal: AbortSignal = createGrantOffer.mock.lastCall?.[0]?.signal;
            config.accounts = [{ accountType: 'BalanceAccountHolder', accountKey: 'next-holder-key' }];
            await vi.waitFor(() => expect(signal.aborted).toBe(true));
            request.resolve(OFFER);
            await expect(pending).resolves.toBeUndefined();
            expect(result.isLoading.value).toBe(false);
        } finally {
            app.unmount();
        }
    });
});

describe('useRequestFunds account keys', () => {
    it('requests funds under the session account key', async () => {
        const grant = { id: 'grant-id' } as IGrant;
        const requestFunds = vi.fn().mockResolvedValue(grant);
        const { app, result } = mount({ requestFunds }, useRequestFunds);
        try {
            await expect(result.requestFunds('offer-id', 'renewed-grant-id')).resolves.toEqual(grant);
            expect(requestFunds.mock.lastCall?.[0]?.body).toEqual({ renewsGrantId: 'renewed-grant-id' });
            expect(requestFunds.mock.lastCall?.[1]).toEqual({ path: { accountKey: 'first-holder-key', grantOfferId: 'offer-id' } });
        } finally {
            app.unmount();
        }
    });

    it('drops a grant requested for a previous account key and clears its data', async () => {
        const request = createDeferred<IGrant>();
        const requestFunds = vi.fn().mockReturnValue(request.promise);
        const { app, config, result } = mount({ requestFunds }, useRequestFunds);
        try {
            const pending = result.requestFunds('offer-id');
            config.accounts = [{ accountType: 'BalanceAccountHolder', accountKey: 'next-holder-key' }];
            await vi.waitFor(() => expect(requestFunds.mock.lastCall?.[0]?.signal.aborted).toBe(true));
            request.resolve({ id: 'grant-id' } as IGrant);
            await expect(pending).resolves.toBeUndefined();
            expect(result.data.value).toBeUndefined();
        } finally {
            app.unmount();
        }
    });
});
