import { computed, ref, watch, type Ref } from 'vue';
import { EMPTY_OBJECT, isFunction } from '@integration-components/utils';
import { useConfigContext } from '@integration-components/core/vue';
import type { AdyenPlatformExperienceError } from '@integration-components/core';
import type { IPaymentLinkTermsAndConditions } from '@integration-components/types';

export function useStoreTermsAndConditions(selectedStore: Ref<string | undefined>, enabled: Ref<boolean>) {
    const config = useConfigContext();
    const getPayByLinkSettings = computed(() => config.endpoints.getPayByLinkSettings);

    const raw = ref<IPaymentLinkTermsAndConditions | undefined>(undefined);
    const isFetching = ref(false);
    const error = ref<AdyenPlatformExperienceError | undefined>(undefined);

    let latestRequestId = 0;

    async function run() {
        const requestId = ++latestRequestId;
        const fn = getPayByLinkSettings.value;
        const store = selectedStore.value;

        error.value = undefined;
        raw.value = undefined;
        if (!isFunction(fn) || !enabled.value || !store) {
            isFetching.value = false;
            return;
        }

        isFetching.value = true;
        try {
            const response = await fn(EMPTY_OBJECT, { path: { storeId: store } });
            if (requestId === latestRequestId) raw.value = response;
        } catch (e) {
            if (requestId === latestRequestId) error.value = e as AdyenPlatformExperienceError;
        } finally {
            if (requestId === latestRequestId) isFetching.value = false;
        }
    }

    watch([selectedStore, enabled], () => void run(), { immediate: true });

    const data = computed<IPaymentLinkTermsAndConditions>(() => {
        if ((!raw.value || !raw.value.termsOfServiceUrl) && !isFetching.value && !error.value) return { termsOfServiceUrl: '' };
        return raw.value ?? { termsOfServiceUrl: '' };
    });

    return { data, isFetching, error };
}

export default useStoreTermsAndConditions;
