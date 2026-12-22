import type { DemoScenario } from '@integration-components/testing/demo';
import { DisputeManagement, DisputesOverview } from '../../publish/src';

const loadHandlers = async () => (await import('../../mocks/mock-server/disputes')).createDisputesMocks();
export const sampleDispute = 'a1b2c3d4-e5f6-4789-abcd-000000000001';
export const overview = { create: core => new DisputesOverview({ core }), loadHandlers } satisfies DemoScenario;
export const management = { create: core => new DisputeManagement({ core, id: sampleDispute }), loadHandlers } satisfies DemoScenario;
