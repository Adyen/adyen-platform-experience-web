import type { DemoScenario } from '@integration-components/testing/demo';
import { CashOutOverview, CashOutRequest } from '../../publish/src';

const loadHandlers = async () => (await import('../../mocks/mock-server/cashOut')).createCashOutMocks();
export const overview = { create: core => new CashOutOverview({ core }), loadHandlers } satisfies DemoScenario;
export const request = { create: core => new CashOutRequest({ core }), loadHandlers } satisfies DemoScenario;
