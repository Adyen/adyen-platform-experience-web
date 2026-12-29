import { ref, watch, computed, onScopeDispose } from 'vue';
import { EMPTY_OBJECT, isFunction } from '@integration-components/utils';
import type { IBalanceAccountBase } from '@integration-components/types';
import { useConfigContext } from '@integration-components/core/vue';
import { useSessionAccountKey } from './useSessionAccountKey';

type BalanceAccountsEndpoint = NonNullable<ReturnType<typeof useConfigContext>['endpoints']['getBalanceAccounts']>;
const cache = new WeakMap<BalanceAccountsEndpoint, Map<string, IBalanceAccountBase[]>>();
const pendingRequests = new WeakMap<BalanceAccountsEndpoint, Map<string, Promise<IBalanceAccountBase[]>>>();

/**
 * Fetches the list of balance accounts once per endpoint (cached by endpoint callable reference),
 * optionally filtering by a target balanceAccountId. Returns reactive refs for the request state.
 */
export function useBalanceAccounts(balanceAccountId?: () => string | undefined, enabled?: () => boolean | undefined) {
    const config = useConfigContext();
    const sessionAccountKey = useSessionAccountKey();

    const getBalanceAccounts = computed(() => config.endpoints.getBalanceAccounts);
    const allBalanceAccounts = ref<IBalanceAccountBase[] | undefined>(undefined);
    const isFetching = ref(false);
    const error = ref<Error | undefined>(undefined);
    let runId = 0;

    async function runFetch() {
        const fn = getBalanceAccounts.value;
        const accountKey = sessionAccountKey.value;
        const isEnabled = (enabled?.() ?? true) !== false;
        if (!isFunction(fn) || !isEnabled || !accountKey) return;

        const cached = cache.get(fn)?.get(accountKey);
        if (cached) {
            allBalanceAccounts.value = cached;
            isFetching.value = false;
            error.value = undefined;
            return;
        }

        const thisRun = ++runId;
        isFetching.value = true;
        error.value = undefined;

        try {
            const requests = pendingRequests.get(fn) ?? new Map<string, Promise<IBalanceAccountBase[]>>();
            pendingRequests.set(fn, requests);
            let pending = requests.get(accountKey);
            if (!pending) {
                pending = Promise.resolve()
                    .then(() => fn(EMPTY_OBJECT, { path: { accountKey } }))
                    .then(response => {
                        const data = Array.isArray(response?.data)
                            ? (response.data as IBalanceAccountBase[]).filter(account => !!account.accountKey)
                            : [];
                        const cachedAccounts = cache.get(fn) ?? new Map<string, IBalanceAccountBase[]>();
                        cachedAccounts.set(accountKey, data);
                        cache.set(fn, cachedAccounts);
                        return data;
                    })
                    .finally(() => requests.delete(accountKey));
                requests.set(accountKey, pending);
            }

            const data = await pending;
            if (thisRun === runId) allBalanceAccounts.value = data;
        } catch (e) {
            if (thisRun === runId) error.value = e as Error;
        } finally {
            if (thisRun === runId) isFetching.value = false;
        }
    }

    watch(
        [getBalanceAccounts, sessionAccountKey, () => enabled?.()],
        () => {
            runId += 1;
            allBalanceAccounts.value = undefined;
            if (enabled?.() === false || !isFunction(getBalanceAccounts.value) || !sessionAccountKey.value) {
                isFetching.value = false;
                return;
            }
            void runFetch();
        },
        { immediate: true }
    );

    onScopeDispose(() => {
        runId += 1;
    });

    const balanceAccounts = computed(() => {
        const id = balanceAccountId?.();
        return allBalanceAccounts.value?.filter(account => !id || id === account.id);
    });

    const selectedBalanceAccountKey = computed(() => {
        const id = balanceAccountId?.();
        return id ? allBalanceAccounts.value?.find(account => account.id === id)?.accountKey : undefined;
    });

    return { balanceAccounts, selectedBalanceAccountKey, isFetching, error } as const;
}

export default useBalanceAccounts;
