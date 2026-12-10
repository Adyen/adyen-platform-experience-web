import { computed } from 'vue';
import { useConfigContext } from '@integration-components/core/vue';
import { useCursorPaginatedRecords } from '@integration-components/composables-vue/useCursorPaginatedRecords';
import { usePageLimit } from '@integration-components/composables-vue/usePageLimit';
import { DEFAULT_PAGE_LIMITS, isFunction } from '@integration-components/utils';
import type { IPayout } from '@integration-components/types';
import type { PayoutsOverviewComponentProps } from '../types';

interface UsePayoutsListProps {
    fetchEnabled: boolean;
    accountKey: string | undefined;
    createdSince: string;
    createdUntil: string;
    pagination?: PayoutsOverviewComponentProps['pagination'];
}

export function usePayoutsList(props: () => UsePayoutsListProps) {
    const config = useConfigContext();
    const getPayouts = computed(() => config.endpoints.getPayouts);
    const canFetch = computed(() => isFunction(getPayouts.value) && props().fetchEnabled && !!props().accountKey);

    const pageLimit = usePageLimit({
        options: DEFAULT_PAGE_LIMITS,
        pagination: () => props().pagination,
    });

    return useCursorPaginatedRecords<IPayout>({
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
            const fn = getPayouts.value;
            const { accountKey } = props();
            if (!isFunction(fn) || !accountKey) return { records: undefined };

            const { createdSince, createdUntil } = props();

            const query: NonNullable<Parameters<NonNullable<typeof config.endpoints.getPayouts>>[1]>['query'] = {
                limit,
                createdSince,
                createdUntil,
                ...(cursor ? { cursor } : {}),
            };

            const json = await fn({ signal }, { path: { accountKey }, query });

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
