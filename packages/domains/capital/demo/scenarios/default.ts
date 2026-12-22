import type { DemoScenario } from '@integration-components/testing/demo';
import { CapitalOffer, CapitalOverview } from '../../publish/src';
import type { Repay, RepaymentPart } from '../../mocks/mock-server/loanState';

const repayments = new WeakMap<object, Repay>();

// A host may keep the callback after unmount. Drop the reference to the view and its loan.
function repaymentControl(signal: AbortSignal, apply: (part: RepaymentPart) => boolean) {
    signal.addEventListener(
        'abort',
        () => {
            apply = () => false;
        },
        { once: true }
    );
    return (part: RepaymentPart) => apply(part);
}

export const loan =
    (paid?: number): DemoScenario['loadHandlers'] =>
    async (_, journey) => {
        const { handlers, repay } = (await import('../../mocks/mock-server/commonHandlers')).createCapitalMocks(paid);
        if (journey && paid === undefined) repayments.set(journey, repay);
        return handlers;
    };

const loadHandlers = loan();
const steps = new Map([
    ['adyen-demo-terms-of-service-management', 'terms'],
    ['adyen-demo-business-financing', 'financing'],
]);

export const overview = {
    create(core, journey = {}) {
        const component = new CapitalOverview({ core });
        const controller = new AbortController();
        const { signal } = controller;
        const reported = new Set<string>();
        return {
            mount(target: Element) {
                // The POST precedes KYC's success screen. Wait for Finish, not Cancel
                // or the POST, and keep the signed action visible until the last step.
                target.addEventListener(
                    'complete',
                    async event => {
                        if (!(event.target instanceof Element)) return;
                        const step = steps.get(event.target.localName);
                        if (!step) return;
                        const grants = await core.session.context.endpoints.getGrants?.({});
                        if (signal.aborted || !target.isConnected || !grants) return;
                        const grant = grants.data.find(item => item.status === 'Active' || item.status === 'Pending');
                        if (!grant) return;
                        const { id } = grant;
                        const key = `${id}:${step}`;
                        if (reported.has(key)) return;
                        reported.add(key);
                        const active = grant.status === 'Active';
                        const detail: { step: string; active: boolean; repay?: (part: RepaymentPart) => boolean } = { step, active };
                        if (active) {
                            component.mount(target);
                            detail.repay = repaymentControl(signal, part => {
                                if (!target.isConnected || !repayments.get(journey)?.(id, part)) return false;
                                component.mount(target);
                                return true;
                            });
                        }
                        target.dispatchEvent(new CustomEvent('adyen-demo-capital-progress', { detail }));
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
