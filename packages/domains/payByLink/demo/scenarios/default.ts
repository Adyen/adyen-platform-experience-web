import type { DemoScenario } from '@integration-components/testing/demo';
import { PaymentLinkCreation, PaymentLinkDetails, PaymentLinkSettings, PaymentLinksOverview } from '../../publish/src';

const loadHandlers = async () => (await import('../handlers')).createPaymentLinksHandlers();
export const sampleLinkId = 'PLTEST001';
export const overview = { create: core => new PaymentLinksOverview({ core }), loadHandlers } satisfies DemoScenario;
export const creation = { create: core => new PaymentLinkCreation({ core }), loadHandlers } satisfies DemoScenario;
export const details = { create: core => new PaymentLinkDetails({ core, id: sampleLinkId }), loadHandlers } satisfies DemoScenario;
export const settings = { create: core => new PaymentLinkSettings({ core }), loadHandlers } satisfies DemoScenario;
