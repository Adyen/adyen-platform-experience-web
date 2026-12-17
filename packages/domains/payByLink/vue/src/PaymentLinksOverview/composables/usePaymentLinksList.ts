import { computed } from 'vue';
import { useConfigContext } from '@integration-components/core/vue';
import { useSessionAccountKey } from '@integration-components/composables-vue/useSessionAccountKey';
import { useCursorPaginatedRecords } from '@integration-components/composables-vue/useCursorPaginatedRecords';
import { usePageLimit } from '@integration-components/composables-vue/usePageLimit';
import { DEFAULT_PAGE_LIMITS, isFunction, listFrom } from '@integration-components/utils';
import type { IPaymentLinkItem, IPaymentLinkStatusGroup } from '@integration-components/types';
import type { StoreIds } from '../../../../domain/src';
import type { PaymentLinksOverviewComponentProps } from '../types';
import { getPaymentLinksErrorMetadata, toError } from '../utils/error';

interface UsePaymentLinksListProps {
    fetchEnabled: boolean;
    statusGroup: IPaymentLinkStatusGroup;
    statuses: string[];
    linkTypes: string[];
    filterStoreIds: string[];
    propStoreIds?: StoreIds;
    merchantReference?: string;
    paymentLinkId?: string;
    createdSince: string;
    createdUntil: string;
    pagination?: PaymentLinksOverviewComponentProps['pagination'];
    lastRefreshTimestamp: number;
}

const compareStrings = (first: string, second: string) => first.localeCompare(second);

const getEffectiveStoreIds = (filterStoreIds: string[], propStoreIds?: StoreIds) => {
    if (propStoreIds === undefined) return filterStoreIds;

    const scopedStoreIds = listFrom(propStoreIds);
    const selectedStoreIds = filterStoreIds.filter(storeId => scopedStoreIds.includes(storeId));
    return selectedStoreIds.length ? selectedStoreIds : scopedStoreIds;
};

export function usePaymentLinksList(props: () => UsePaymentLinksListProps) {
    const config = useConfigContext();
    const sessionAccountKey = useSessionAccountKey();
    const getPaymentLinks = computed(() => config.endpoints.getPaymentLinks);
    const canFetch = computed(() => isFunction(getPaymentLinks.value) && props().fetchEnabled && !!sessionAccountKey.value);

    const pageLimit = usePageLimit({
        options: DEFAULT_PAGE_LIMITS,
        pagination: () => props().pagination,
    });

    return useCursorPaginatedRecords<IPaymentLinkItem>({
        getFetchKey: () => {
            if (!canFetch.value) return null;

            const {
                statusGroup,
                statuses,
                linkTypes,
                filterStoreIds,
                propStoreIds,
                merchantReference,
                paymentLinkId,
                createdSince,
                createdUntil,
                lastRefreshTimestamp,
            } = props();

            return JSON.stringify({
                accountKey: sessionAccountKey.value,
                statusGroup,
                statuses: [...statuses].sort(compareStrings),
                linkTypes: [...linkTypes].sort(compareStrings),
                storeIds: getEffectiveStoreIds(filterStoreIds, propStoreIds).slice().sort(compareStrings),
                merchantReference,
                paymentLinkId,
                createdSince,
                createdUntil,
                lastRefreshTimestamp,
            });
        },
        fetchPage: async ({ cursor, limit, signal }) => {
            const fn = getPaymentLinks.value;
            const accountKey = sessionAccountKey.value;
            if (!isFunction(fn) || !accountKey) return { records: undefined };

            const { statusGroup, statuses, linkTypes, filterStoreIds, propStoreIds, merchantReference, paymentLinkId, createdSince, createdUntil } =
                props();
            const effectiveStoreIds = getEffectiveStoreIds(filterStoreIds, propStoreIds);

            const query: NonNullable<Parameters<NonNullable<typeof config.endpoints.getPaymentLinks>>[1]>['query'] = {
                limit,
                statusGroup,
                createdSince,
                createdUntil,
            };

            if (statuses.length) query.statuses = statuses;
            if (linkTypes.length) query.linkTypes = linkTypes;
            if (effectiveStoreIds?.length) query.storeIds = effectiveStoreIds;
            if (merchantReference) query.merchantReference = merchantReference;
            if (paymentLinkId) query.paymentLinkId = paymentLinkId;
            if (cursor) query.cursor = cursor;

            const json = await fn({ signal }, { path: { accountKey }, query });

            return {
                records: json?.data,
                nextCursor: json?._links?.next?.cursor,
                previousCursor: json?._links?.prev?.cursor,
            };
        },
        preferredLimit: pageLimit.initialLimit,
        limitOptions: pageLimit.limitOptions,
        onError: reason => {
            const error = toError(reason);
            const { errorCode, invalidFields } = getPaymentLinksErrorMetadata(error);
            if (errorCode === '29_001' && invalidFields?.some(field => field.name === 'paymentLinkId')) {
                return { error, records: [], hasNext: false, hasPrevious: false };
            }
            return { error };
        },
    });
}

export default usePaymentLinksList;
