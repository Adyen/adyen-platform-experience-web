<script setup lang="ts">
import { computed, ref } from 'vue';
import { useCoreContext, useEventDispatcherContext } from '@integration-components/core/vue';
import { OnSubmitCallback } from '@integration-components/capital/domain';
import type { BentoButtonActionsList } from '@adyen/bento-vue3';
import { IGrant } from '@integration-components/types';
import { CapitalOverviewComponentProps } from '../../types';
import { useEnhancedCapitalState } from '../../../shared/composables/useEnhancedCapitalState';
import CapitalHeader from '../../../shared/CapitalHeader/CapitalHeader.vue';
import GrantList from '../GrantList/GrantList.vue';
import CapitalError from '../../../shared/CapitalError.vue';
import OfferAlert from '../OfferAlert/OfferAlert.vue';
import { sharedCapitalOverviewAnalyticsEventProperties } from '../../../../../domain/src/CapitalOverview/constants';
import { ComponentShell, ComponentShellState, useLandedPageEvent } from '@integration-components/composables-vue';
import { CONTRACT_KEYS } from './contractKeys';
import styles from './CapitalOverview.module.scss';
import OfferModal from '../OfferModal.vue';
import UnsupportedRegionState from '../../../shared/UnsupportedRegionState.vue';
import CapitalOverviewLoadingSkeleton from '../CapitalOverviewLoadingSkeleton/CapitalOverviewLoadingSkeleton.vue';

const props = defineProps<CapitalOverviewComponentProps>();

const { i18n } = useCoreContext();
const userEvents = useEventDispatcherContext();
const requestedGrant = ref<IGrant>();
const { capitalState, error, isLoading } = useEnhancedCapitalState(() => true, requestedGrant);
const offerContractType = computed(() => capitalState.value?.dynamicOfferConfig?.contractType);
const isEarlyRenewal = computed(() => !!capitalState.value?.renewableGrants.length);
const isOfferModalOpen = ref(false);
const shouldTrackOfferClose = ref(true);
const shellState = computed<ComponentShellState>(() => (isLoading.value ? 'loading' : 'ready'));
const providerInfo = computed(() => {
    const key = `capital.common.providerInfo.${capitalState.value?.region}`;
    return i18n.has(key) ? i18n.get(key) : undefined;
});

useLandedPageEvent(
    () => ({
        ...sharedCapitalOverviewAnalyticsEventProperties,
        subCategory: 'Grants overview',
        hasGrants: capitalState.value?.hasGrants,
        hasOffer: !!capitalState.value?.dynamicOfferConfig,
        isEarlyRenewal: isEarlyRenewal.value,
        offerContractType: offerContractType.value ?? null,
    }),
    () => !error.value && !!capitalState.value?.isRegionSupported
);

const openOfferModal = () => {
    isOfferModalOpen.value = true;
    shouldTrackOfferClose.value = true;
    userEvents.addEvent?.('Clicked button', {
        ...sharedCapitalOverviewAnalyticsEventProperties,
        subCategory: 'Grants overview',
        label: 'Open offer',
        isEarlyRenewal: isEarlyRenewal.value,
        contractType: offerContractType.value,
    });
};

const closeOfferModal = () => {
    isOfferModalOpen.value = false;

    if (!shouldTrackOfferClose.value) return;

    userEvents.addEvent?.('Clicked button', {
        ...sharedCapitalOverviewAnalyticsEventProperties,
        subCategory: 'Offer',
        label: 'Dismiss offer',
        contractType: offerContractType.value,
    });
};

const handleSubmit: OnSubmitCallback = (data, renewsGrantId) => {
    requestedGrant.value = { ...data, renewsGrantId };
    shouldTrackOfferClose.value = false;
    closeOfferModal();
};

const headerActions = computed<BentoButtonActionsList | undefined>(() => {
    const dynamicOfferConfig = capitalState.value?.dynamicOfferConfig;
    if (error.value || !capitalState.value?.isRegionSupported || !dynamicOfferConfig) return undefined;
    const titleKeys = capitalState.value.hasGrants ? CONTRACT_KEYS.requestNewGrant : CONTRACT_KEYS.requestFirstGrant;
    return [{ title: i18n.get(titleKeys[dynamicOfferConfig.contractType]), event: openOfferModal }];
});
</script>

<template>
    <div :class="styles.root">
        <ComponentShell :state="shellState">
            <template #loading>
                <CapitalOverviewLoadingSkeleton />
            </template>
            <CapitalHeader :actions="headerActions" :subtitle="providerInfo" :title="i18n.get('capital.common.title')" />
            <CapitalError v-if="error" :error="error" :on-contact-support="props.onContactSupport" />
            <template v-else-if="capitalState">
                <UnsupportedRegionState v-if="!capitalState.isRegionSupported" />
                <template v-else>
                    <OfferAlert
                        v-if="capitalState.dynamicOfferConfig"
                        :dynamic-offer-config="capitalState.dynamicOfferConfig"
                        :has-grants="capitalState.hasGrants"
                        :is-early-renewal="isEarlyRenewal"
                    />
                    <GrantList :capital-state="capitalState" :requested-grant="requestedGrant" :on-contact-support="props.onContactSupport" />
                </template>
            </template>
        </ComponentShell>
    </div>
    <OfferModal :is-open="isOfferModalOpen" :on-close="closeOfferModal" :on-contact-support="props.onContactSupport" :on-submit="handleSubmit" />
</template>
