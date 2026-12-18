import type { DemoScenarios } from '@integration-components/testing/demo';
import { details, overview } from './scenarios/default';

export const payoutsOverview = { default: overview } satisfies DemoScenarios;
export const payoutDetails = { default: details } satisfies DemoScenarios;
