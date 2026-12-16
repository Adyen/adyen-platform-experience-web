<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { BentoAlert, BentoButtonActions, BentoCheckbox, BentoTypography, type BentoButtonActionsList } from '@adyen/bento-vue3';
import SuccessIcon from '@adyen/ui-assets-icons-40/vue/checkmark-circle-filled';
import { getBentoLoadingActionState, ResponsiveButtonActions, useSessionAccountKey } from '@integration-components/composables-vue';
import { useConfigContext, useCoreContext } from '@integration-components/core/vue';
import { DISPUTE_TYPE } from '@integration-components/disputes/domain';
import { isFunction } from '@integration-components/utils';
import { useDisputeFlow } from '../composables/useDisputeFlow';
import type { DisputeManagementComponentProps } from '../types';
import flowStyles from './DisputeFlow.module.scss';
import styles from './AcceptDisputeFlow.module.scss';

const props = defineProps<{
    onAccept?: DisputeManagementComponentProps['onAccept'];
}>();

const config = useConfigContext();
const sessionAccountKey = useSessionAccountKey();
const acceptDispute = computed(() => config.endpoints?.acceptDispute);

const { i18n } = useCoreContext();
const { dispute, clearStates, goBack } = useDisputeFlow();
const cachedDispute = ref(dispute.value);

watch(
    dispute,
    nextDispute => {
        if (nextDispute) cachedDispute.value = nextDispute;
    },
    { immediate: true }
);

const disputePspReference = computed(() => cachedDispute.value?.dispute.pspReference);
const isRequestForInformation = computed(() => cachedDispute.value?.dispute.type === DISPUTE_TYPE.REQUEST_FOR_INFORMATION);

const termsAgreed = ref(false);
const disputeAccepted = ref(false);
const isLoading = ref(false);
const callbackCalled = ref(false);

const acceptedLabel = computed(() =>
    isRequestForInformation.value
        ? i18n.get('disputes.management.accept.requestForInformation.accepted')
        : i18n.get('disputes.management.accept.chargeback.accepted')
);
const acceptDisclaimer = computed(() =>
    isRequestForInformation.value
        ? i18n.get('disputes.management.accept.requestForInformation.disclaimer')
        : i18n.get('disputes.management.accept.chargeback.disclaimer')
);
const acceptTitle = computed(() =>
    isRequestForInformation.value
        ? i18n.get('disputes.management.accept.requestForInformation.title')
        : i18n.get('disputes.management.accept.chargeback.title')
);
const acceptButtonTitle = computed(() =>
    isRequestForInformation.value
        ? i18n.get('disputes.management.accept.requestForInformation.accept')
        : i18n.get('disputes.management.accept.chargeback.accept')
);
const interactionsDisabled = computed(() => isLoading.value || disputeAccepted.value);
const canAcceptDispute = computed(
    () =>
        termsAgreed.value &&
        !interactionsDisabled.value &&
        isFunction(acceptDispute.value) &&
        !!disputePspReference.value &&
        !!sessionAccountKey.value
);
const actionButtons = computed(() => [
    {
        title: acceptButtonTitle.value,
        ...getBentoLoadingActionState(isLoading.value, !canAcceptDispute.value),
        event: acceptDisputeCallback,
    },
    {
        title: i18n.get('disputes.common.goBack.label'),
        disabled: isLoading.value,
        event: goBack,
        variant: 'secondary',
    },
]);
const resultActionButtons = computed<BentoButtonActionsList>(() => [
    {
        title: i18n.get('disputes.management.actions.showDetails'),
        event: goBack,
        variant: 'secondary',
    },
]);

const acceptError = ref(false);

async function acceptDisputeCallback() {
    const acceptDisputeFn = acceptDispute.value;
    const pspReference = disputePspReference.value;
    const accountKey = sessionAccountKey.value;
    if (!canAcceptDispute.value || !isFunction(acceptDisputeFn) || !pspReference || !accountKey) return;

    isLoading.value = true;
    acceptError.value = false;
    try {
        await acceptDisputeFn({}, { path: { accountKey, disputePspReference: pspReference } });
        clearStates();
        disputeAccepted.value = true;
    } catch {
        acceptError.value = true;
    } finally {
        isLoading.value = false;
    }
}

watch(disputeAccepted, accepted => {
    const pspReference = disputePspReference.value;
    if (!accepted || callbackCalled.value || !pspReference || !isFunction(props.onAccept)) return;
    callbackCalled.value = true;
    props.onAccept({ id: pspReference });
});
</script>

<template>
    <div :class="flowStyles.container">
        <div v-if="disputeAccepted" :class="flowStyles.success">
            <SuccessIcon :class="flowStyles.successIcon" data-testid="accept-dispute-success-icon" aria-hidden="true" />
            <BentoTypography variant="title">
                {{ acceptedLabel }}
            </BentoTypography>
            <ResponsiveButtonActions :actions="resultActionButtons" />
        </div>
        <template v-else>
            <BentoTypography el="h2" variant="title">
                {{ acceptTitle }}
            </BentoTypography>
            <BentoTypography variant="body">
                {{ acceptDisclaimer }}
            </BentoTypography>
            <div :class="styles.input">
                <BentoCheckbox v-model="termsAgreed" :disabled="interactionsDisabled" required>
                    {{ i18n.get('disputes.management.accept.agree') }}
                </BentoCheckbox>
            </div>
            <BentoAlert v-if="acceptError" type="critical" role="alert">
                <template #description>
                    {{ i18n.get('disputes.management.errors.unavailable') }}
                </template>
            </BentoAlert>
            <div :class="flowStyles.actions">
                <BentoButtonActions :actions="actionButtons as BentoButtonActionsList" />
            </div>
        </template>
    </div>
</template>
