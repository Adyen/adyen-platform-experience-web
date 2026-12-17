import { ref, computed, watch } from 'vue';
import { isFunction } from '@integration-components/utils';
import { useAbortController } from '@integration-components/composables-vue/useAbortController';
import { useSessionAccountKey } from '@integration-components/composables-vue/useSessionAccountKey';
import { useConfigContext } from '@integration-components/core/vue';
import type { IPaymentLinkFilters } from '@integration-components/types';
import { toError } from '../utils/error';

/**
 * Provides payment link filter options:
 * fetches the allowed link types and per-status-group statuses from the Pay by Link filters endpoint.
 */
export function usePaymentLinkFilterOptions() {
    const config = useConfigContext();
    const sessionAccountKey = useSessionAccountKey();
    const { abort, createSignal } = useAbortController();

    const payByLinkFilters = computed(() => config.endpoints.payByLinkFilters);
    const filters = ref<IPaymentLinkFilters | undefined>(undefined);
    const isFetching = ref(false);
    const error = ref<Error | undefined>(undefined);

    async function fetchFilters() {
        const fn = payByLinkFilters.value;
        const accountKey = sessionAccountKey.value;
        abort();
        isFetching.value = false;
        if (!isFunction(fn) || !accountKey) return;
        const signal = createSignal();

        isFetching.value = true;
        error.value = undefined;

        try {
            const response = await fn({ signal }, { path: { accountKey } });
            if (!signal.aborted) filters.value = response;
        } catch (e) {
            if (!signal.aborted) error.value = toError(e);
        } finally {
            if (!signal.aborted) isFetching.value = false;
        }
    }

    watch(
        [payByLinkFilters, sessionAccountKey],
        ([, accountKey], [, previousAccountKey]) => {
            if (accountKey !== previousAccountKey) {
                filters.value = undefined;
                error.value = undefined;
            }
            void fetchFilters();
        },
        { immediate: true }
    );

    return { filters, isFetching, error } as const;
}

export default usePaymentLinkFilterOptions;
