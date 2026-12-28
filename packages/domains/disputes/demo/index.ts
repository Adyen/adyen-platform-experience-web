import type { DemoScenarios } from '@integration-components/testing/demo';
import { management, overview } from './scenarios/default';

export const disputesOverview = { default: overview } satisfies DemoScenarios;
export const disputeManagement = { default: management } satisfies DemoScenarios;
