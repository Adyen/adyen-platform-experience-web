<script setup lang="ts">
import { computed } from 'vue';
import { BentoTab, BentoTabs, BentoTypography } from '@adyen/bento-vue3';
import {
    getRenewableGrantDetails,
    type EnhancedCapitalState,
    sharedCapitalOfferAnalyticsEventProperties,
    SHARED_CONTRACT_KEYS,
} from '@integration-components/capital/domain';
import { useEventDispatcherContext } from '@integration-components/core/vue';
import type { IContractType, IOffer } from '@integration-components/types';
import { useContractCopy } from '../../../shared/composables/useContractCopy';
import { useFinancingDetailItems, type FinancingDetailItemKey } from '../../composables/useFinancingDetailItems';
import FinancingDetailList from '../FinancingDetailList/FinancingDetailList.vue';
import { CONTRACT_KEYS } from './contractKeys';
import styles from './OfferSummaryDetails.module.scss';

const props = defineProps<{
    capitalState: EnhancedCapitalState;
    contractType: IContractType;
    grantOffer: IOffer;
    hasBalanceAccountError?: boolean;
}>();

const { getContractCopy } = useContractCopy(() => props.contractType);
const userEvents = useEventDispatcherContext();
const { getItems } = useFinancingDetailItems(() => props.contractType);
const renewableGrantDetails = computed(() => getRenewableGrantDetails(props.capitalState));
const isEarlyRenewal = computed(() => !!renewableGrantDetails.value);
const itemKeys = computed(
    () =>
        [
            ...(isEarlyRenewal.value ? ['financing', 'fees', 'totalRepaymentAmount'] : []),
            'dailyRepaymentRate',
            'annualPercentageRate',
            'repaymentThreshold',
            'expectedRepaymentPeriod',
            'maximumRepaymentDate',
            'account',
        ] as FinancingDetailItemKey[]
);

const offerItems = computed(() => getItems(props.grantOffer, itemKeys.value));
const renewableGrantItems = computed(() => (renewableGrantDetails.value ? getItems(renewableGrantDetails.value, itemKeys.value) : []));

const handleActiveTabIndexUpdate = (index: number) => {
    userEvents.addEvent?.('Moved tabs', {
        ...sharedCapitalOfferAnalyticsEventProperties,
        subCategory: 'Offer summary',
        selectedTab: index === 0 ? 'New' : 'Current',
        contractType: props.contractType,
    });
};
</script>

<template>
    <section>
        <BentoTabs v-if="isEarlyRenewal" @update:active-tab-index="handleActiveTabIndexUpdate($event)">
            <BentoTab :title="getContractCopy(CONTRACT_KEYS.newGrantTab)">
                <FinancingDetailList :has-balance-account-error="props.hasBalanceAccountError" :items="offerItems" :class="styles.list" />
            </BentoTab>
            <BentoTab :title="getContractCopy(CONTRACT_KEYS.currentGrantTab)">
                <FinancingDetailList :has-balance-account-error="props.hasBalanceAccountError" :items="renewableGrantItems" :class="styles.list" />
            </BentoTab>
        </BentoTabs>
        <template v-else>
            <BentoTypography variant="body" strongest>
                {{ getContractCopy(SHARED_CONTRACT_KEYS.termsTitle) }}
            </BentoTypography>
            <FinancingDetailList :has-balance-account-error="props.hasBalanceAccountError" :items="offerItems" :class="styles.list" />
        </template>
    </section>
</template>
