import { getResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { API_ENVIRONMENTS } from '@integration-components/core';
import { capitalOverview } from './index';

vi.mock('../publish/src', () => ({}));

it('keeps the selected amount through application, missing actions and activation, then resets', async () => {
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
            body: JSON.stringify({ amount: 2000000, currency: 'EUR', selectedEstimatedRepaymentTermDays: 180 }),
        })
    );
    const { id } = await offer!.json();
    const grant = await getResponse(handlers, request(`v1/capital/grants/${id}`, { method: 'POST' }));
    expect(await grant!.json()).toMatchObject({ grantAmount: { value: 2000000 }, status: 'Pending', missingActions: [{ type: 'signToS' }] });
    await getResponse(handlers, request('v1/capital/grants/missingActions/signToS'));
    expect(refresh).toHaveBeenCalledOnce();
    expect(await (await getResponse(handlers, state))!.json()).toMatchObject({
        activeOrPendingGrants: [{ id, status: 'Active', unscheduledRepaymentAccounts: [{ beneficiaryName: 'Adyen N.V.' }] }],
    });
    expect(await (await getResponse(await capitalOverview.default.loadHandlers(refresh), state))!.json()).toEqual(initial);
});
