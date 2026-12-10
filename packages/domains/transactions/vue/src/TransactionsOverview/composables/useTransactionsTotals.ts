import { ref, computed, watch, onScopeDispose } from 'vue';
import { useConfigContext } from '@integration-components/core/vue';
import { isFunction } from '@integration-components/utils';
import type { ITransactionTotal } from '@integration-components/types';
import type { TransactionsFilters } from '../types';
import type { OperationParameters } from '@integration-components/types/api/endpoints';

interface UseTransactionsTotalsProps {
    accountKey?: string;
    filters: TransactionsFilters;
    fetchEnabled: boolean;
    applicableFilters?: Set<keyof TransactionsFilters>;
}

export function useTransactionsTotals(props: () => UseTransactionsTotalsProps) {
    const config = useConfigContext();

    const totals = ref<readonly Readonly<ITransactionTotal>[]>([]);
    const error = ref<Error | undefined>(undefined);
    const isFetching = ref(false);
    const hasFetchedData = ref(false);
    const lastFetchedKey = ref<string | null>(null);

    let abortController: AbortController | null = null;

    const getTransactionTotals = computed(() => config.endpoints.getTransactionTotals);
    const endpointRevision = ref(0);
    watch(getTransactionTotals, () => endpointRevision.value++, { flush: 'sync' });
    const canFetch = computed(() => isFunction(getTransactionTotals.value) && props().fetchEnabled && !!props().accountKey);

    async function fetchTotals() {
        const fn = getTransactionTotals.value;
        if (!isFunction(fn) || !canFetch.value) return;
        const requestKey = fetchKey.value;

        if (abortController) abortController.abort();
        abortController = new AbortController();
        const { signal } = abortController;

        isFetching.value = true;
        error.value = undefined;

        try {
            const { filters, applicableFilters, accountKey } = props();
            const hasApplicableFilter = (key: keyof TransactionsFilters) => !applicableFilters || applicableFilters.has(key);
            const query: NonNullable<OperationParameters<'getTransactionTotals'>['query']> = {
                createdSince: filters.createdSince,
                createdUntil: filters.createdUntil,
            };
            if (hasApplicableFilter('categories') && filters.categories.length) query.categories = [...filters.categories];
            if (hasApplicableFilter('currencies') && filters.currencies.length) query.currencies = [...filters.currencies];
            if (hasApplicableFilter('statuses') && filters.statuses.length) query.statuses = [...filters.statuses];
            if (hasApplicableFilter('paymentPspReference') && filters.paymentPspReference) query.paymentPspReference = filters.paymentPspReference;

            const json = await fn({ signal }, { path: { accountKey }, query });
            if (!signal.aborted) {
                totals.value = Array.isArray(json?.data) ? (json.data as ITransactionTotal[]) : [];
                hasFetchedData.value = true;
                lastFetchedKey.value = requestKey;
            }
        } catch (e) {
            if (!signal.aborted) {
                error.value = e as Error;
                hasFetchedData.value = false;
            }
        } finally {
            if (!signal.aborted) {
                isFetching.value = false;
            }
        }
    }

    const refresh = () => {
        if (!isFetching.value && canFetch.value) {
            void fetchTotals();
        }
    };

    const fetchKey = computed(() => {
        if (!canFetch.value) return null;
        const { filters, applicableFilters } = props();
        const hasApplicableFilter = (key: keyof TransactionsFilters) => !applicableFilters || applicableFilters.has(key);
        const key: Record<string, any> = {
            balanceAccountId: filters.balanceAccountId,
            accountKey: props().accountKey,
            endpointRevision: endpointRevision.value,
            createdSince: filters.createdSince,
            createdUntil: filters.createdUntil,
        };
        if (hasApplicableFilter('categories')) key.categories = [...filters.categories].sort().join(',');
        if (hasApplicableFilter('currencies')) key.currencies = [...filters.currencies].sort().join(',');
        if (hasApplicableFilter('statuses')) key.statuses = [...filters.statuses].sort().join(',');
        if (hasApplicableFilter('paymentPspReference')) key.paymentPspReference = filters.paymentPspReference;
        return JSON.stringify(key);
    });

    watch(
        fetchKey,
        newKey => {
            if (!newKey) {
                abortController?.abort();
                isFetching.value = false;
                return;
            }
            if (newKey === lastFetchedKey.value) return;
            void fetchTotals();
        },
        { immediate: true }
    );

    onScopeDispose(() => abortController?.abort());

    return {
        totals,
        error,
        isFetching,
        canRefresh: computed(() => !isFetching.value && canFetch.value),
        isAvailable: computed(() => isFunction(getTransactionTotals.value)),
        isWaiting: computed(() => isFetching.value || (isFunction(getTransactionTotals.value) && !canFetch.value && !hasFetchedData.value)),
        refresh,
    } as const;
}
