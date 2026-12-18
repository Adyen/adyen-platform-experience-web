import type { DemoScenarios } from '@integration-components/testing/demo';
import { loan, offer, overview } from './scenarios/default';

export const capitalOverview = {
    default: overview,
    active: { ...overview, loadHandlers: loan(0) },
    halfRepaid: { ...overview, loadHandlers: loan(0.5) },
    repaid: { ...overview, loadHandlers: loan(1) },
} satisfies DemoScenarios;
export const capitalOffer = { default: offer } satisfies DemoScenarios;
