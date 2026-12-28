import type { DemoScenarios } from '@integration-components/testing/demo';
import { overview, request } from './scenarios/default';

export const cashOutOverview = { default: overview } satisfies DemoScenarios;
export const cashOutRequest = { default: request } satisfies DemoScenarios;
