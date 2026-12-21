import type { DemoScenario } from '@integration-components/testing/demo';
import { CapitalOffer, CapitalOverview } from '../../publish/src';

export const loan =
    (paid?: number): DemoScenario['loadHandlers'] =>
    async () =>
        (await import('../handlers')).createCapitalHandlers(paid);

const loadHandlers = loan();
export const overview = {
    create(core) {
        const component = new CapitalOverview({ core });
        const controller = new AbortController();
        const { signal } = controller;
        return {
            mount(target: Element) {
                // The POST precedes KYC's success screen. Wait for Finish, not Cancel
                // or the POST, and keep the signed action visible until the last step.
                target.addEventListener(
                    'complete',
                    async event => {
                        if (!(event.target instanceof Element) || !event.target.localName.startsWith('adyen-demo-')) return;
                        const grants = await core.session.context.endpoints.getGrants?.({});
                        if (!signal.aborted && grants?.data.some(grant => grant.status === 'Active')) component.mount(target);
                    },
                    { signal }
                );
                component.mount(target);
            },
            remove() {
                controller.abort();
                component.remove();
            },
        };
    },
    loadHandlers,
} satisfies DemoScenario;
export const offer = { create: core => new CapitalOffer({ core }), loadHandlers } satisfies DemoScenario;
