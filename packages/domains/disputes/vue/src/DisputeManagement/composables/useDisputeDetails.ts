import { computed, onUnmounted, ref, watch } from 'vue';
import { useConfigContext } from '@integration-components/core/vue';
import { useSessionAccountKey } from '@integration-components/composables-vue/useSessionAccountKey';
import { isFunction } from '@integration-components/utils';
import type { IDisputeDetail } from '@integration-components/types/api/models/disputes';

interface UseDisputeDetailsProps {
    disputeId: string;
    fetchEnabled: boolean;
}

export type DisputeError = Error & {
    errorCode?: string;
    requestId?: string;
};

export function useDisputeDetails(props: () => UseDisputeDetailsProps) {
    const config = useConfigContext();
    const sessionAccountKey = useSessionAccountKey();
    const data = ref<IDisputeDetail | undefined>(undefined);
    const error = ref<DisputeError | undefined>(undefined);
    const isFetching = ref(false);
    let abortController: AbortController | null = null;

    const getDisputeDetail = computed(() => config.endpoints.getDisputeDetail);
    const canFetch = computed(() => isFunction(getDisputeDetail.value) && props().fetchEnabled && !!sessionAccountKey.value);

    async function runFetch() {
        const fn = getDisputeDetail.value;
        const accountKey = sessionAccountKey.value;
        const { disputeId } = props();
        if (!isFunction(fn) || !canFetch.value || !disputeId || !accountKey) return;

        if (abortController) abortController.abort();
        abortController = new AbortController();
        const { signal } = abortController;

        isFetching.value = true;
        error.value = undefined;

        try {
            const json = await fn({ signal }, { path: { accountKey, disputePspReference: disputeId } });
            if (!signal.aborted) {
                data.value = json as IDisputeDetail;
            }
        } catch (e) {
            if (!signal.aborted) {
                error.value = e as DisputeError;
            }
        } finally {
            if (!signal.aborted) {
                isFetching.value = false;
            }
        }
    }

    const fetchKey = computed(() => {
        if (!canFetch.value) return null;
        return JSON.stringify({ disputeId: props().disputeId, accountKey: sessionAccountKey.value });
    });

    watch(
        fetchKey,
        newKey => {
            abortController?.abort();
            data.value = undefined;
            if (!newKey) {
                isFetching.value = false;
                return;
            }
            void runFetch();
        },
        { immediate: true }
    );

    onUnmounted(() => {
        if (abortController) abortController.abort();
    });

    return { data, error, isFetching, refetch: runFetch } as const;
}
