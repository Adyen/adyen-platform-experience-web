import { computed } from 'vue';
import { useConfigContext } from '@integration-components/core/vue';
import { useCursorPaginatedRecords } from '@integration-components/composables-vue/useCursorPaginatedRecords';
import { usePageLimit } from '@integration-components/composables-vue/usePageLimit';
import { useBalanceAccounts } from '@integration-components/composables-vue/useBalanceAccounts';
import { useSessionAccountKey } from '@integration-components/composables-vue/useSessionAccountKey';
import { isFunction, listFrom } from '@integration-components/utils';
import type { IDisputeListItem, IDisputeStatusGroup } from '@integration-components/types/api/models/disputes';
import { DISPUTES_PAGE_LIMITS } from '../../../../domain/src';
import type { DisputesOverviewComponentProps } from '../types';
import type { DisputesSortParams } from '../constants';

interface UseDisputesListProps {
    fetchEnabled: boolean;
    balanceAccountId: string | undefined;
    statusGroup: IDisputeStatusGroup;
    reasonCategories: string | undefined;
    schemeCodes: string | undefined;
    createdSince: string | undefined;
    createdUntil: string | undefined;
    sort?: DisputesSortParams;
    pagination?: DisputesOverviewComponentProps['pagination'];
    refreshToken?: number;
}

export function useDisputesList(props: () => UseDisputesListProps) {
    const config = useConfigContext();
    const sessionAccountKey = useSessionAccountKey();
    const { selectedBalanceAccountKey } = useBalanceAccounts(
        () => props().balanceAccountId,
        () => props().fetchEnabled && !!sessionAccountKey.value
    );
    const accountKey = computed(() => (props().balanceAccountId ? selectedBalanceAccountKey.value : sessionAccountKey.value));
    const getDisputeList = computed(() => config.endpoints.getDisputeList);
    const canFetch = computed(() => isFunction(getDisputeList.value) && props().fetchEnabled && !!accountKey.value);

    const pageLimit = usePageLimit({
        options: DISPUTES_PAGE_LIMITS,
        pagination: () => props().pagination,
    });

    return useCursorPaginatedRecords<IDisputeListItem>({
        getFetchKey: () => {
            if (!canFetch.value) return null;
            const { balanceAccountId, statusGroup, reasonCategories, schemeCodes, createdSince, createdUntil, sort, refreshToken } = props();
            const activeSort = sort?.statusGroup === statusGroup ? sort : undefined;
            return JSON.stringify({
                balanceAccountId,
                accountKey: accountKey.value,
                statusGroup,
                reasonCategories,
                schemeCodes,
                createdSince,
                createdUntil,
                sort: activeSort,
                refreshToken,
            });
        },
        fetchPage: async ({ cursor, limit, signal }) => {
            const fn = getDisputeList.value;
            const key = accountKey.value;
            if (!isFunction(fn) || !key) return { records: undefined };

            const { statusGroup, reasonCategories, schemeCodes, createdSince, createdUntil, sort } = props();
            const activeSort = sort?.statusGroup === statusGroup ? sort : undefined;

            const query: NonNullable<Parameters<NonNullable<typeof config.endpoints.getDisputeList>>[1]>['query'] = {
                statusGroup,
                limit,
                reasonCategories: listFrom(reasonCategories) as NonNullable<typeof query.reasonCategories>,
                schemeCodes: listFrom(schemeCodes) as NonNullable<typeof query.schemeCodes>,
                ...(createdSince ? { createdSince } : {}),
                ...(createdUntil ? { createdUntil } : {}),
                ...(activeSort ? { sort: activeSort.sort, sortDirection: activeSort.sortDirection } : {}),
                ...(cursor ? { cursor } : {}),
            };

            const json = await fn({ signal, errorLevel: 'error' }, { path: { accountKey: key }, query });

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
