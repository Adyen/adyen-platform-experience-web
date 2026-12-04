<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
    getEstimatedTerms,
    getOfferForTerm,
    getOffersByTerm,
    sharedCapitalOfferAnalyticsEventProperties,
    SHARED_CONTRACT_KEYS,
    type EnhancedCapitalState,
    getDefaultAmountValue,
    getDefaultTerm,
    getAvailableTerms,
    adjustSelectedTerm,
} from '@integration-components/capital/domain';
import { useCoreContext, useEventDispatcherContext } from '@integration-components/core/vue';
import { useOffers } from '../../composables/useOffers';
import { useCreateOffer } from '../../composables/useCreateOffer';
import type { IDynamicOffersConfig, IOffer } from '@integration-components/types';
import { BentoButtonActions, type BentoButtonActionsList, BentoLoadingSkeletonShape, BentoTypography } from '@adyen/bento-vue3';
import { useContractCopy } from '../../../shared/composables/useContractCopy';
import AmountSelector from '../AmountSelector/AmountSelector.vue';
import CapitalError from '../../../shared/CapitalError.vue';
import OfferSelectionDetails from '../OfferSelectionDetails.vue';
import RegulatoryNotice from '../RegulatoryNotice/RegulatoryNotice.vue';
import RenewalHighlights from '../RenewalHighlights/RenewalHighlights.vue';
import TermSelector from '../TermSelector/TermSelector.vue';
import { CONTRACT_KEYS } from './contractKeys';
import styles from './OfferSelection.module.scss';
import EmptyOfferState from '../../../shared/EmptyOfferState.vue';

const props = defineProps<{
    capitalState: EnhancedCapitalState;
    dynamicOfferConfig: IDynamicOffersConfig;
    createdOffer: IOffer | undefined;
    onContactSupport?: () => void;
    onOfferCreate: (offer: IOffer) => void;
}>();

const { i18n } = useCoreContext();
const userEvents = useEventDispatcherContext();
const contractType = computed(() => props.dynamicOfferConfig.contractType);
const { getContractCopy } = useContractCopy(contractType);
const renewableGrant = computed(() => props.capitalState.renewableGrants?.[0]);
const isEarlyRenewal = computed(() => !!renewableGrant.value);
const estimatedTerms = computed(() => getEstimatedTerms(props.dynamicOfferConfig));
const hasSingleTerm = computed(() => estimatedTerms.value.length === 1);

const amountValue = ref<number>(props.createdOffer?.grantAmount.value ?? getDefaultAmountValue(props.dynamicOfferConfig));
const isAmountChanging = ref(false);
const {
    cancelRequest,
    data: offers,
    error: offersError,
    isLoading: areOffersLoading,
    isRequestPending: isOffersRequestPending,
    requestOffers,
} = useOffers(
    () => props.dynamicOfferConfig,
    () => amountValue.value
);
const areAmountAndOffersUpdating = computed(() => isAmountChanging.value || areOffersLoading.value || isOffersRequestPending.value);
const areDetailsLoading = computed(() => !selectedOffer.value || areAmountAndOffersUpdating.value);
const hasNoOffers = computed(() => offers.value?.offers.length === 0);
const offersByTerm = computed(() => getOffersByTerm(offers.value?.offers ?? []));
const availableTerms = computed(() => getAvailableTerms(offersByTerm.value));
const term = ref<number | undefined>(props.createdOffer?.expectedRepaymentPeriodDays);
const selectedOffer = computed(() => (term.value === undefined ? undefined : getOfferForTerm(offersByTerm.value, term.value)));
const { error: createOfferError, isLoading: isCreateOfferLoading, createOffer } = useCreateOffer();
const contractTypeNotice = computed(() => getContractCopy(CONTRACT_KEYS.contractTypeNotice));
const expectedRepaymentPeriodDescription = computed(() => getContractCopy(SHARED_CONTRACT_KEYS.expectedRepaymentPeriodDescription));

// Initializes the selected term and adjusts it when it becomes unavailable
watch(
    [() => availableTerms.value, () => term.value],
    ([terms, selectedTerm]) => {
        if (!terms.length) return;

        let nextTerm: number | undefined;

        if (selectedTerm === undefined) {
            nextTerm = getDefaultTerm(terms);
        } else {
            nextTerm = terms.includes(selectedTerm) ? undefined : adjustSelectedTerm(terms, selectedTerm);
        }

        if (nextTerm !== undefined && nextTerm !== selectedTerm) {
            term.value = nextTerm;
        }
    },
    { immediate: true }
);

const handleAmountValueChange = (amount: number) => {
    cancelRequest();
    isAmountChanging.value = true;
    amountValue.value = amount;
};

const handleAmountValueChangeCommitted = (amount: number) => {
    requestOffers(amount);
    isAmountChanging.value = false;
};

const handleReview = async () => {
    if (!selectedOffer.value) return;

    try {
        const createdOffer = await createOffer(selectedOffer.value);
        if (createdOffer) {
            props.onOfferCreate(createdOffer);
        }
    } finally {
        userEvents.addEvent?.('Clicked button', {
            ...sharedCapitalOfferAnalyticsEventProperties,
            subCategory: 'Offer selection',
            label: 'Review request',
            isEarlyRenewal: isEarlyRenewal.value,
            contractType: contractType.value,
        });
    }
};

const actions = computed<BentoButtonActionsList>(() => {
    return [
        {
            title: i18n.get('capital.offer.selection.review'),
            disabled: areDetailsLoading.value,
            state: isCreateOfferLoading.value ? 'loading' : 'start',
            event: handleReview,
        },
    ];
});
</script>

<template>
    <div :class="styles.root" :aria-busy="areDetailsLoading" data-testid="capital-offer-selection">
        <CapitalError v-if="offersError || createOfferError" :error="createOfferError ?? offersError" :on-contact-support="props.onContactSupport" />
        <EmptyOfferState v-else-if="hasNoOffers" />
        <template v-else-if="amountValue">
            <BentoTypography v-if="contractTypeNotice" variant="body">
                {{ contractTypeNotice }}
            </BentoTypography>
            <AmountSelector
                :amount-value="amountValue"
                :dynamic-offer-config="dynamicOfferConfig"
                :is-early-renewal="isEarlyRenewal"
                :on-amount-value-change="handleAmountValueChange"
                :on-amount-value-change-committed="handleAmountValueChangeCommitted"
            />
            <RenewalHighlights
                v-if="renewableGrant"
                :contract-type="contractType"
                :new-grant-amount-value="amountValue"
                :remaining-grant-amount="renewableGrant.remainingGrantAmount"
            />
            <TermSelector
                v-if="estimatedTerms.length > 1"
                :are-available-terms-loading="areAmountAndOffersUpdating"
                :contract-type="contractType"
                :estimated-terms="estimatedTerms"
                :is-early-renewal="isEarlyRenewal"
                :offers-by-term="offersByTerm"
                :term="term"
                @term-change="value => (term = value)"
            />
            <BentoLoadingSkeletonShape v-if="areDetailsLoading" variant="rectangle" height="208px" width="100%" />
            <OfferSelectionDetails
                v-else-if="selectedOffer"
                :contract-type="contractType"
                :has-expected-repayment-period="hasSingleTerm"
                :offer="selectedOffer"
            />
            <BentoTypography v-if="expectedRepaymentPeriodDescription" variant="caption">
                {{ expectedRepaymentPeriodDescription }}
            </BentoTypography>
            <RegulatoryNotice :contract-type="contractType" :region="props.capitalState.region" />
            <BentoButtonActions :actions="actions" />
        </template>
    </div>
</template>
