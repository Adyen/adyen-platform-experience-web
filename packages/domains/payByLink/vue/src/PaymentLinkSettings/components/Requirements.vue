<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { BentoModal, BentoModalFullscreen, type BentoButtonActionsList } from '@adyen/bento-vue3';
import { useResponsiveContainer, containerQueries } from '@integration-components/composables-vue';
import { useCoreContext } from '@integration-components/core/vue';
import { useTermsRequirementsConfig } from '../composables/useTermsRequirementsConfig';
import RequirementsContent from './RequirementsContent.vue';

const props = defineProps<{
    termsAndConditionsUrl?: string;
}>();

const emit = defineEmits<{
    goBack: [];
    acceptRequirements: [];
}>();

const { i18n } = useCoreContext();
const { termsRequirementsConfig, getTermsRequirementsConfig } = useTermsRequirementsConfig();
const isMobile = useResponsiveContainer(containerQueries.down.xs);

onMounted(() => {
    void getTermsRequirementsConfig();
});

function onFullscreenOpenChange(isOpen: boolean) {
    if (!isOpen) {
        emit('goBack');
    }
}

function onAcceptRequirements() {
    emit('acceptRequirements');
    emit('goBack');
}

const actionButtons = computed<BentoButtonActionsList>(() => {
    const actions: BentoButtonActionsList = [];

    if (props.termsAndConditionsUrl) {
        actions.push({
            title: i18n.get('payByLink.settings.requirements.confirmRequirements'),
            event: onAcceptRequirements,
            variant: 'primary',
        });
    }

    actions.push({
        title: i18n.get('payByLink.settings.requirements.dismiss'),
        event: () => emit('goBack'),
        variant: 'secondary',
    });

    return actions;
});
</script>

<template>
    <BentoModalFullscreen
        v-if="isMobile"
        :is-open="true"
        :title="i18n.get(termsRequirementsConfig.titleKey)"
        @update:is-open="onFullscreenOpenChange"
    >
        <RequirementsContent :config="termsRequirementsConfig" :action-buttons="actionButtons" />
    </BentoModalFullscreen>

    <BentoModal v-else :is-open="true" :is-dismissible="true" size="large" @close-modal="emit('goBack')">
        {{ i18n.get(termsRequirementsConfig.titleKey) }}
        <template #content>
            <RequirementsContent :config="termsRequirementsConfig" :action-buttons="actionButtons" />
        </template>
    </BentoModal>
</template>
