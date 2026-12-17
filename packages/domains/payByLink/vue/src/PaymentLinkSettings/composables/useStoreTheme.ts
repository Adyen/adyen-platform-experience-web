import { computed, ref, watch, type Ref } from 'vue';
import { isFunction } from '@integration-components/utils';
import { useAbortController } from '@integration-components/composables-vue/useAbortController';
import { useSessionAccountKey } from '@integration-components/composables-vue/useSessionAccountKey';
import { useConfigContext } from '@integration-components/core/vue';
import type { AdyenPlatformExperienceError } from '@integration-components/core';
import type { IPaymentLinkTheme } from '@integration-components/types';
import type { ThemeFormData } from '../types';

export function useStoreTheme(selectedStore: Ref<string | undefined>, enabled: Ref<boolean>) {
    const config = useConfigContext();
    const sessionAccountKey = useSessionAccountKey();
    const { abort, createSignal } = useAbortController();
    const getPayByLinkTheme = computed(() => config.endpoints.getPayByLinkTheme);

    const data = ref<IPaymentLinkTheme | undefined>(undefined);
    const isFetching = ref(false);
    const error = ref<AdyenPlatformExperienceError | undefined>(undefined);

    async function run() {
        const fn = getPayByLinkTheme.value;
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
            if (!signal.aborted) data.value = response;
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
                data.value = undefined;
                error.value = undefined;
            }
            void run();
        },
        { immediate: true }
    );

    const theme = computed<ThemeFormData>(() => {
        if (!data.value && !isFetching.value && !error.value) return {};
        return {
            ...(data.value?.brandName ? { brandName: data.value.brandName } : {}),
            ...(data.value?.logoUrl ? { logo: data.value.logoUrl } : {}),
            ...(data.value?.fullWidthLogoUrl ? { fullWidthLogo: data.value.fullWidthLogoUrl } : {}),
        };
    });

    return { theme, isFetching, error };
}

export default useStoreTheme;
