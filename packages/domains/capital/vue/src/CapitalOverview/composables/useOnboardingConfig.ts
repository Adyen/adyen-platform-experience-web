import { computed, toValue, watch, type MaybeRefOrGetter } from 'vue';
import { useAsyncRequest } from '@integration-components/composables-vue';
import { useSessionAccountKey } from '@integration-components/composables-vue/useSessionAccountKey';
import { useConfigContext } from '@integration-components/core/vue';
import type { IOnboardingConfiguration } from '@integration-components/types';

export const useOnboardingConfig = (isEnabled: MaybeRefOrGetter<boolean>, onError: () => void) => {
    const config = useConfigContext();
    const sessionAccountKey = useSessionAccountKey();
    const request = useAsyncRequest<IOnboardingConfiguration>();
    const getOnboardingConfiguration = computed(() => config.endpoints.getOnboardingConfiguration);

    watch(
        [() => toValue(isEnabled), getOnboardingConfiguration, sessionAccountKey],
        ([enabled, endpoint, accountKey], [, , previousAccountKey]: [unknown?, unknown?, string?] = []) => {
            request.abort();
            if (accountKey !== previousAccountKey) request.reset();

            if (!enabled || !endpoint || !accountKey) {
                return;
            }

            void request.execute(signal => endpoint({ signal }, { path: { accountKey } }));
        },
        { immediate: true }
    );

    watch(request.error, error => {
        if (error) {
            onError();
        }
    });

    return {
        isFetchingOnboardingConfiguration: request.isLoading,
        onboardingConfiguration: request.data,
    } as const;
};
