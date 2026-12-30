// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createApp, type App } from 'vue';
import { useConfigContext } from '@integration-components/core/vue';
import { menuItem } from '../constants';
import type { MenuItemType, PaymentLinkSettingsItem } from '../types';
import { getThemePayload } from '../utils/getThemePayload';
import { providePaymentLinkSettings, type PaymentLinkSettingsContextValue } from './context';

vi.mock('@integration-components/core/vue', () => ({ useConfigContext: vi.fn() }));

vi.mock('@integration-components/composables-vue', async () => {
    const { ref } = await import('vue');
    const { useAbortController } = await import('@integration-components/composables-vue/useAbortController');
    return { useAbortController, containerQueries: { down: {} }, useResponsiveContainer: () => ref(false) };
});

const STORE_A = 'STORE_A';
const STORE_B = 'STORE_B';

type StoreRequest = { path: { storeId: string } };

const flushPromises = () => new Promise(resolve => setTimeout(resolve));

describe('providePaymentLinkSettings saving', () => {
    const updatePayByLinkTheme = vi.fn();
    const savePayByLinkSettings = vi.fn();
    let app: App | undefined;
    let context: PaymentLinkSettingsContextValue;
    let saves: PromiseWithResolvers<unknown>[];

    beforeEach(() => {
        vi.clearAllMocks();
        saves = [];
        const save = () => {
            const reply = Promise.withResolvers<unknown>();
            saves.push(reply);
            return reply.promise;
        };
        updatePayByLinkTheme.mockImplementation(save);
        savePayByLinkSettings.mockImplementation(save);
        vi.mocked(useConfigContext).mockReturnValue({
            endpoints: {
                getPayByLinkStores: async () => ({ data: [{ storeId: STORE_A }, { storeId: STORE_B }] }),
                getPayByLinkTheme: async (_: unknown, { path }: StoreRequest) => ({ brandName: `${path.storeId} loaded` }),
                getPayByLinkSettings: async (_: unknown, { path }: StoreRequest) => ({ termsOfServiceUrl: `${path.storeId} loaded` }),
                updatePayByLinkTheme,
                savePayByLinkSettings,
            },
        } as unknown as ReturnType<typeof useConfigContext>);
    });

    afterEach(() => {
        app?.unmount();
        app = undefined;
    });

    const mount = async (item: PaymentLinkSettingsItem, navigateBack?: () => void) => {
        app = createApp({
            setup() {
                context = providePaymentLinkSettings({ selectedMenuItems: [{ value: item, label: item } as MenuItemType], navigateBack });
                context.setIsValid(true);
                return () => null;
            },
        });
        app.mount(document.createElement('div'));
        await flushPromises();
        await selectStore(STORE_A);
    };

    const selectStore = async (store: string) => {
        context.setSelectedStore(store);
        await flushPromises();
    };

    const toValues = (payload: unknown) => (payload instanceof FormData ? Object.fromEntries(payload.entries()) : payload);
    const getPayload = () => toValues(context.payload.value);

    describe.each([
        { item: menuItem.theme, field: 'brandName', endpoint: updatePayByLinkTheme },
        { item: menuItem.termsAndConditions, field: 'termsOfServiceUrl', endpoint: savePayByLinkSettings },
    ])('$item', ({ item, field, endpoint }) => {
        const edit = (value: string) => {
            context.setPayload(item === menuItem.theme ? getThemePayload({ brandName: value }) : { termsOfServiceUrl: value });
        };

        const saveOnStoreAThenSelectStoreB = async () => {
            await mount(item);
            edit('A edited');
            context.onSave();
            await selectStore(STORE_B);
            edit('B edited');
        };

        test('should keep and save the values of the selected store when another store finishes saving', async () => {
            await saveOnStoreAThenSelectStoreB();
            saves[0]!.resolve({ [field]: 'A edited' });
            await flushPromises();

            expect(context.savedData.value).toEqual({ [field]: 'STORE_B loaded' });
            expect(getPayload()).toEqual({ [field]: 'B edited' });
            expect(context.isSaveSuccess.value).toBe(false);
            expect(context.isSaving.value).toBe(false);

            context.onSave();
            const [request, params] = endpoint.mock.lastCall!;
            expect(toValues(request.body)).toEqual({ [field]: 'B edited' });
            expect(params).toEqual({ path: { storeId: STORE_B } });
        });

        test('should not show the save error of another store', async () => {
            await saveOnStoreAThenSelectStoreB();
            saves[0]!.reject(new Error('Save failed'));
            await flushPromises();

            expect(context.isSaveError.value).toBe(false);
            expect(context.isSaving.value).toBe(false);
        });

        test.each(['resolve', 'reject'] as const)('should finish only its own save when another store replies with %s', async outcome => {
            await saveOnStoreAThenSelectStoreB();
            context.onSave();
            saves[0]![outcome]({ [field]: 'A edited' });
            await flushPromises();

            expect(context.isSaving.value).toBe(true);

            saves[1]!.resolve({ [field]: 'B edited' });
            await flushPromises();

            expect(context.isSaving.value).toBe(false);
            expect(context.isSaveSuccess.value).toBe(true);
            expect(context.isSaveError.value).toBe(false);
            expect(context.savedData.value).toEqual({ [field]: 'B edited' });
        });

        test('should keep newer edits after switching away and back before the save finishes', async () => {
            await saveOnStoreAThenSelectStoreB();
            await selectStore(STORE_A);
            edit('A edited again');
            saves[0]!.resolve({ [field]: 'A edited' });
            await flushPromises();

            expect(getPayload()).toEqual({ [field]: 'A edited again' });
            expect(context.isSaving.value).toBe(false);
        });

        test('should wait for the latest of two saves on the same store', async () => {
            await mount(item);
            edit('first');
            context.onSave();
            edit('second');
            context.onSave();
            saves[0]!.resolve({ [field]: 'first' });
            await flushPromises();

            expect(context.isSaving.value).toBe(true);
            expect(getPayload()).toEqual({ [field]: 'second' });

            saves[1]!.resolve({ [field]: 'second' });
            await flushPromises();

            expect(context.isSaving.value).toBe(false);
            expect(context.savedData.value).toEqual({ [field]: 'second' });
        });
    });

    test('should not apply a finished theme save to the terms and conditions form', async () => {
        await mount(menuItem.theme);
        context.setPayload(getThemePayload({ brandName: 'A edited' }));
        context.onSave();
        context.setSelectedMenuItem(menuItem.termsAndConditions);
        await flushPromises();
        saves[0]!.resolve({ brandName: 'A edited' });
        await flushPromises();

        expect(context.savedData.value).toEqual({ termsOfServiceUrl: 'STORE_A loaded' });
        expect(context.payload.value).toBeUndefined();
        expect(context.isSaveSuccess.value).toBe(false);
    });

    test('should not navigate back when the save finishes after unmount', async () => {
        const navigateBack = vi.fn();
        await mount(menuItem.termsAndConditions, navigateBack);
        context.setPayload({ termsOfServiceUrl: 'A edited' });
        context.onSave();
        app?.unmount();
        app = undefined;

        vi.useFakeTimers();
        try {
            saves[0]!.resolve({ termsOfServiceUrl: 'A edited' });
            await vi.advanceTimersByTimeAsync(1000);
        } finally {
            vi.useRealTimers();
        }

        expect(navigateBack).not.toHaveBeenCalled();
    });

    describe('navigating back after a terms and conditions save', () => {
        const navigateBack = vi.fn();

        afterEach(() => {
            vi.useRealTimers();
        });

        const saveTermsAndConditions = async (outcome: 'resolve' | 'reject' = 'resolve') => {
            await mount(menuItem.termsAndConditions, navigateBack);
            context.setPayload({ termsOfServiceUrl: 'A edited' });
            vi.useFakeTimers();
            context.onSave();
            saves[0]![outcome]({ termsOfServiceUrl: 'A edited' });
            await vi.advanceTimersByTimeAsync(200);
        };

        test('should navigate back once when nothing is switched', async () => {
            await saveTermsAndConditions();
            await vi.advanceTimersByTimeAsync(299);
            expect(navigateBack).not.toHaveBeenCalled();

            await vi.advanceTimersByTimeAsync(1000);
            expect(navigateBack).toHaveBeenCalledOnce();
        });

        test.each([
            { change: 'switching stores', act: () => context.setSelectedStore(STORE_B) },
            { change: 'switching settings items', act: () => context.setSelectedMenuItem(menuItem.theme) },
            { change: 'unmounting', act: () => app?.unmount() },
        ])('should not navigate back after $change', async ({ act }) => {
            await saveTermsAndConditions();
            act();
            await vi.advanceTimersByTimeAsync(1000);

            expect(navigateBack).not.toHaveBeenCalled();
        });

        test('should not navigate back after a failed save', async () => {
            await saveTermsAndConditions('reject');
            await vi.advanceTimersByTimeAsync(1000);

            expect(navigateBack).not.toHaveBeenCalled();
            expect(context.isSaveError.value).toBe(true);
        });
    });
});
