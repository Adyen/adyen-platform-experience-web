import { computed } from 'vue';
import { useConfigContext } from '@integration-components/core/vue';
import { useCursorPaginatedRecords } from '@integration-components/composables-vue/useCursorPaginatedRecords';
import { usePageLimit } from '@integration-components/composables-vue/usePageLimit';
import { DEFAULT_PAGE_LIMITS, isFunction } from '@integration-components/utils';
import type { IReport } from '@integration-components/types';
import type { ReportsListResponse, ReportsOverviewComponentProps } from '../types';

interface UseReportsListProps {
    fetchEnabled: boolean;
    accountKey: string | undefined;
    createdSince: string;
    createdUntil: string;
    pagination?: ReportsOverviewComponentProps['pagination'];
}

export function useReportsList(props: () => UseReportsListProps) {
    const config = useConfigContext();
    const getReports = computed(() => config.endpoints.getReports);
    const canFetch = computed(() => isFunction(getReports.value) && props().fetchEnabled && !!props().accountKey);

    const pageLimit = usePageLimit({
        options: DEFAULT_PAGE_LIMITS,
        pagination: () => props().pagination,
    });

    return useCursorPaginatedRecords<IReport>({
        getFetchKey: () => {
            if (!canFetch.value) return null;
            const { accountKey, createdSince, createdUntil } = props();
            return JSON.stringify({
                accountKey,
                createdSince,
                createdUntil,
            });
        },
        fetchPage: async ({ cursor, limit, signal }) => {
            const fn = getReports.value;
            const { accountKey } = props();
            if (!isFunction(fn) || !accountKey) return { records: undefined };

            const { createdSince, createdUntil } = props();

            const query: NonNullable<Parameters<NonNullable<typeof config.endpoints.getReports>>[1]>['query'] = {
                limit,
                type: 'payout',
                createdSince,
                createdUntil,
                ...(cursor ? { cursor } : {}),
            };

            const json: ReportsListResponse = await fn({ signal }, { path: { accountKey }, query });

            return {
                records: json?.data,
                nextCursor: json?._links?.next?.cursor,
                previousCursor: json?._links?.prev?.cursor,
            };
        },
        preferredLimit: pageLimit.initialLimit,
        limitOptions: pageLimit.limitOptions,
    });
}
