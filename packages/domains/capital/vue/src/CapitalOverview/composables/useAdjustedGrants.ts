import { computed, watch, toValue, type MaybeRefOrGetter } from 'vue';
import { useConfigContext } from '@integration-components/core/vue';
import { EnhancedCapitalState, getAdjustedGrants } from '@integration-components/capital/domain';
import type { IGrant, IGrantsResponse } from '@integration-components/types';
import { useAsyncRequest } from '@integration-components/composables-vue';
import { useSessionAccountKey } from '@integration-components/composables-vue/useSessionAccountKey';

export const useAdjustedGrants = (capitalState: MaybeRefOrGetter<EnhancedCapitalState>, requestedGrant?: MaybeRefOrGetter<IGrant | undefined>) => {
    const config = useConfigContext();
    const sessionAccountKey = useSessionAccountKey();
    const request = useAsyncRequest<IGrantsResponse>();
    const getGrants = computed(() => config.endpoints.getGrants);
    const grants = computed(() => getAdjustedGrants(toValue(capitalState), request.data.value?.data, toValue(requestedGrant)));
    const isEnabled = computed(() => {
        const state = toValue(capitalState);
        return !!state?.hasGrants && state.isRegionSupported;
    });

    watch(
        [isEnabled, getGrants, sessionAccountKey],
        ([enabled, endpoint, accountKey], [, , previousAccountKey]: [unknown?, unknown?, string?] = []) => {
            request.abort();
            if (accountKey !== previousAccountKey) request.reset();

            if (!enabled || !endpoint || !accountKey) return;

            void request.execute(signal => endpoint({ signal }, { path: { accountKey } }));
        },
        { immediate: true }
    );

    return { grants, error: request.error, isLoading: request.isLoading } as const;
};
