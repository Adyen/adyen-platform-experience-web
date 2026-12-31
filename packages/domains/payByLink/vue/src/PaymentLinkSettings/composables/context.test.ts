// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createApp, nextTick, watch, type App } from 'vue';
import { createDeferred } from '@integration-components/utils';
import { MENU_ITEMS, menuItem } from '../constants';
import type { PaymentLinkSettingsData } from '../types';
import { providePaymentLinkSettings, type PaymentLinkSettingsContextValue } from './context';

const endpoints = vi.hoisted(() => ({
    getPayByLinkStores: vi.fn(),
    getPayByLinkTheme: vi.fn(),
    getPayByLinkSettings: vi.fn(),
    updatePayByLinkTheme: vi.fn(),
    savePayByLinkSettings: vi.fn(),
}));

vi.mock('@adyen/bento-vue3', () => ({}));

vi.mock('@integration-components/core/vue', () => ({
    useConfigContext: () => ({ endpoints }),
    useCoreContext: vi.fn(),
}));

const STORE_A = 'STORE_A';
const STORE_B = 'STORE_B';

const SECTIONS = [
    {
        item: menuItem.termsAndConditions,
        otherItem: menuItem.theme,
        endpoint: endpoints.getPayByLinkSettings,
        response: (storeId: string) => ({ termsOfServiceUrl: `https://example.com/${storeId}` }),
        saved: (storeId: string) => ({ termsOfServiceUrl: `https://example.com/${storeId}` }),
        empty: { termsOfServiceUrl: '' },
    },
    {
        item: menuItem.theme,
        otherItem: menuItem.termsAndConditions,
        endpoint: endpoints.getPayByLinkTheme,
        response: (storeId: string) => ({ brandName: storeId }),
        saved: (storeId: string) => ({ brandName: storeId }),
        empty: {},
    },
];

describe.each(SECTIONS)('providePaymentLinkSettings switching stores in $item', ({ item, otherItem, endpoint, response, saved, empty }) => {
    let app: App;
    let context: PaymentLinkSettingsContextValue;
    let savedForStoreB: PaymentLinkSettingsData[];
    let requests: { storeId: string; response: ReturnType<typeof createDeferred> }[];

    const flush = () => new Promise(resolve => setTimeout(resolve));

    beforeEach(async () => {
        requests = [];
        savedForStoreB = [];
        vi.clearAllMocks();
        endpoints.getPayByLinkStores.mockResolvedValue({ data: [{ storeId: STORE_A }, { storeId: STORE_B }] });
        endpoints.getPayByLinkTheme.mockReturnValue(createDeferred().promise);
        endpoints.getPayByLinkSettings.mockReturnValue(createDeferred().promise);
        endpoint.mockImplementation((_request: unknown, { path }: { path: { storeId: string } }) => {
            const deferred = createDeferred();
            requests.push({ storeId: path.storeId, response: deferred });
            return deferred.promise;
        });

        app = createApp({
            setup() {
                context = providePaymentLinkSettings({ selectedMenuItems: [...MENU_ITEMS] });
                watch(
                    context.savedData,
                    data => {
                        if (context.selectedStore.value === STORE_B) savedForStoreB.push(data);
                    },
                    { flush: 'sync' }
                );
                return () => null;
            },
        });
        app.mount(document.createElement('div'));
        context.setSelectedMenuItem(item);
        await flush();
        expect(context.selectedStore.value).toBe(STORE_A);
        expect(requests.map(({ storeId }) => storeId)).toEqual([STORE_A]);
    });

    afterEach(() => app.unmount());

    test('never exposes the settings of the previous store when it responds late', async () => {
        context.setSelectedStore(STORE_B);
        await nextTick();

        requests[0]!.response.resolve(response(STORE_A));
        await flush();
        expect(context.savedData.value).toBeUndefined();
        expect(context.isLoadingContent.value).toBe(true);

        requests[1]!.response.resolve(response(STORE_B));
        await flush();

        expect(context.isLoadingContent.value).toBe(false);
        expect(context.savedData.value).toEqual(saved(STORE_B));
        expect(savedForStoreB).not.toContainEqual(saved(STORE_A));
    });

    test('never exposes the settings of the previous store when the selected store fails', async () => {
        requests[0]!.response.resolve(response(STORE_A));
        await flush();
        expect(context.savedData.value).toEqual(saved(STORE_A));

        context.setSelectedStore(STORE_B);
        await nextTick();
        requests[1]!.response.reject(new Error('Store B failed'));
        await flush();

        expect(context.isLoadingContent.value).toBe(false);
        expect(context.savedData.value).toEqual(empty);
        expect(savedForStoreB).not.toContainEqual(saved(STORE_A));
    });

    test('never exposes the settings of the previous store when returning to the section after switching stores', async () => {
        requests[0]!.response.resolve(response(STORE_A));
        await flush();

        context.setSelectedMenuItem(otherItem);
        await nextTick();
        context.setSelectedStore(STORE_B);
        await nextTick();
        context.setSelectedMenuItem(item);
        await nextTick();
        requests[1]!.response.resolve(response(STORE_B));
        await flush();

        expect(context.savedData.value).toEqual(saved(STORE_B));
        expect(savedForStoreB).not.toContainEqual(saved(STORE_A));
    });

    test('clears the error of a failed section when opening the other section', async () => {
        endpoints.getPayByLinkTheme.mockResolvedValue({});
        endpoints.getPayByLinkSettings.mockResolvedValue({ termsOfServiceUrl: '' });
        const sectionError = item === menuItem.theme ? context.themeError : context.termsAndConditionsError;
        const failure = new Error('Store A failed');
        requests[0]!.response.reject(failure);
        await flush();
        expect(sectionError.value).toBe(failure);

        context.setSelectedMenuItem(otherItem);
        await flush();

        expect(context.isLoadingContent.value).toBe(false);
        expect(context.themeError.value).toBeUndefined();
        expect(context.termsAndConditionsError.value).toBeUndefined();
    });

    test('stops loading the section left during its request', async () => {
        endpoints.getPayByLinkTheme.mockResolvedValue({});
        endpoints.getPayByLinkSettings.mockResolvedValue({ termsOfServiceUrl: '' });

        context.setSelectedMenuItem(otherItem);
        await flush();

        expect(context.isLoadingContent.value).toBe(false);
    });
});
