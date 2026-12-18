import type { DemoScenario } from '@integration-components/testing/demo';
import { ReportsOverview } from '../../publish/src';

export const overview = {
    create: core => new ReportsOverview({ core }),
    loadHandlers: async () => (await import('../../mocks/mock-server/reports')).reportsMock,
} satisfies DemoScenario;
