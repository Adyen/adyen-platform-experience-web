<script setup lang="ts">
import { computed } from 'vue';
import { BentoAlert, BentoButton } from '@adyen/bento-vue3';
import { useCoreContext } from '@integration-components/core/vue';
import type { IContractType, IMissingAction } from '@integration-components/types';
import { GRANT_ACTION_CONFIGS } from '../../../../domain/src/CapitalOverview/constants';
import { useActionsAlertTitles } from '../composables/useActionsAlertTitles';
import { useHostedAction } from '../composables/useHostedAction';

const props = defineProps<{
    contractType: IContractType;
    expirationDate?: string;
    missingActions: IMissingAction[];
}>();

const { i18n, refreshComponent } = useCoreContext();
const { error, handleActionClick, loadingAction } = useHostedAction(() => props.contractType);

const alertTitles = useActionsAlertTitles(
    () => props.expirationDate,
    () => props.contractType
);
const alertTitle = computed(() => (props.missingActions.length > 1 ? alertTitles.value.multiple : alertTitles.value.single));
</script>

<template>
    <BentoAlert v-if="error" type="critical">
        {{ i18n.get('capital.overview.grantAlerts.somethingWentWrong') }}
        <template #actions>
            <BentoButton variant="tertiary" @click="refreshComponent">
                {{ i18n.get('capital.common.refresh.label') }}
            </BentoButton>
        </template>
    </BentoAlert>
    <BentoAlert v-else type="warning">
        {{ alertTitle }}
        <template #actions>
            <BentoButton
                v-for="action in props.missingActions"
                :key="action.type"
                variant="tertiary"
                :disabled="!!loadingAction"
                :state="loadingAction === action.type ? 'loading' : undefined"
                @click="handleActionClick(action.type)"
            >
                {{ i18n.get(GRANT_ACTION_CONFIGS[action.type].buttonLabelKey) }}
            </BentoButton>
        </template>
    </BentoAlert>
</template>
