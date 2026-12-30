import { computed, watch, toValue, type MaybeRefOrGetter } from 'vue';
import { useConfigContext, useCoreContext } from '@integration-components/core/vue';
import { getEnhancedCapitalState, getSupportedRegions } from '@integration-components/capital/domain';
import { useAsyncRequest } from '@integration-components/composables-vue';
import { useSessionAccountKey } from '@integration-components/composables-vue/useSessionAccountKey';
import type { ICapitalState, IGrant } from '@integration-components/types';

type CapitalStateResponse = {
    capitalState: ICapitalState;
    supportedRegions: Awaited<ReturnType<typeof getSupportedRegions>>;
};

export const useEnhancedCapitalState = (isEnabled: MaybeRefOrGetter<boolean>, requestedGrant?: MaybeRefOrGetter<IGrant | undefined>) => {
    const config = useConfigContext();
    const sessionAccountKey = useSessionAccountKey();
    const { getCdnConfig } = useCoreContext();
    const request = useAsyncRequest<CapitalStateResponse>();
    const getCapitalState = computed(() => config.endpoints.getCapitalState);
    const capitalState = computed(() => {
        const response = request.data.value;
        return response ? getEnhancedCapitalState(response.capitalState, response.supportedRegions, toValue(requestedGrant)) : undefined;
    });

    watch(
        [() => toValue(isEnabled), getCapitalState, sessionAccountKey],
        ([isEnabledValue, getCapitalStateRequest, accountKey], [, , previousAccountKey]: [unknown?, unknown?, string?] = []) => {
            request.abort();
            if (accountKey !== previousAccountKey) request.reset();

            if (!isEnabledValue || !getCapitalStateRequest || !accountKey) return;

            void request.execute(async signal => {
                const [capitalStateResponse, supportedRegions] = await Promise.all([
                    getCapitalStateRequest({ signal }, { path: { accountKey } }),
                    getSupportedRegions(getCdnConfig),
                ]);

                return { capitalState: capitalStateResponse, supportedRegions };
            });
        },
        { immediate: true }
    );

    return { capitalState, error: request.error, isLoading: request.isLoading } as const;
};
