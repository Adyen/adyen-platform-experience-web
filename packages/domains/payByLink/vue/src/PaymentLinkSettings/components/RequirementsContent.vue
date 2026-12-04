<script setup lang="ts">
import { BentoButtonActions, BentoTypography, type BentoButtonActionsList } from '@adyen/bento-vue3';
import { useResponsiveContainer, containerQueries } from '@integration-components/composables-vue';
import { useCoreContext } from '@integration-components/core/vue';
import type { TermsRequirementsConfig } from '../composables/useTermsRequirementsConfig';
import styles from './Requirements.module.scss';

const props = defineProps<{
    config: TermsRequirementsConfig;
    actionButtons: BentoButtonActionsList;
}>();

const { i18n } = useCoreContext();
const isMobile = useResponsiveContainer(containerQueries.down.xs);
</script>

<template>
    <div :class="[styles.root, isMobile ? styles.rootMobile : '']">
        <div :class="styles.sectionsContainer">
            <div v-for="section in props.config.sections" :key="section.id" :class="styles.section">
                <BentoTypography variant="title" el="div">
                    {{ i18n.get(section.titleKey) }}
                </BentoTypography>
                <div :class="styles.sectionContent">
                    <BentoTypography variant="body">
                        {{ i18n.get(section.descriptionKey) }}
                    </BentoTypography>
                    <ul :class="styles.list">
                        <li v-for="item in section.items" :key="item.key">
                            <BentoTypography variant="body">
                                {{ i18n.get(item.key) }}
                            </BentoTypography>
                        </li>
                    </ul>
                </div>
            </div>
        </div>
        <div :class="styles.buttonsContainer">
            <BentoButtonActions :actions="props.actionButtons" :layout="isMobile ? 'vertical-stack' : 'buttons-end'" />
        </div>
    </div>
</template>
