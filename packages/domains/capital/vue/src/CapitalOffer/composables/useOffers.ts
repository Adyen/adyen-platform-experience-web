import { computed, onUnmounted, ref, watch, type MaybeRefOrGetter, toValue } from 'vue';
import { useConfigContext } from '@integration-components/core/vue';
import { DYNAMIC_OFFER_DEBOUNCE_MS, DYNAMIC_OFFER_RETRY_COUNT } from '@integration-components/capital/domain';
import type { IDynamicOffersConfig, IOffersResponse } from '@integration-components/types';
import { useAsyncRequest } from '@integration-components/composables-vue';
import { useSessionAccountKey } from '@integration-components/composables-vue/useSessionAccountKey';

export function useOffers(dynamicOfferConfig: MaybeRefOrGetter<IDynamicOffersConfig>, amount: MaybeRefOrGetter<number | undefined>) {
    const config = useConfigContext();
    const sessionAccountKey = useSessionAccountKey();
    const requestState = useAsyncRequest<IOffersResponse>();
    const getDynamicGrantOffer = computed(() => config.endpoints.getDynamicGrantOffer);
    const isPending = ref(false);
    const debounceTimeout = ref<ReturnType<typeof setTimeout>>();
    let hasInitialized = false;

    const cancelPendingRequest = () => {
        clearTimeout(debounceTimeout.value);
        debounceTimeout.value = undefined;
        isPending.value = false;
    };

    const cancelRequest = () => {
        cancelPendingRequest();
        requestState.abort();
    };

    const sendGetDynamicGrantOfferRequest = async (amountValue: number): Promise<void> => {
        const config = toValue(dynamicOfferConfig);
        const request = getDynamicGrantOffer.value;
        const accountKey = sessionAccountKey.value;
        if (!config || !request || !accountKey) return;

        isPending.value = false;
        await requestState.execute(
            signal =>
                request(
                    { signal },
                    {
                        path: { accountKey },
                        query: {
                            amount: amountValue,
                            currency: config.minAmount.currency,
                        },
                    }
                ),
            {
                retries: DYNAMIC_OFFER_RETRY_COUNT,
                shouldRetry: error => error.status === 500,
            }
        );
    };

    const debounceGetDynamicGrantOfferRequest = (amountValue: number) => {
        cancelPendingRequest();
        isPending.value = true;
        debounceTimeout.value = setTimeout(() => {
            void sendGetDynamicGrantOfferRequest(amountValue);
        }, DYNAMIC_OFFER_DEBOUNCE_MS);
    };

    watch(
        [() => toValue(dynamicOfferConfig), () => toValue(amount), sessionAccountKey],
        ([config, selectedAmount, accountKey], [, , previousAccountKey]: [unknown?, unknown?, string?] = []) => {
            if (accountKey !== previousAccountKey) {
                cancelRequest();
                requestState.reset();
                hasInitialized = false;
            }
            if (hasInitialized || !config || selectedAmount === undefined || !accountKey) return;

            hasInitialized = true;
            void sendGetDynamicGrantOfferRequest(selectedAmount);
        },
        { immediate: true }
    );

    onUnmounted(cancelPendingRequest);

    return {
        cancelRequest,
        data: requestState.data,
        error: requestState.error,
        isLoading: requestState.isLoading,
        isRequestPending: isPending,
        requestOffers: debounceGetDynamicGrantOfferRequest,
    } as const;
}
