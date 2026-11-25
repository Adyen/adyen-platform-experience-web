import { computed, ref, toValue, type MaybeRefOrGetter } from 'vue';
import type { CdnFetcher } from '@integration-components/core';
import { useCoreContext } from '@integration-components/core/vue';
import { getArrivalTime, getArrivalTimes, LOCAL_ARRIVAL_TIMES, type CashOutArrivalTimes } from '@integration-components/cashOut/domain';

// Loaded once per CDN fetcher, so the components of a page, such as the request and its success screen, share one request.
const loadedArrivalTimes = new WeakMap<CdnFetcher, Promise<CashOutArrivalTimes>>();

const loadArrivalTimes = (getCdnConfig: CdnFetcher) => {
    let arrivalTimes = loadedArrivalTimes.get(getCdnConfig);
    if (!arrivalTimes) {
        arrivalTimes = getArrivalTimes(getCdnConfig).catch(() => LOCAL_ARRIVAL_TIMES);
        loadedArrivalTimes.set(getCdnConfig, arrivalTimes);
    }
    return arrivalTimes;
};

/**
 * The sentence of the screen that tells when a cashOut in the currency usually arrives: the summary of the request, or its success
 * screen. Each unit has a whole sentence, so translations can order it as their language needs. The bundled arrival times apply until
 * the CDN gives its own.
 */
export const useArrivalTime = (currency: MaybeRefOrGetter<string | undefined>, screen: 'summary' | 'success') => {
    const { getCdnConfig, i18n } = useCoreContext();
    const arrivalTimes = ref<CashOutArrivalTimes>(LOCAL_ARRIVAL_TIMES);

    if (getCdnConfig) {
        void loadArrivalTimes(getCdnConfig).then(loaded => {
            arrivalTimes.value = loaded;
        });
    }

    return computed(() => {
        const arrivalTime = getArrivalTime(arrivalTimes.value, toValue(currency));
        const key = `cashOut.request.${screen}.arrivalTime.${arrivalTime.unit}` as const;
        return 'count' in arrivalTime ? i18n.get(key, { values: { count: arrivalTime.count }, count: arrivalTime.count }) : i18n.get(key);
    });
};
