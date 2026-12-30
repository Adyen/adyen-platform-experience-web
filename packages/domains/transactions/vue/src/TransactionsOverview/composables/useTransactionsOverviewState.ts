import { ref, computed, provide, inject, type InjectionKey } from 'vue';
import { useAccountBalances, useBalanceAccounts, useSessionAccountKey } from '@integration-components/composables-vue';
import { useTransactionsList } from './useTransactionsList';
import { useTransactionsTotals } from './useTransactionsTotals';
import { useCurrenciesLookup } from './useCurrenciesLookup';
import { useTransactionsViewSwitcher, TransactionsView } from './useTransactionsViewSwitcher';
import { quickSelectDateRanges } from '@integration-components/utils';
import type { TransactionsFilters, TransactionsOverviewComponentProps } from '../types';

const INSIGHTS_FILTERS: Set<keyof TransactionsFilters> = new Set(['balanceAccountId', 'createdSince', 'createdUntil']);

const getDefaultFilters = (): TransactionsFilters => ({
    categories: [],
    statuses: ['Booked'],
    currencies: [],
    createdSince: new Date(quickSelectDateRanges.last180Days.startDate).toISOString(),
    createdUntil: new Date(quickSelectDateRanges.last180Days.endDate).toISOString(),
    paymentPspReference: undefined,
});

export type TransactionsOverviewStateKey = ReturnType<typeof useTransactionsOverviewState>;

const TRANSACTIONS_OVERVIEW_STATE_KEY: InjectionKey<TransactionsOverviewStateKey> = Symbol('TransactionsOverviewState');

type TransactionsOverviewStateProps = TransactionsOverviewComponentProps & {
    balanceAccounts?: any[];
    isLoadingBalanceAccount?: boolean;
    hideInsights?: boolean;
};

export function useTransactionsOverviewState(componentProps: () => TransactionsOverviewStateProps) {
    const filters = ref<TransactionsFilters>(getDefaultFilters());
    const sessionAccountKey = useSessionAccountKey();
    const { selectedBalanceAccountKey } = useBalanceAccounts(
        () => filters.value.balanceAccountId,
        () => !!sessionAccountKey.value
    );
    const insightsCurrency = ref<string | undefined>(undefined);

    const transactionsViewState = useTransactionsViewSwitcher(() => ({
        view: componentProps().hideInsights ? TransactionsView.TRANSACTIONS : undefined,
    }));
    const isTransactionsView = computed(() => transactionsViewState.activeView.value !== TransactionsView.INSIGHTS);
    const hasActiveBalanceAccount = computed(() => !!selectedBalanceAccountKey.value);

    const onFiltersChange = (nextFilters: TransactionsFilters) => {
        filters.value = nextFilters;
    };

    const setInsightsCurrency = (currency?: string) => {
        insightsCurrency.value = currency;
    };

    const accountBalancesResult = useAccountBalances(() => selectedBalanceAccountKey.value);

    const transactionsTotalsResult = useTransactionsTotals(() => ({
        filters: filters.value,
        accountKey: selectedBalanceAccountKey.value,
        fetchEnabled: isTransactionsView.value && hasActiveBalanceAccount.value,
    }));

    const insightsTotalsResult = useTransactionsTotals(() => ({
        filters: filters.value,
        accountKey: selectedBalanceAccountKey.value,
        fetchEnabled: !isTransactionsView.value && hasActiveBalanceAccount.value,
        applicableFilters: INSIGHTS_FILTERS,
    }));

    const transactionsListResult = useTransactionsList(() => ({
        filters: filters.value,
        accountKey: selectedBalanceAccountKey.value,
        fetchEnabled: isTransactionsView.value && hasActiveBalanceAccount.value,
        pagination: componentProps().pagination,
        dataCustomization: componentProps().dataCustomization,
    }));

    const activeTotals = computed(() => (isTransactionsView.value ? transactionsTotalsResult.totals.value : insightsTotalsResult.totals.value));

    const currenciesLookupResult = useCurrenciesLookup(() => ({
        defaultCurrency: filters.value.balanceAccountId
            ? componentProps().balanceAccounts?.find((a: any) => a.id === filters.value.balanceAccountId)?.defaultCurrencyCode
            : undefined,
        balances: accountBalancesResult.balances.value,
        totals: activeTotals.value,
    }));

    const state = {
        filters,
        selectedBalanceAccountKey,
        insightsCurrency,
        isTransactionsView,
        transactionsViewState,
        onFiltersChange,
        setInsightsCurrency,
        accountBalancesResult,
        transactionsTotalsResult,
        insightsTotalsResult,
        transactionsListResult,
        currenciesLookupResult,
    };

    provide(TRANSACTIONS_OVERVIEW_STATE_KEY, state);
    return state;
}

export function useTransactionsOverviewContext(): TransactionsOverviewStateKey {
    const ctx = inject(TRANSACTIONS_OVERVIEW_STATE_KEY);
    if (!ctx) throw new Error('useTransactionsOverviewContext must be used within TransactionsOverview');
    return ctx;
}
