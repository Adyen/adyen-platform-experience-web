<script setup lang="ts">
import PaymentLinksOverview from './PaymentLinksOverview.vue';
import { useStores } from '../composables/useStores';
import { usePaymentLinkFilterOptions } from '../composables/usePaymentLinkFilterOptions';
import type { PaymentLinksOverviewComponentProps } from '../types';

const props = defineProps<PaymentLinksOverviewComponentProps>();
const { allStores, filteredStores, isFetching: isStoresLoading, error: storeError } = useStores(() => props.storeIds);
const { filters: filterOptions, isFetching: isFilterOptionsLoading, error: filterOptionsError } = usePaymentLinkFilterOptions();
</script>

<template>
    <PaymentLinksOverview
        :pagination="props.pagination"
        :store-ids="props.storeIds"
        :on-record-selection="props.onRecordSelection"
        :on-contact-support="props.onContactSupport"
        :payment-link-creation="props.paymentLinkCreation"
        :on-settings-save="props.onSettingsSave"
        :on-settings-save-error="props.onSettingsSaveError"
        :stores="filteredStores"
        :all-stores="allStores"
        :is-filters-loading="isStoresLoading || isFilterOptionsLoading"
        :store-error="storeError"
        :filter-options="filterOptions"
        :filter-options-error="filterOptionsError"
    />
</template>
