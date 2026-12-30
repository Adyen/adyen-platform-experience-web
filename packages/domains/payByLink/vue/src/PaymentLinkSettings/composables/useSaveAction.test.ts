// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createApp, ref, type App } from 'vue';
import { useConfigContext } from '@integration-components/core/vue';
import type { PaymentLinkSettingsItem, PaymentLinkSettingsPayload } from '../types';
import { useSaveAction, type UseSaveActionParams } from './useSaveAction';

vi.mock('@integration-components/core/vue', () => ({
    useConfigContext: vi.fn(),
}));

describe('useSaveAction settings callbacks', () => {
    const updatePayByLinkTheme = vi.fn();
    const savePayByLinkSettings = vi.fn();
    const onSettingsSave = vi.fn();
    const onSettingsSaveError = vi.fn();
    let app: App | undefined;

    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(useConfigContext).mockReturnValue({
            endpoints: { updatePayByLinkTheme, savePayByLinkSettings },
        } as unknown as ReturnType<typeof useConfigContext>);
    });

    afterEach(() => app?.unmount());

    const setup = (activeMenuItem: PaymentLinkSettingsItem, payload: PaymentLinkSettingsPayload, overrides: Partial<UseSaveActionParams> = {}) => {
        let onSave!: ReturnType<typeof useSaveAction>['onSave'];
        app = createApp({
            setup() {
                ({ onSave } = useSaveAction({
                    selectedStore: ref('store-1'),
                    payload: ref(payload),
                    activeMenuItem: ref(activeMenuItem),
                    getIsValid: () => true,
                    setIsSaving: vi.fn(),
                    setIsSaveError: vi.fn(),
                    setIsSaveSuccess: vi.fn(),
                    setSaveActionCalled: vi.fn(),
                    setSavedData: vi.fn(),
                    setPayload: vi.fn(),
                    onSettingsSave,
                    onSettingsSaveError,
                    ...overrides,
                }));
                return () => null;
            },
        });
        app.mount(document.createElement('div'));
        return onSave;
    };

    const themePayload = () => {
        const body = new FormData();
        body.append('brandName', 'Brand');
        return body;
    };

    test('notifies the host after the theme is persisted', async () => {
        updatePayByLinkTheme.mockResolvedValue({ brandName: 'Brand' });
        await setup('theme', themePayload())();

        expect(onSettingsSave).toHaveBeenCalledWith({ storeId: 'store-1', settingsItem: 'theme' });
        expect(onSettingsSaveError).not.toHaveBeenCalled();
    });

    test('notifies the host after the terms and conditions are persisted', async () => {
        savePayByLinkSettings.mockResolvedValue({ termsOfServiceUrl: 'https://example.com/terms' });
        await setup('termsAndConditions', { termsOfServiceUrl: 'https://example.com/terms' })();

        expect(onSettingsSave).toHaveBeenCalledWith({ storeId: 'store-1', settingsItem: 'termsAndConditions' });
        expect(onSettingsSaveError).not.toHaveBeenCalled();
    });

    test('notifies the host before completing the terms and conditions save', async () => {
        savePayByLinkSettings.mockResolvedValue({ termsOfServiceUrl: 'https://example.com/terms' });
        const setIsSaving = vi.fn();
        await setup('termsAndConditions', { termsOfServiceUrl: 'https://example.com/terms' }, { setIsSaving })();

        expect(setIsSaving).toHaveBeenLastCalledWith(false);
        expect(onSettingsSave.mock.invocationCallOrder[0]).toBeLessThan(setIsSaving.mock.invocationCallOrder.at(-1)!);
    });

    test.each<[PaymentLinkSettingsItem, () => PaymentLinkSettingsPayload]>([
        ['theme', themePayload],
        ['termsAndConditions', () => ({ termsOfServiceUrl: 'https://example.com/terms' })],
    ])('notifies the host when saving %s fails', async (settingsItem, payload) => {
        const error = new Error('save failed');
        updatePayByLinkTheme.mockRejectedValue(error);
        savePayByLinkSettings.mockRejectedValue(error);
        const setIsSaveError = vi.fn();
        await setup(settingsItem, payload(), { setIsSaveError })();

        expect(onSettingsSaveError).toHaveBeenCalledWith({ storeId: 'store-1', settingsItem, error });
        expect(onSettingsSave).not.toHaveBeenCalled();
        expect(setIsSaveError).toHaveBeenLastCalledWith(true);
    });

    test('a throwing host callback does not turn a successful save into an error', async () => {
        savePayByLinkSettings.mockResolvedValue({ termsOfServiceUrl: 'https://example.com/terms' });
        onSettingsSave.mockImplementationOnce(() => {
            throw new Error('host failure');
        });
        const setIsSaveError = vi.fn();
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
        await setup('termsAndConditions', { termsOfServiceUrl: 'https://example.com/terms' }, { setIsSaveError })();

        expect(setIsSaveError).toHaveBeenLastCalledWith(false);
        expect(onSettingsSaveError).not.toHaveBeenCalled();
        consoleError.mockRestore();
    });
});
