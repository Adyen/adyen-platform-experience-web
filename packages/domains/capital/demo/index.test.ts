import { getResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { API_ENVIRONMENTS } from '@integration-components/core';
import type { IOffersResponse } from '@integration-components/types';
import { createCapitalMocks, defaultHandlersLoan } from '../mocks/mock-server/commonHandlers';
import { capitalOverview } from './index';

vi.mock('../publish/src', () => ({}));

it('uses the interactive loan limit without changing the terms available in the default story', async () => {
    const demo = await capitalOverview.default.loadHandlers(vi.fn());
    const terms = async (handlers: typeof defaultHandlersLoan) => {
        const request = new Request(`${API_ENVIRONMENTS.test}v2/capital/grantOffers/dynamic?amount=2000000&currency=EUR`);
        const { offers } = (await (await getResponse(handlers, request))!.json()) as IOffersResponse;
        return offers.map(offer => offer.expectedRepaymentPeriodDays);
    };
    expect(await terms(demo)).toEqual([90, 180, 360]);
    expect(await terms(defaultHandlersLoan)).toEqual([180, 360]);
});

it.each([2000000, 2550000])('activates the %i loan only after the required onboarding submissions, then resets', async amount => {
    const refresh = vi.fn();
    const handlers = await capitalOverview.default.loadHandlers(refresh);
    const request = (path: string, init?: RequestInit) => new Request(`${API_ENVIRONMENTS.test}${path}`, init);
    const state = request('v1/capital/capitalState');
    const initial = await (await getResponse(handlers, state))!.json();
    expect(initial).toMatchObject({
        hasClosedGrants: false,
        activeOrPendingGrants: [],
        dynamicOffer: { estimatedRepaymentTermsInDays: [90, 180, 360] },
    });
    const offer = await getResponse(
        handlers,
        request('v2/capital/grantOffers/create', {
            method: 'POST',
            body: JSON.stringify({ amount, currency: 'EUR', selectedEstimatedRepaymentTermDays: 180 }),
        })
    );
    const { id } = await offer!.json();
    const grant = await getResponse(handlers, request(`v1/capital/grants/${id}`, { method: 'POST' }));
    const actions = amount === 2000000 ? [{ type: 'signToS' }] : [{ type: 'signToS' }, { type: 'AnaCredit' }];
    expect(await grant!.json()).toMatchObject({ grantAmount: { value: amount }, status: 'Pending', missingActions: actions });
    const onboarding = request('v1/capital/onboardingConfiguration');
    const { legalEntityId } = await (await getResponse(handlers, onboarding))!.json();
    const entity = `https://test.adyen.com/onboardingcomponents/api/v1/legalEntities/${legalEntityId}`;
    const post = (path: string, body: object) => getResponse(handlers, new Request(entity + path, { method: 'POST', body: JSON.stringify(body) }));
    const { termsOfServiceDocumentId } = await (await post('/termsOfService', {}))!.json();
    expect(await (await getResponse(handlers, state))!.json()).toMatchObject({
        activeOrPendingGrants: [{ status: 'Pending', missingActions: actions }],
    });
    await post('/termsOfService/accept', { termsOfServiceDocumentId, acceptedBy: 'test-signatory-id' });
    if (amount === 2550000) {
        expect(await (await getResponse(handlers, state))!.json()).toMatchObject({
            activeOrPendingGrants: [{ status: 'Pending', missingActions: [{ type: 'AnaCredit' }] }],
        });
        await post('', { organization: { financialReports: [{ netAssets: '100' }] } });
        expect(await (await getResponse(handlers, new Request(entity)))!.json()).toMatchObject({
            organization: { financialReports: [{ netAssets: '100' }] },
        });
    }
    expect(await (await getResponse(handlers, state))!.json()).toMatchObject({
        activeOrPendingGrants: [{ id, status: 'Active', unscheduledRepaymentAccounts: [{ beneficiaryName: 'Adyen N.V.' }] }],
    });
    // A synchronous remount on POST would tear down KYC before its Finish screen.
    expect(refresh).not.toHaveBeenCalled();
    const reset = await capitalOverview.default.loadHandlers(refresh);
    expect(await (await getResponse(reset, state))!.json()).toEqual(initial);
    expect((await (await getResponse(reset, onboarding))!.json()).legalEntityId).not.toBe(legalEntityId);
});

it('repays only the activated application, keeping its ID, selected term and fees in the closed grant', async () => {
    const { handlers, repay } = createCapitalMocks();
    const api = API_ENVIRONMENTS.test;
    const post = (url: string, body = {}) => getResponse(handlers, new Request(url, { method: 'POST', body: JSON.stringify(body) }));
    const offer = await post(`${api}v2/capital/grantOffers/create`, { amount: 1200000, currency: 'EUR', selectedEstimatedRepaymentTermDays: 90 });
    const { id } = await offer!.json();
    const grants = `${api}v1/capital/grants`;
    const otherJourney = await capitalOverview.default.loadHandlers(vi.fn());
    expect((await getResponse(otherJourney, new Request(`${grants}/${id}`, { method: 'POST' })))?.status).toBe(404);
    const read = async () => (await (await getResponse(handlers, new Request(grants)))!.json()).data[0];
    const { termEndsAt } = await (await post(`${grants}/${id}`))!.json();
    expect(repay(id, 'half')).toBe(false);
    const config = await getResponse(handlers, new Request(`${api}v1/capital/onboardingConfiguration`));
    const { legalEntityId } = await config!.json();
    await post(`https://test.adyen.com/onboardingcomponents/api/v1/legalEntities/${legalEntityId}/termsOfService/accept`);
    expect(repay('other', 'half')).toBe(false);
    expect(repay(id, 'remaining')).toBe(false);
    expect(repay(id, 'half')).toBe(true);
    const terms = { id, termEndsAt, expectedRepaymentPeriodDays: 90, grantAmount: { value: 1200000 }, feesAmount: { value: 96000 } };
    expect(await read()).toMatchObject({
        ...terms,
        status: 'Active',
        repaidGrantAmount: { value: 600000 },
        remainingGrantAmount: { value: 600000 },
        repaidFeesAmount: { value: 48000 },
        remainingFeesAmount: { value: 48000 },
        repaidTotalAmount: { value: 648000 },
        remainingTotalAmount: { value: 648000 },
    });
    expect(repay(id, 'half')).toBe(false);
    expect(repay(id, 'remaining')).toBe(true);
    expect(repay(id, 'remaining')).toBe(false);
    expect(await read()).toMatchObject({
        ...terms,
        status: 'Repaid',
        repaymentPeriodLeft: 0,
        repaidGrantAmount: { value: 1200000 },
        remainingGrantAmount: { value: 0 },
        repaidFeesAmount: { value: 96000 },
        remainingFeesAmount: { value: 0 },
        repaidTotalAmount: { value: 1296000 },
        remainingTotalAmount: { value: 0 },
    });
});
