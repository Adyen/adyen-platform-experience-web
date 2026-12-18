import type { DemoScenarios } from '@integration-components/testing/demo';
import { details, overview } from './scenarios/default';

export const transactionsOverview = { default: overview } satisfies DemoScenarios;
export const transactionDetails = { default: details } satisfies DemoScenarios;
