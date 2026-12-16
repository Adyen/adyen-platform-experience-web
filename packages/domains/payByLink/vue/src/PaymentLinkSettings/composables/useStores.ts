import { computed, ref, watch } from 'vue';
import { isFunction } from '@integration-components/utils';
import { useAbortController } from '@integration-components/composables-vue/useAbortController';
import { useSessionAccountKey } from '@integration-components/composables-vue/useSessionAccountKey';
import { useConfigContext } from '@integration-components/core/vue';
import type { AdyenPlatformExperienceError } from '@integration-components/core';
import type { IPaymentLinkStore } from '@integration-components/types';
import type { StoreIds } from '@integration-components/payByLink/domain';
import type { StoreItem } from '../types';

const mapStore = (store: IPaymentLinkStore): StoreItem => ({
    id: store.storeId || '',
    name: store.storeCode || '',
    storeCode: store.storeCode || '',
    description: store.description || '',
});

export function useStores(storeIds?: StoreIds, preselect = true) {
    const config = useConfigContext();
    const sessionAccountKey = useSessionAccountKey();
    const { abort, createSignal } = useAbortController();
    const getPayByLinkStores = computed(() => config.endpoints.getPayByLinkStores);

    const selectedStore = ref<string | undefined>(undefined);
    const rawStores = ref<IPaymentLinkStore[] | undefined>(undefined);
    const isFetching = ref(false);
    const error = ref<AdyenPlatformExperienceError | undefined>(undefined);

    async function run() {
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
            if (!signal.aborted) rawStores.value = response?.data ?? [];
        } catch (e) {
            if (!signal.aborted) error.value = e as AdyenPlatformExperienceError;
        } finally {
            if (!signal.aborted) isFetching.value = false;
        }
    }

    watch(
        [getPayByLinkStores, sessionAccountKey],
        ([, accountKey], [, previousAccountKey]) => {
            if (accountKey !== previousAccountKey) {
                rawStores.value = undefined;
                selectedStore.value = undefined;
                error.value = undefined;
            }
            void run();
        },
        { immediate: true }
    );

    const filteredStores = computed<StoreItem[] | undefined>(() =>
        rawStores.value
            ?.filter(store => {
                if (!store.storeId) return false;
                return !storeIds || (typeof storeIds === 'string' ? store.storeId === storeIds : storeIds.includes(store.storeId));
            })
            .map(mapStore)
    );

    const allStores = computed<StoreItem[] | undefined>(() => rawStores.value?.map(mapStore));

    function setSelectedStore(id: string | undefined) {
        selectedStore.value = id;
    }

    watch(
        filteredStores,
        stores => {
            if (!selectedStore.value && stores && stores.length > 0 && preselect) {
                setSelectedStore(stores[0]?.id);
            }
        },
        { immediate: true }
    );

    return { filteredStores, selectedStore, setSelectedStore, isFetching, error, allStores };
}

export default useStores;
