import { computed, ref, watch, type Ref } from 'vue';
import { isFunction } from '@integration-components/utils';
import { useAbortController } from '@integration-components/composables-vue/useAbortController';
import { useSessionAccountKey } from '@integration-components/composables-vue/useSessionAccountKey';
import { useConfigContext } from '@integration-components/core/vue';
import type { AdyenPlatformExperienceError } from '@integration-components/core';
import type { IPaymentLinkTermsAndConditions } from '@integration-components/types';

export function useStoreTermsAndConditions(selectedStore: Ref<string | undefined>, enabled: Ref<boolean>) {
    const config = useConfigContext();
    const sessionAccountKey = useSessionAccountKey();
    const { abort, createSignal } = useAbortController();
    const getPayByLinkSettings = computed(() => config.endpoints.getPayByLinkSettings);

    const raw = ref<IPaymentLinkTermsAndConditions | undefined>(undefined);
    const isFetching = ref(false);
    const error = ref<AdyenPlatformExperienceError | undefined>(undefined);

    async function run() {
        const fn = getPayByLinkSettings.value;
        const store = selectedStore.value;
        const accountKey = sessionAccountKey.value;
        abort();
        isFetching.value = false;
        if (!isFunction(fn) || !enabled.value || !store || !accountKey) return;
        const signal = createSignal();

        isFetching.value = true;
        error.value = undefined;
        try {
            const response = await fn({ signal }, { path: { accountKey, storeId: store } });
            if (!signal.aborted) raw.value = response;
        } catch (e) {
            if (!signal.aborted) error.value = e as AdyenPlatformExperienceError;
        } finally {
            if (!signal.aborted) isFetching.value = false;
        }
    }

    watch(
        [selectedStore, enabled, sessionAccountKey],
        ([store, , accountKey], [previousStore, , previousAccountKey]) => {
            if (store !== previousStore || accountKey !== previousAccountKey) {
                raw.value = undefined;
                error.value = undefined;
            }
            void run();
        },
        { immediate: true }
    );

    const data = computed<IPaymentLinkTermsAndConditions>(() => {
        if ((!raw.value || !raw.value.termsOfServiceUrl) && !isFetching.value && !error.value) return { termsOfServiceUrl: '' };
        return raw.value ?? { termsOfServiceUrl: '' };
    });

    return { data, isFetching, error };
}

export default useStoreTermsAndConditions;
