import { ref, computed, watch, onScopeDispose } from 'vue';
import { isFunction } from '@integration-components/utils';
import type { IBalance } from '@integration-components/types';
import { useConfigContext } from '@integration-components/core/vue';

/**
 * Fetches the list of balances
 * for a given balance account from the `getBalances` endpoint, addressed by its account key.
 */
export function useAccountBalances(accountKey: () => string | undefined) {
    const config = useConfigContext();

    const balances = ref<readonly Readonly<IBalance>[]>([]);
    const error = ref<Error | undefined>(undefined);
    const isFetching = ref(false);

    let abortController: AbortController | null = null;

    const getBalances = computed(() => config.endpoints.getBalances);
    const isAvailable = computed(() => isFunction(getBalances.value));
    const canRefresh = computed(() => !isFetching.value && isAvailable.value && !!accountKey());

    async function fetchBalances(key: string) {
        const fn = getBalances.value;
        if (!isFunction(fn)) return;

        if (abortController) abortController.abort();
        abortController = new AbortController();
        const { signal } = abortController;

        isFetching.value = true;
        error.value = undefined;

        try {
            const json = await fn({ signal }, { path: { accountKey: key } });
            if (!signal.aborted) {
                balances.value = Array.isArray(json?.data) ? (json.data as IBalance[]) : [];
            }
        } catch (e) {
            if (!signal.aborted) {
                error.value = e as Error;
                balances.value = [];
            }
        } finally {
            if (!signal.aborted) {
                isFetching.value = false;
            }
        }
    }

    watch(
        [getBalances, accountKey],
        ([fn, key]) => {
            if (isFunction(fn) && key) {
                void fetchBalances(key);
            } else {
                if (abortController) {
                    abortController.abort();
                    abortController = null;
                }
                balances.value = [];
                isFetching.value = false;
            }
        },
        { immediate: true }
    );

    onScopeDispose(() => abortController?.abort());

    function refresh() {
        const key = accountKey();
        if (canRefresh.value && key) {
            fetchBalances(key);
        }
    }

    return {
        balances,
        error,
        isFetching,
        isAvailable,
        canRefresh,
        refresh,
    } as const;
}

export default useAccountBalances;
