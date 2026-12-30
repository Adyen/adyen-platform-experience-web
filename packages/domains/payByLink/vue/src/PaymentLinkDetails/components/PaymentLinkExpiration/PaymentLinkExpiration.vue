<script setup lang="ts">
import { computed, ref } from 'vue';
import { BentoAlert, BentoButtonActions, BentoTypography, type BentoButtonActionsList } from '@adyen/bento-vue3';
import { getBentoLoadingActionState } from '@integration-components/composables-vue';
import { useSessionAccountKey } from '@integration-components/composables-vue/useSessionAccountKey';
import { useConfigContext, useCoreContext, useModalContext } from '@integration-components/core/vue';
import { isFunction } from '@integration-components/utils';
import type { IPaymentLinkDetails } from '@integration-components/types';
import styles from './PaymentLinkExpiration.module.scss';

const props = defineProps<{
    paymentLink: IPaymentLinkDetails;
    onCancel: () => void;
    onExpirationSuccess: () => void;
}>();

const { i18n } = useCoreContext();
const { withinModal } = useModalContext();
const config = useConfigContext();
const sessionAccountKey = useSessionAccountKey();

const isLoading = ref(false);
const hasError = ref(false);

async function handleConfirmExpire() {
    const fn = config.endpoints.expirePayByLinkPaymentLink;
    const accountKey = sessionAccountKey.value;
    if (!isFunction(fn) || !accountKey || isLoading.value) return;

    isLoading.value = true;
    hasError.value = false;
    try {
        await fn({}, { path: { accountKey, paymentLinkId: props.paymentLink.linkInformation.paymentLinkId } });
        props.onExpirationSuccess();
    } catch {
        hasError.value = true;
    } finally {
        isLoading.value = false;
    }
}

const actionButtons = computed<BentoButtonActionsList>(() => [
    {
        title: i18n.get('payByLink.details.expiration.confirmExpiration'),
        event: handleConfirmExpire,
        variant: 'primary',
        ...getBentoLoadingActionState(isLoading.value),
    },
    {
        title: i18n.get('payByLink.common.goBack.label'),
        event: () => props.onCancel(),
        variant: 'secondary',
        disabled: isLoading.value,
    },
]);
</script>

<template>
    <div :class="styles.root">
        <BentoTypography v-if="!withinModal" el="h2" variant="subtitle" stronger>
            {{ i18n.get('payByLink.details.expiration.title') }}
        </BentoTypography>

        <BentoTypography variant="body">
            {{ i18n.get('payByLink.details.expiration.description') }}
        </BentoTypography>

        <BentoAlert v-if="hasError" type="critical" role="alert">
            {{ i18n.get('payByLink.details.expiration.error.title') }}
            <template #description>
                {{ i18n.get('payByLink.details.expiration.error.description') }}
            </template>
        </BentoAlert>

        <BentoButtonActions :actions="actionButtons" />
    </div>
</template>
