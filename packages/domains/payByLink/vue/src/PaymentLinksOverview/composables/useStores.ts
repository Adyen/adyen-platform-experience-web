import { ref, computed, watch } from 'vue';
import { isFunction } from '@integration-components/utils';
import { useAbortController } from '@integration-components/composables-vue/useAbortController';
import { useSessionAccountKey } from '@integration-components/composables-vue/useSessionAccountKey';
import { useConfigContext } from '@integration-components/core/vue';
import type { StoreData, StoreIds } from '../../../../domain/src';
import { toError } from '../utils/error';

/**
 * Fetches the merchant's Pay by Link
 * stores once, then derives the `storeIds`-filtered subset alongside the unfiltered full list.
 */
export function useStores(storeIds?: () => StoreIds | undefined) {
    const config = useConfigContext();
    const sessionAccountKey = useSessionAccountKey();
    const { abort, createSignal } = useAbortController();

    const getPayByLinkStores = computed(() => config.endpoints.getPayByLinkStores);
    const allStores = ref<StoreData[] | undefined>(undefined);
    const isFetching = ref(false);
    const error = ref<Error | undefined>(undefined);

    async function fetchStores() {
        const fn = getPayByLinkStores.value;
        const accountKey = sessionAccountKey.value;
        abort();
        isFetching.value = false;
        if (!isFunction(fn) || !accountKey) return;
        const signal = createSignal();

        isFetching.value = true;
        error.value = undefined;

        try {
            const response = await fn({ signal }, { path: { accountKey } });
            if (signal.aborted) return;
            allStores.value = response?.data?.map(store => ({
                id: store.storeId || '',
                name: store.storeCode || '',
                storeCode: store.storeCode || '',
                description: store.description || '',
            }));
        } catch (e) {
            if (!signal.aborted) error.value = toError(e);
        } finally {
            if (!signal.aborted) isFetching.value = false;
        }
    }

    watch(
        [getPayByLinkStores, sessionAccountKey],
        ([, accountKey], [, previousAccountKey]) => {
            if (accountKey !== previousAccountKey) {
                allStores.value = undefined;
                error.value = undefined;
            }
            void fetchStores();
        },
        { immediate: true }
    );

    const filteredStores = computed<StoreData[] | undefined>(() => {
        const ids = storeIds?.();
        return allStores.value?.filter(store => {
            if (!store.id) return false;
            return !ids || (typeof ids === 'string' ? store.id === ids : ids.includes(store.id));
        });
    });

    return { allStores, filteredStores, isFetching, error } as const;
}

export default useStores;
