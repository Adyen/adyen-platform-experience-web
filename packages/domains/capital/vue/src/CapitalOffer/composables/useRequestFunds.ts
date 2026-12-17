import { computed, watch } from 'vue';
import { useConfigContext } from '@integration-components/core/vue';
import { useAsyncRequest } from '@integration-components/composables-vue';
import { useSessionAccountKey } from '@integration-components/composables-vue/useSessionAccountKey';
import type { IGrant } from '@integration-components/types';
import { EMPTY_OBJECT } from '@integration-components/utils';

export function useRequestFunds() {
    const config = useConfigContext();
    const sessionAccountKey = useSessionAccountKey();
    const requestState = useAsyncRequest<IGrant>();
    const requestFunds = computed(() => config.endpoints.requestFunds);

    watch(sessionAccountKey, () => {
        requestState.abort();
        requestState.reset();
    });

    const sendRequestFundsRequest = async (offerId: string, renewsGrantId?: string) => {
        const request = requestFunds.value;
        const accountKey = sessionAccountKey.value;
        if (!request || !accountKey) return;

        const result = await requestState.execute(signal =>
            request(
                {
                    body: renewsGrantId ? { renewsGrantId } : EMPTY_OBJECT,
                    contentType: 'application/json',
                    signal,
                },
                { path: { accountKey, grantOfferId: offerId } }
            )
        );

        return sessionAccountKey.value === accountKey ? result : undefined;
    };

    return {
        data: requestState.data,
        error: requestState.error,
        isLoading: requestState.isLoading,
        requestFunds: sendRequestFundsRequest,
        reset: requestState.reset,
    } as const;
}
