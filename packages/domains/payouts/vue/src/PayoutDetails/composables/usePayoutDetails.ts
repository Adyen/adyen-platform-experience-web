import { ref, computed, watch, onScopeDispose } from 'vue';
import { useConfigContext } from '@integration-components/core/vue';
import { useBalanceAccounts } from '@integration-components/composables-vue/useBalanceAccounts';
import { isFunction } from '@integration-components/utils';
import type { IPayoutDetails } from '@integration-components/types';
import type { OperationParameters } from '@integration-components/types/api/endpoints';

interface UsePayoutDetailsProps {
    fetchEnabled: boolean;
    balanceAccountId: string | undefined;
    createdAt: string | undefined;
    currencyCode?: string;
}

/**
 * Fetches a single payout's details via `config.endpoints.getPayout` and exposes
 * reactive `data / error / isFetching` refs. Automatically re-fetches when
 * `balanceAccountId`, `createdAt`, or `currencyCode` change and aborts in-flight requests on
 * update or unmount.
 */
export function usePayoutDetails(props: () => UsePayoutDetailsProps) {
    const config = useConfigContext();
    const {
        selectedBalanceAccountKey,
        isFetching: isFetchingBalanceAccounts,
        error: balanceAccountsError,
    } = useBalanceAccounts(
        () => props().balanceAccountId,
        () => props().fetchEnabled
    );

    const data = ref<IPayoutDetails | undefined>(undefined);
    const error = ref<Error | undefined>(undefined);
    const isFetching = ref(false);
    let abortController: AbortController | null = null;

    const getPayout = computed(() => config.endpoints.getPayout);
    const canFetch = computed(() => isFunction(getPayout.value) && props().fetchEnabled && !!selectedBalanceAccountKey.value);

    async function runFetch() {
        const fn = getPayout.value;
        const { createdAt, currencyCode } = props();
        const accountKey = selectedBalanceAccountKey.value;
        if (!isFunction(fn) || !canFetch.value || !accountKey || !createdAt) return;

        if (abortController) abortController.abort();
        abortController = new AbortController();
        const { signal } = abortController;

        isFetching.value = true;
        error.value = undefined;

        try {
            const query: OperationParameters<'getPayout'>['query'] = {
                createdAt,
                ...(currencyCode ? { currencyCode } : {}),
            };
            const json = await fn({ signal }, { path: { accountKey }, query: query });
            if (!signal.aborted) {
                data.value = json as IPayoutDetails;
            }
        } catch (e) {
            if (!signal.aborted) {
                error.value = e as Error;
            }
        } finally {
            if (!signal.aborted) {
                isFetching.value = false;
            }
        }
    }

    const fetchKey = computed(() => {
        if (!canFetch.value) return null;
        const { balanceAccountId, createdAt, currencyCode } = props();
        return JSON.stringify({ balanceAccountId, accountKey: selectedBalanceAccountKey.value, createdAt, currencyCode });
    });

    watch(
        fetchKey,
        newKey => {
            abortController?.abort();
            data.value = undefined;
            error.value = undefined;
            isFetching.value = false;
            if (!newKey) return;
            void runFetch();
        },
        { immediate: true }
    );

    onScopeDispose(() => {
        if (abortController) abortController.abort();
    });

    return {
        data,
        error: computed(() => balanceAccountsError.value ?? error.value),
        isFetching: computed(() => isFetchingBalanceAccounts.value || isFetching.value),
    } as const;
}
