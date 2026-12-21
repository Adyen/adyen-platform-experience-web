<script setup lang="ts">
import { computed, inject, onUnmounted, ref, watch, watchEffect } from 'vue';
import { BentoAlert, BentoButtonActions, BentoModal, type BentoButtonActionsList } from '@adyen/bento-vue3';
import CheckmarkIcon from '@adyen/ui-assets-icons-24/vue/checkmark-circle';
import { getMissingActionsMetadata } from '@integration-components/capital/domain';
import { type ThemeMode, useConfigContext, useCoreContext, useEventDispatcherContext } from '@integration-components/core/vue';
import { COMPONENT_REF_KEY } from '@integration-components/core/vue/Context/constants';
import type { IContractType, IMissingAction, IMissingActionType } from '@integration-components/types';
import { THEME_MODE_ATTRIBUTE, THEME_ROOT_ATTRIBUTE } from '@integration-components/types/theme';
import { EMPTY_OBJECT } from '@integration-components/utils';
import { GRANT_ACTION_CONFIGS, sharedCapitalOverviewAnalyticsEventProperties } from '../../../../domain/src/CapitalOverview/constants';
import { useActionsAlertTitles } from '../composables/useActionsAlertTitles';

const props = defineProps<{
    contractType: IContractType;
    expirationDate?: string;
    legalEntityId: string;
    missingActions: IMissingAction[];
}>();

const emit = defineEmits<{
    complete: [];
}>();

const ANALYTICS_EVENT_DELAY_MS = 50;
const { i18n, environment: coreEnvironment } = useCoreContext();
const environment: string = coreEnvironment ? coreEnvironment : 'test';
const config = useConfigContext();
const userEvents = useEventDispatcherContext();
const activeAction = ref<IMissingActionType>();
const componentRef = inject(COMPONENT_REF_KEY, ref<HTMLElement | null>(null));
const themeMode = ref<ThemeMode>('light');
const completedActions = ref<IMissingActionType[]>([]);
const loadedActions = ref(new Set<IMissingActionType>());
const completedActionsWithoutDelay = new Set<IMissingActionType>();
const closeTimeouts = new Map<IMissingActionType, ReturnType<typeof setTimeout>>();

const missingActionsMetadata = computed(() => getMissingActionsMetadata(props.missingActions, completedActions.value));
const areActionsCompleted = computed(() => missingActionsMetadata.value.areActionsCompleted);
const alertTitles = useActionsAlertTitles(
    () => props.expirationDate,
    () => props.contractType
);
const alertTitle = computed(() => {
    if (areActionsCompleted.value) {
        return i18n.get('capital.overview.grantAlerts.actionsCompleted');
    }

    return props.missingActions.length > 1 ? alertTitles.value.multiple : alertTitles.value.single;
});
const actions = computed<BentoButtonActionsList>(() =>
    [...props.missingActions].reverse().map(action => {
        const actionConfig = GRANT_ACTION_CONFIGS[action.type];
        const isCompleted = completedActions.value.includes(action.type);

        return {
            event: () => handleActionButtonClick(action.type),
            iconLeft: isCompleted ? CheckmarkIcon : undefined,
            title: i18n.get(isCompleted ? actionConfig.successButtonLabelKey : actionConfig.buttonLabelKey),
            variant: missingActionsMetadata.value.primaryActionType === action.type ? 'primary' : 'secondary',
        };
    })
);

const fetchToken = async () => {
    const onboardingConfiguration = await config.endpoints.getOnboardingConfiguration?.(EMPTY_OBJECT);
    return { token: onboardingConfiguration?.token ?? '' };
};

const loadKycComponent = async (actionType: IMissingActionType) => {
    if (loadedActions.value.has(actionType)) {
        return;
    }

    if (actionType === 'AnaCredit') {
        await import('@adyen/kyc-components/business-financing');
    } else {
        await import('@adyen/kyc-components/terms-of-service-management');
    }

    loadedActions.value = new Set(loadedActions.value).add(actionType);
};

const close = () => {
    activeAction.value = undefined;
};

const completeAction = () => {
    if (activeAction.value && !completedActions.value.includes(activeAction.value)) {
        completedActions.value = [...completedActions.value, activeAction.value];
    }

    close();
};

const handleActionButtonClick = async (actionType: IMissingActionType) => {
    await loadKycComponent(actionType);
    activeAction.value = actionType;
    userEvents.addEvent?.('Clicked button', {
        ...sharedCapitalOverviewAnalyticsEventProperties,
        subCategory: 'Grant item',
        label: GRANT_ACTION_CONFIGS[actionType].eventLabel,
        contractType: props.contractType,
    });
};

