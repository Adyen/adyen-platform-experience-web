import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { effectScope, nextTick, ref, type EffectScope } from 'vue';
import { createDeferred } from '@integration-components/utils';
import type { IPaymentLinkTheme } from '@integration-components/types';
import { useStoreTheme } from './useStoreTheme';

const getPayByLinkTheme = vi.fn();

vi.mock('@integration-components/core/vue', () => ({
    useConfigContext: () => ({ endpoints: { getPayByLinkTheme } }),
}));

const STORE_A = 'STORE_A';
const STORE_B = 'STORE_B';
const RESPONSE_A = { brandName: 'Store A', logoUrl: 'https://store-a.example.com/logo.jpg' };
const RESPONSE_B = { brandName: 'Store B', fullWidthLogoUrl: 'https://store-b.example.com/full-width-logo.jpg' };
const THEME_A = { brandName: RESPONSE_A.brandName, logo: RESPONSE_A.logoUrl };
const THEME_B = { brandName: RESPONSE_B.brandName, fullWidthLogo: RESPONSE_B.fullWidthLogoUrl };

describe('useStoreTheme', () => {
    let scope: EffectScope;
    let requests: { storeId: string; response: ReturnType<typeof createDeferred<IPaymentLinkTheme>> }[];

    beforeEach(() => {
        scope = effectScope();
        requests = [];
        getPayByLinkTheme.mockReset();
        getPayByLinkTheme.mockImplementation((_request: unknown, { path }: { path: { storeId: string } }) => {
            const response = createDeferred<IPaymentLinkTheme>();
            requests.push({ storeId: path.storeId, response });
            return response.promise;
        });
    });

    afterEach(() => scope.stop());

    const setup = () => {
        const selectedStore = ref<string | undefined>(STORE_A);
        const enabled = ref(true);
        const result = scope.run(() => useStoreTheme(selectedStore, enabled))!;
        return { ...result, selectedStore, enabled };
    };

    const settle = async (index: number, outcome: { data: IPaymentLinkTheme } | { error: Error }) => {
        const { response } = requests[index]!;
        if ('error' in outcome) response.reject(outcome.error);
        else response.resolve(outcome.data);
        await new Promise(resolve => setTimeout(resolve));
    };

    const requestedStores = () => requests.map(({ storeId }) => storeId);

    test('fetches the theme of the selected store', async () => {
        const { error, isFetching, theme } = setup();

        expect(requestedStores()).toEqual([STORE_A]);
        expect(isFetching.value).toBe(true);
        expect(theme.value).toEqual({});

        await settle(0, { data: RESPONSE_A });

        expect(isFetching.value).toBe(false);
        expect(theme.value).toEqual(THEME_A);
        expect(error.value).toBeUndefined();
    });

    test('exposes the error when the request of the selected store fails', async () => {
        const { error, isFetching, theme } = setup();
        const failure = new Error('Store A failed');

        await settle(0, { error: failure });

        expect(isFetching.value).toBe(false);
        expect(error.value).toBe(failure);
        expect(theme.value).toEqual({});
    });

    test('keeps the theme of the selected store when the previous store responds last', async () => {
        const { isFetching, selectedStore, theme } = setup();
        selectedStore.value = STORE_B;
        await nextTick();
        expect(requestedStores()).toEqual([STORE_A, STORE_B]);

        await settle(1, { data: RESPONSE_B });
        await settle(0, { data: RESPONSE_A });

        expect(theme.value).toEqual(THEME_B);
        expect(isFetching.value).toBe(false);
    });

    test('keeps loading when the previous store responds before the selected store', async () => {
        const { isFetching, selectedStore, theme } = setup();
        selectedStore.value = STORE_B;
        await nextTick();

        await settle(0, { data: RESPONSE_A });

        expect(isFetching.value).toBe(true);
        expect(theme.value).toEqual({});

        await settle(1, { data: RESPONSE_B });

        expect(isFetching.value).toBe(false);
        expect(theme.value).toEqual(THEME_B);
    });

    test('ignores a late failure of the previous store', async () => {
        const { error, isFetching, selectedStore, theme } = setup();
        selectedStore.value = STORE_B;
        await nextTick();

        await settle(0, { error: new Error('Store A failed') });

        expect(error.value).toBeUndefined();
        expect(isFetching.value).toBe(true);

        await settle(1, { data: RESPONSE_B });

        expect(error.value).toBeUndefined();
        expect(theme.value).toEqual(THEME_B);
    });

    test('does not expose the theme of the previous store while loading the selected store or after it fails', async () => {
        const { error, isFetching, selectedStore, theme } = setup();
        await settle(0, { data: RESPONSE_A });
        selectedStore.value = STORE_B;
        await nextTick();

        expect(isFetching.value).toBe(true);
        expect(theme.value).toEqual({});

        const failure = new Error('Store B failed');
        await settle(1, { error: failure });

        expect(isFetching.value).toBe(false);
        expect(error.value).toBe(failure);
        expect(theme.value).toEqual({});
    });

    test.each([
        { outcome: 'response', settled: { data: RESPONSE_A } },
        { outcome: 'failure', settled: { error: new Error('Store A failed') } },
    ])('stops loading and ignores a late $outcome when disabled during a request', async ({ settled }) => {
        const { enabled, error, isFetching, theme } = setup();
        enabled.value = false;
        await nextTick();

        expect(isFetching.value).toBe(false);

        await settle(0, settled);

        expect(isFetching.value).toBe(false);
        expect(theme.value).toEqual({});
        expect(error.value).toBeUndefined();
    });

    test('stops loading and ignores the late response when the store is cleared during a request', async () => {
        const { isFetching, selectedStore, theme } = setup();
        selectedStore.value = undefined;
        await nextTick();

        expect(isFetching.value).toBe(false);

        await settle(0, { data: RESPONSE_A });

        expect(requestedStores()).toEqual([STORE_A]);
        expect(isFetching.value).toBe(false);
        expect(theme.value).toEqual({});
    });

    describe.each([
        { change: 'the section is disabled', disable: true },
        { change: 'the store is cleared', disable: false },
    ])('when $change after a request', ({ disable }) => {
        test('clears the error of a failed request', async () => {
            const { enabled, error, selectedStore, theme } = setup();
            const failure = new Error('Store A failed');
            await settle(0, { error: failure });
            expect(error.value).toBe(failure);

            if (disable) enabled.value = false;
            else selectedStore.value = undefined;
            await nextTick();

            expect(error.value).toBeUndefined();
            expect(theme.value).toEqual({});
        });

        test('clears the loaded theme and fetches again once available', async () => {
            const { enabled, isFetching, selectedStore, theme } = setup();
            await settle(0, { data: RESPONSE_A });
            expect(theme.value).toEqual(THEME_A);

            if (disable) enabled.value = false;
            else selectedStore.value = undefined;
            await nextTick();

            expect(theme.value).toEqual({});
            expect(isFetching.value).toBe(false);

            enabled.value = true;
            selectedStore.value = STORE_A;
            await nextTick();
            expect(requestedStores()).toEqual([STORE_A, STORE_A]);

            await settle(1, { data: RESPONSE_A });
            expect(theme.value).toEqual(THEME_A);
        });
    });

    test('fetches again when enabled after being disabled during a request', async () => {
        const { enabled, isFetching, theme } = setup();
        enabled.value = false;
        await nextTick();
        enabled.value = true;
        await nextTick();

        expect(requestedStores()).toEqual([STORE_A, STORE_A]);
        expect(isFetching.value).toBe(true);

        await settle(0, { data: RESPONSE_B });
        expect(isFetching.value).toBe(true);

        await settle(1, { data: RESPONSE_A });
        expect(isFetching.value).toBe(false);
        expect(theme.value).toEqual(THEME_A);
    });
});
