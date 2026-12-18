import type { DemoScenario } from '@integration-components/testing/demo';
import { CapitalOffer, CapitalOverview } from '../../publish/src';

export const loan =
    (paid?: number): DemoScenario['loadHandlers'] =>
    async refresh =>
        (await import('../handlers')).createCapitalHandlers(refresh, paid);

const loadHandlers = loan();
export const overview = { create: core => new CapitalOverview({ core }), loadHandlers } satisfies DemoScenario;
export const offer = { create: core => new CapitalOffer({ core }), loadHandlers } satisfies DemoScenario;
