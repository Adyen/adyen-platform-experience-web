import { computed, ref, watch } from 'vue';
import { useConfigContext } from '@integration-components/core/vue';
import { useCursorPaginatedRecords } from '@integration-components/composables-vue/useCursorPaginatedRecords';
import { usePageLimit } from '@integration-components/composables-vue/usePageLimit';
import { useCustomColumnsData } from '@integration-components/composables-vue';
import { DEFAULT_PAGE_LIMITS, isFunction, normalizeCustomFields, hasCustomField, mergeRecords } from '@integration-components/utils';
import { TRANSACTION_FIELDS, TRANSACTION_FIELDS_REMAPS } from '@integration-components/transactions/domain';
import type { ITransaction, CustomDataRetrieved } from '@integration-components/types';
import type { OperationParameters } from '@integration-components/types/api/endpoints';
import type { TransactionsFilters, TransactionsDataGridCustomization, TransactionsListResponse, TransactionsOverviewComponentProps } from '../types';

interface UseTransactionsListProps {
    accountKey?: string;
    filters: TransactionsFilters;
    fetchEnabled: boolean;
    pagination?: TransactionsOverviewComponentProps['pagination'];
    dataCustomization?: { dataGrid?: TransactionsDataGridCustomization };
}

export function useTransactionsList(props: () => UseTransactionsListProps) {
    const config = useConfigContext();
    const getTransactions = computed(() => config.endpoints.getTransactions);
    const endpointRevision = ref(0);
    watch(getTransactions, () => endpointRevision.value++, { flush: 'sync' });
    const canFetch = computed(() => isFunction(getTransactions.value) && props().fetchEnabled && !!props().accountKey);
    const normalizedFields = computed(() => normalizeCustomFields(props().dataCustomization?.dataGrid?.fields, TRANSACTION_FIELDS_REMAPS));
    const hasCustomColumn = computed(() => hasCustomField(normalizedFields.value, TRANSACTION_FIELDS));

    const mergeCustomData = ({ records, retrievedData }: { records: ITransaction[]; retrievedData: CustomDataRetrieved[] }) =>
        mergeRecords(records, retrievedData, (mod, rec) => mod.id === rec.id);

    const getFiltersKey = () => {
        const { filters } = props();

        return JSON.stringify({
            balanceAccountId: filters.balanceAccountId,
            accountKey: props().accountKey,
            endpointRevision: endpointRevision.value,
            createdSince: filters.createdSince,
            createdUntil: filters.createdUntil,
            categories: [...filters.categories].sort().join(','),
            currencies: [...filters.currencies].sort().join(','),
            statuses: [...filters.statuses].sort().join(','),
            paymentPspReference: filters.paymentPspReference,
        });
    };

    const getFetchKey = () => (canFetch.value ? getFiltersKey() : null);

    const pageLimit = usePageLimit({
        options: DEFAULT_PAGE_LIMITS,
        pagination: () => props().pagination,
    });

    const pagination = useCursorPaginatedRecords<ITransaction>({
        getFetchKey,
        fetchPage: async ({ cursor, limit, signal }) => {
            const fn = getTransactions.value;
            if (!isFunction(fn)) return { records: undefined };

            const { filters, accountKey } = props();
            if (!accountKey) return { records: undefined };

            const query: NonNullable<OperationParameters<'getTransactions'>['query']> = {
                limit,
                createdSince: filters.createdSince,
                createdUntil: filters.createdUntil,
                sortDirection: 'desc' as const,
                ...(cursor ? { cursor } : {}),
            };

            if (filters.categories.length) query.categories = [...filters.categories];
            if (filters.currencies.length) query.currencies = [...filters.currencies];
            if (filters.statuses.length) query.statuses = [...filters.statuses];
            if (filters.paymentPspReference) query.paymentPspReference = filters.paymentPspReference;

            const json = (await fn({ signal }, { path: { accountKey }, query })) as TransactionsListResponse;

            return {
                records: json?.data,
                nextCursor: json?._links?.next?.cursor,
                previousCursor: json?._links?.prev?.cursor,
            };
        },
        preferredLimit: pageLimit.initialLimit,
        limitOptions: pageLimit.limitOptions,
    });

    const { customRecords, loadingCustomRecords } = useCustomColumnsData<ITransaction>({
        records: () => pagination.records.value ?? [],
        hasCustomColumn: () => hasCustomColumn.value,
        onDataRetrieve: () => props().dataCustomization?.dataGrid?.onDataRetrieve,
        mergeCustomData,
    });

    return {
        error: pagination.error,
        fetching: computed(() => pagination.fetching.value || loadingCustomRecords.value),
        records: customRecords,
        fields: normalizedFields,
        hasCustomColumn,
        page: pagination.page,
        hasFetchedOnce: pagination.hasFetchedOnce,
        limit: pagination.limit,
        limitOptions: pagination.limitOptions,
        hasNext: pagination.hasNext,
        hasPrevious: pagination.hasPrevious,
        goToNextPage: pagination.goToNextPage,
        goToPreviousPage: pagination.goToPreviousPage,
        updateLimit: pagination.updateLimit,
        refresh: pagination.refresh,
    } as const;
}
