import type { DemoScenario } from '@integration-components/testing/demo';
import { PayoutDetails, PayoutsOverview } from '../../publish/src';
import { PAYOUTS_WITH_DETAILS } from '../../mocks/mock-data/payouts';

const { balanceAccountId, payout } = PAYOUTS_WITH_DETAILS[0]!;
export const samplePayout = { id: balanceAccountId, date: payout!.createdAt };
const loadHandlers = async () => (await import('../../mocks/mock-server/payouts')).payoutsMocks;

export const overview = { create: core => new PayoutsOverview({ core }), loadHandlers } satisfies DemoScenario;
export const details = { create: core => new PayoutDetails({ core, ...samplePayout }), loadHandlers } satisfies DemoScenario;
