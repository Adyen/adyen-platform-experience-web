import { onUnmounted, ref, watch, type Ref } from 'vue';
import { useAbortController } from '@integration-components/composables-vue';
import { useConfigContext } from '@integration-components/core/vue';
import { isFunction, isUndefined } from '@integration-components/utils';
import type { EndpointHttpCallables } from '@integration-components/core';
import { menuItem } from '../constants';
import { isThemePayload } from '@integration-components/payByLink/domain';
import { getThemePayload } from '../utils/getThemePayload';
import type { PaymentLinkSettingsData, PaymentLinkSettingsItem, PaymentLinkSettingsPayload } from '../types';

type UpdatePayByLinkThemeRequest = Parameters<EndpointHttpCallables<'updatePayByLinkTheme'>>[0];
type SavePayByLinkSettingsRequest = Parameters<EndpointHttpCallables<'savePayByLinkSettings'>>[0];

export interface UseSaveActionParams {
    selectedStore: Ref<string | undefined>;
    payload: Ref<PaymentLinkSettingsPayload>;
    activeMenuItem: Ref<PaymentLinkSettingsItem | null>;
    getIsValid: () => boolean;
    setIsSaving: (value: boolean) => void;
    setIsSaveError: (value: boolean) => void;
    setIsSaveSuccess: (value: boolean) => void;
    setSaveActionCalled: (value: boolean) => void;
    setSavedData: (data: PaymentLinkSettingsData) => void;
    setPayload: (payload: PaymentLinkSettingsPayload) => void;
    navigateBack?: () => void;
}

export function useSaveAction({
    selectedStore,
    payload,
    activeMenuItem,
    getIsValid,
    setIsSaving,
    setIsSaveError,
    setIsSaveSuccess,
    setSaveActionCalled,
    setSavedData,
    setPayload,
    navigateBack,
}: UseSaveActionParams) {
    const { updatePayByLinkTheme, savePayByLinkSettings } = useConfigContext().endpoints;
    const { abort, createSignal } = useAbortController();
    const navigationTimeout = ref<ReturnType<typeof setTimeout>>();

    // Ignore the reply of a save once its form is no longer shown. The signal is not sent, so the save itself still completes.
    watch([activeMenuItem, selectedStore], () => {
        abort();
        clearTimeout(navigationTimeout.value);
    });

    onUnmounted(() => {
        if (navigationTimeout.value) clearTimeout(navigationTimeout.value);
    });

    const onSaveComplete = () => {
        if (navigateBack && isFunction(navigateBack)) {
            navigationTimeout.value = setTimeout(() => navigateBack(), 500);
        } else {
            setIsSaving(false);
        }
    };

    async function onSaveTheme() {
        const store = selectedStore.value;
        const currentPayload = payload.value;
        if (!store || isUndefined(currentPayload) || !getIsValid() || !isThemePayload(currentPayload)) return;
        if (!isFunction(updatePayByLinkTheme)) return;

        const signal = createSignal();
        setIsSaving(true);
        try {
            const data = await updatePayByLinkTheme(
                { contentType: 'multipart/form-data', body: currentPayload as unknown as UpdatePayByLinkThemeRequest['body'] },
                { path: { storeId: store } }
            );
            if (signal.aborted) return;
            const themeData = { brandName: data?.brandName, logo: data?.logoUrl, fullWidthLogo: data?.fullWidthLogoUrl };
            setSavedData(themeData);
            setPayload(getThemePayload(themeData));
            setIsSaveError(false);
            setIsSaveSuccess(true);
            setIsSaving(false);
        } catch {
            if (signal.aborted) return;
            setIsSaveError(true);
            setIsSaveSuccess(false);
            setIsSaving(false);
        }
    }

    async function onSaveTermsAndConditions() {
        const store = selectedStore.value;
        const currentPayload = payload.value;
        if (!store || isUndefined(currentPayload) || !getIsValid() || isThemePayload(currentPayload)) return;
        if (!isFunction(savePayByLinkSettings)) return;

        const signal = createSignal();
        setIsSaving(true);
        try {
            const data = await savePayByLinkSettings(
                { contentType: 'application/json', body: currentPayload as unknown as SavePayByLinkSettingsRequest['body'] },
                { path: { storeId: store } }
            );
            if (signal.aborted) return;
            const savedData = !data || !data.termsOfServiceUrl ? { termsOfServiceUrl: '' } : data;
            setSavedData(savedData);
            setPayload(savedData);
            setIsSaveError(false);
            setIsSaveSuccess(true);
            onSaveComplete();
        } catch {
            if (signal.aborted) return;
            setIsSaveError(true);
            setIsSaveSuccess(false);
            setIsSaving(false);
        }
    }

    function onSave() {
        const item = activeMenuItem.value;
        if (!item) return;
        setSaveActionCalled(true);
        if (item === menuItem.theme) return onSaveTheme();
        if (item === menuItem.termsAndConditions) return onSaveTermsAndConditions();
    }

    return { onSave };
}

export default useSaveAction;