const handleClose = (actionType: IMissingActionType, analyticsProperties: { label: string; subCategory: string }) => {
    // KYC emits `close` before `complete` after a successful submission.
    // Deferring the close keeps the element mounted long enough to receive the completion event.
    queueMicrotask(close);
    const existingTimeout = closeTimeouts.get(actionType);

    if (existingTimeout) {
        clearTimeout(existingTimeout);
        close();
    }

    closeTimeouts.set(
        actionType,
        setTimeout(() => {
            if (!completedActionsWithoutDelay.has(actionType)) {
                userEvents.addEvent?.('Clicked button', {
                    ...sharedCapitalOverviewAnalyticsEventProperties,
                    ...analyticsProperties,
                    contractType: props.contractType,
                });
                close();
            }

            completedActionsWithoutDelay.delete(actionType);
            closeTimeouts.delete(actionType);
        }, ANALYTICS_EVENT_DELAY_MS)
    );
};

const handleBusinessFinancingClose = () => {
    handleClose('AnaCredit', {
        subCategory: 'AnaCredit information',
        label: 'Dismiss AnaCredit information',
    });
};

const handleBusinessFinancingComplete = () => {
    completedActionsWithoutDelay.add('AnaCredit');
    completeAction();
    userEvents.addEvent?.('Clicked button', {
        ...sharedCapitalOverviewAnalyticsEventProperties,
        subCategory: 'AnaCredit information',
        label: 'Finish AnaCredit information',
        contractType: props.contractType,
    });
};

const handleTermsOfServiceClose = () => {
    handleClose('signToS', {
        subCategory: 'ToS',
        label: 'Dismiss ToS',
    });
};

const handleTermsOfServiceAccept = () => {
    userEvents.addEvent?.('Clicked button', {
        ...sharedCapitalOverviewAnalyticsEventProperties,
        subCategory: 'ToS',
        label: 'Sign ToS',
        contractType: props.contractType,
    });
};

const handleTermsOfServiceComplete = () => {
    completedActionsWithoutDelay.add('signToS');
    completeAction();
    userEvents.addEvent?.('Clicked button', {
        ...sharedCapitalOverviewAnalyticsEventProperties,
        subCategory: 'ToS',
        label: 'Finish ToS',
        contractType: props.contractType,
    });
};

// Core updates the theme root without re-rendering mounted components.
watchEffect(onCleanup => {
    if (!activeAction.value) return;

    const root = componentRef.value?.closest(`[${THEME_ROOT_ATTRIBUTE}]`);
    if (!root) return;

    const syncTheme = () => {
        themeMode.value = root.getAttribute(THEME_MODE_ATTRIBUTE) === 'dark' ? 'dark' : 'light';
    };
    syncTheme();
    const observer = new MutationObserver(syncTheme);
    observer.observe(root, { attributeFilter: [THEME_MODE_ATTRIBUTE] });
    onCleanup(() => observer.disconnect());
});

watch(areActionsCompleted, isComplete => {
    if (isComplete) {
        emit('complete');
    }
});

onUnmounted(() => {
    closeTimeouts.forEach(timeoutId => clearTimeout(timeoutId));
    closeTimeouts.clear();
});
</script>

<template>
    <BentoAlert :type="areActionsCompleted ? 'highlight' : 'warning'">
        {{ alertTitle }}
    </BentoAlert>
    <BentoButtonActions :actions="actions" layout="fill-container" />
    <BentoModal v-if="!!activeAction" :is-open="!!activeAction" :is-dismissible="false" :header-with-border="false" size="large" @close-modal="close">
        <template #content>
            <adyen-business-financing
                v-if="activeAction === 'AnaCredit'"
                :locale.prop="i18n.locale"
                :thememode.prop="themeMode"
                :environment.prop="environment"
                :fetchToken.prop="fetchToken"
                :rootlegalentityid.prop="props.legalEntityId"
                @complete="handleBusinessFinancingComplete"
                @close="handleBusinessFinancingClose"
            />
            <adyen-terms-of-service-management
                v-if="activeAction === 'signToS'"
                :locale.prop="i18n.locale"
                :thememode.prop="themeMode"
                :environment.prop="environment"
                :fetchToken.prop="fetchToken"
                :rootlegalentityid.prop="props.legalEntityId"
                @accept="handleTermsOfServiceAccept"
                @complete="handleTermsOfServiceComplete"
                @close="handleTermsOfServiceClose"
            />
        </template>
    </BentoModal>
</template>
