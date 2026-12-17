import { computed, onScopeDispose, ref, toValue, watch, type MaybeRefOrGetter } from 'vue';
import { getMissingActions, getNextPollingInterval, shouldPollMissingActions } from '@integration-components/capital/domain';
import { useConfigContext } from '@integration-components/core/vue';
import { useSessionAccountKey } from '@integration-components/composables-vue/useSessionAccountKey';
import type { IMissingAction } from '@integration-components/types';
import { isFunction } from '@integration-components/utils';
import { usePollingConfig } from './usePollingConfig';

type UseMissingActionsPollingParams = {
    grantId: MaybeRefOrGetter<string>;
    initialMissingActions: MaybeRefOrGetter<IMissingAction[]>;
};

// Polls for missing actions because AnaCredit resolves slower than SignToS, allowing both to be rendered together.
export const useMissingActionsPolling = ({ grantId, initialMissingActions }: UseMissingActionsPollingParams) => {
    const config = useConfigContext();
    const sessionAccountKey = useSessionAccountKey();
    const { fetchPollingConfig, pollingConfig } = usePollingConfig();
    const resolvedGrantId = computed(() => toValue(grantId));
    const resolvedInitialMissingActions = computed(() => toValue(initialMissingActions));
    const getGrants = computed(() => config.endpoints.getGrants);
    const shouldPoll = computed(() => shouldPollMissingActions(resolvedInitialMissingActions.value));
    const missingActions = ref<IMissingAction[]>(resolvedInitialMissingActions.value);
    const isPollingComplete = ref(!shouldPoll.value);
    const isFetching = ref(false);
    let pollCount = 0;
    let pollStartTime = 0;
    let pollingTimeout: ReturnType<typeof setTimeout> | undefined;
    let abortController: AbortController | undefined;

    const clearPollingTimeout = () => {
        if (pollingTimeout) {
            clearTimeout(pollingTimeout);
            pollingTimeout = undefined;
        }
    };

    const cancelPolling = () => {
        clearPollingTimeout();
        abortController?.abort();
        abortController = undefined;
        isFetching.value = false;
    };

    const forcePollingComplete = () => {
        cancelPolling();
        isPollingComplete.value = true;
    };

    const pollMissingActions = async () => {
        const endpoint = getGrants.value;
        const accountKey = sessionAccountKey.value;

        if (!isFunction(endpoint) || !accountKey) {
            forcePollingComplete();
            return;
        }

        isFetching.value = true;
        abortController = new AbortController();
        const { signal } = abortController;

        try {
            const grantsResponse = await endpoint({ signal }, { path: { accountKey } });
            if (signal.aborted) return;
            pollCount += 1;
            missingActions.value = getMissingActions(grantsResponse, resolvedGrantId.value, resolvedInitialMissingActions.value);

            const elapsedTime = Date.now() - pollStartTime;
            const nextPollingInterval = getNextPollingInterval(missingActions.value, pollCount, elapsedTime, pollingConfig.value.missingActions);

            if (!nextPollingInterval) {
                isPollingComplete.value = true;
                return;
            }

            pollingTimeout = setTimeout(() => {
                void pollMissingActions();
            }, nextPollingInterval);
        } catch {
            if (!signal.aborted) forcePollingComplete();
        } finally {
            if (!signal.aborted) isFetching.value = false;
        }
    };

    const startPolling = () => {
        cancelPolling();
        pollCount = 0;
        pollStartTime = 0;
        missingActions.value = resolvedInitialMissingActions.value;
        isPollingComplete.value = !shouldPoll.value;

        if (!shouldPoll.value || !sessionAccountKey.value) {
            return;
        }

        pollStartTime = Date.now();
        pollingTimeout = setTimeout(() => {
            void pollMissingActions();
        }, pollingConfig.value.missingActions.initialIntervalMs);
    };

    watch(
        [resolvedGrantId, resolvedInitialMissingActions, pollingConfig, sessionAccountKey],
        () => {
            startPolling();
        },
        { immediate: true, deep: true }
    );

    void fetchPollingConfig();
    onScopeDispose(cancelPolling);

    return { forcePollingComplete, isFetching, isPollingComplete, missingActions };
};
