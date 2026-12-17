import { computed, watch } from 'vue';
import { getCreateGrantOfferBody } from '@integration-components/capital/domain';
import { useConfigContext } from '@integration-components/core/vue';
import { useAsyncRequest } from '@integration-components/composables-vue';
import { useSessionAccountKey } from '@integration-components/composables-vue/useSessionAccountKey';
import type { IOffer } from '@integration-components/types';

export function useCreateOffer() {
    const config = useConfigContext();
    const sessionAccountKey = useSessionAccountKey();
    const requestState = useAsyncRequest<IOffer>();
    const createGrantOffer = computed(() => config.endpoints.createGrantOffer);

    watch(sessionAccountKey, () => {
        requestState.abort();
        requestState.reset();
    });

    const sendCreateGrantOfferRequest = async (offer: IOffer) => {
        const request = createGrantOffer.value;
        const accountKey = sessionAccountKey.value;
        if (!request || !accountKey) return;

        const result = await requestState.execute(signal =>
            request(
                {
                    body: getCreateGrantOfferBody(offer),
                    contentType: 'application/json',
                    signal,
                },
                { path: { accountKey } }
            )
        );

        // An offer created for a previous session account must not reach the summary of the current one.
        return sessionAccountKey.value === accountKey ? result : undefined;
    };

    return {
        error: requestState.error,
        isLoading: requestState.isLoading,
        createOffer: sendCreateGrantOfferRequest,
    } as const;
}
