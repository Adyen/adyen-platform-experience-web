import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { effectScope, nextTick, ref, type EffectScope } from 'vue';
import { createDeferred } from '@integration-components/utils';
import type { IPaymentLinkTermsAndConditions } from '@integration-components/types';
import { useStoreTermsAndConditions } from './useStoreTermsAndConditions';

const getPayByLinkSettings = vi.fn();

vi.mock('@integration-components/core/vue', () => ({
    useConfigContext: () => ({ endpoints: { getPayByLinkSettings } }),
}));

const STORE_A = 'STORE_A';
const STORE_B = 'STORE_B';
const NO_TERMS = { termsOfServiceUrl: '' };
const TERMS_A = { termsOfServiceUrl: 'https://store-a.example.com/terms' };
const TERMS_B = { termsOfServiceUrl: 'https://store-b.example.com/terms' };

describe('useStoreTermsAndConditions', () => {
    let scope: EffectScope;
    let requests: { storeId: string; response: ReturnType<typeof createDeferred<IPaymentLinkTermsAndConditions>> }[];

    beforeEach(() => {
        scope = effectScope();
        requests = [];
        getPayByLinkSettings.mockReset();
        getPayByLinkSettings.mockImplementation((_request: unknown, { path }: { path: { storeId: string } }) => {
            const response = createDeferred<IPaymentLinkTermsAndConditions>();
            requests.push({ storeId: path.storeId, response });
            return response.promise;
        });
    });

    afterEach(() => scope.stop());

    const setup = () => {
        const selectedStore = ref<string | undefined>(STORE_A);
        const enabled = ref(true);
        const result = scope.run(() => useStoreTermsAndConditions(selectedStore, enabled))!;
        return { ...result, selectedStore, enabled };
    };

    const settle = async (index: number, outcome: { data: IPaymentLinkTermsAndConditions } | { error: Error }) => {
        const { response } = requests[index]!;
        if ('error' in outcome) response.reject(outcome.error);
        else response.resolve(outcome.data);
        await new Promise(resolve => setTimeout(resolve));
    };

    const requestedStores = () => requests.map(({ storeId }) => storeId);

    test('fetches the terms of the selected store', async () => {
        const { data, error, isFetching } = setup();

        expect(requestedStores()).toEqual([STORE_A]);
        expect(isFetching.value).toBe(true);
        expect(data.value).toEqual(NO_TERMS);

        await settle(0, { data: TERMS_A });

        expect(isFetching.value).toBe(false);
        expect(data.value).toEqual(TERMS_A);
        expect(error.value).toBeUndefined();
    });

    test('exposes the error when the request of the selected store fails', async () => {
        const { data, error, isFetching } = setup();
        const failure = new Error('Store A failed');

        await settle(0, { error: failure });

        expect(isFetching.value).toBe(false);
        expect(error.value).toBe(failure);
        expect(data.value).toEqual(NO_TERMS);
    });

    test('keeps the terms of the selected store when the previous store responds last', async () => {
        const { data, isFetching, selectedStore } = setup();
        selectedStore.value = STORE_B;
        await nextTick();
        expect(requestedStores()).toEqual([STORE_A, STORE_B]);

        await settle(1, { data: TERMS_B });
        await settle(0, { data: TERMS_A });

        expect(data.value).toEqual(TERMS_B);
        expect(isFetching.value).toBe(false);
    });

    test('keeps loading when the previous store responds before the selected store', async () => {
        const { data, isFetching, selectedStore } = setup();
        selectedStore.value = STORE_B;
        await nextTick();

        await settle(0, { data: TERMS_A });

        expect(isFetching.value).toBe(true);
        expect(data.value).toEqual(NO_TERMS);

        await settle(1, { data: TERMS_B });

        expect(isFetching.value).toBe(false);
        expect(data.value).toEqual(TERMS_B);
    });

    test('ignores a late failure of the previous store', async () => {
        const { data, error, isFetching, selectedStore } = setup();
        selectedStore.value = STORE_B;
        await nextTick();

        await settle(0, { error: new Error('Store A failed') });

        expect(error.value).toBeUndefined();
        expect(isFetching.value).toBe(true);

        await settle(1, { data: TERMS_B });

        expect(error.value).toBeUndefined();
        expect(data.value).toEqual(TERMS_B);
    });

    test('does not expose the terms of the previous store while loading the selected store or after it fails', async () => {
        const { data, error, isFetching, selectedStore } = setup();
        await settle(0, { data: TERMS_A });
        selectedStore.value = STORE_B;
        await nextTick();

        expect(isFetching.value).toBe(true);
        expect(data.value).toEqual(NO_TERMS);

        const failure = new Error('Store B failed');
        await settle(1, { error: failure });

        expect(isFetching.value).toBe(false);
        expect(error.value).toBe(failure);
        expect(data.value).toEqual(NO_TERMS);
    });

    test.each([
        { outcome: 'response', settled: { data: TERMS_A } },
        { outcome: 'failure', settled: { error: new Error('Store A failed') } },
    ])('stops loading and ignores a late $outcome when disabled during a request', async ({ settled }) => {
        const { data, enabled, error, isFetching } = setup();
        enabled.value = false;
        await nextTick();

        expect(isFetching.value).toBe(false);

        await settle(0, settled);

        expect(isFetching.value).toBe(false);
        expect(data.value).toEqual(NO_TERMS);
        expect(error.value).toBeUndefined();
    });

    test('stops loading and ignores the late response when the store is cleared during a request', async () => {
        const { data, isFetching, selectedStore } = setup();
        selectedStore.value = undefined;
        await nextTick();

        expect(isFetching.value).toBe(false);

        await settle(0, { data: TERMS_A });

        expect(requestedStores()).toEqual([STORE_A]);
        expect(isFetching.value).toBe(false);
        expect(data.value).toEqual(NO_TERMS);
    });

    describe.each([
        { change: 'the section is disabled', disable: true },
        { change: 'the store is cleared', disable: false },
    ])('when $change after a request', ({ disable }) => {
        test('clears the error of a failed request', async () => {
            const { data, enabled, error, selectedStore } = setup();
            const failure = new Error('Store A failed');
            await settle(0, { error: failure });
            expect(error.value).toBe(failure);

            if (disable) enabled.value = false;
            else selectedStore.value = undefined;
            await nextTick();

            expect(error.value).toBeUndefined();
            expect(data.value).toEqual(NO_TERMS);
        });

        test('clears the loaded terms and fetches again once available', async () => {
            const { data, enabled, isFetching, selectedStore } = setup();
            await settle(0, { data: TERMS_A });
            expect(data.value).toEqual(TERMS_A);

            if (disable) enabled.value = false;
            else selectedStore.value = undefined;
            await nextTick();

            expect(data.value).toEqual(NO_TERMS);
            expect(isFetching.value).toBe(false);

            enabled.value = true;
            selectedStore.value = STORE_A;
            await nextTick();
            expect(requestedStores()).toEqual([STORE_A, STORE_A]);

            await settle(1, { data: TERMS_A });
            expect(data.value).toEqual(TERMS_A);
        });
    });

    test('fetches again when enabled after being disabled during a request', async () => {
        const { data, enabled, isFetching } = setup();
        enabled.value = false;
        await nextTick();
        enabled.value = true;
        await nextTick();

        expect(requestedStores()).toEqual([STORE_A, STORE_A]);
        expect(isFetching.value).toBe(true);

        await settle(0, { data: TERMS_B });
        expect(isFetching.value).toBe(true);

        await settle(1, { data: TERMS_A });
        expect(isFetching.value).toBe(false);
        expect(data.value).toEqual(TERMS_A);
    });
});
