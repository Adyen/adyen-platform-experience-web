import type { DemoScenarios } from '@integration-components/testing/demo';
import { creation, details, overview, settings } from './scenarios/default';

export const paymentLinksOverview = { default: overview } satisfies DemoScenarios;
export const paymentLinkCreation = { default: creation } satisfies DemoScenarios;
export const paymentLinkDetails = { default: details } satisfies DemoScenarios;
export const paymentLinkSettings = { default: settings } satisfies DemoScenarios;
