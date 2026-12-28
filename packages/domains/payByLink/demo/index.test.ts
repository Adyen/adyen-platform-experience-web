import { getResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { API_ENVIRONMENTS, API_VERSION } from '@integration-components/core';
import { setupBasicResponse } from '@integration-components/testing/fixtures';
import { paymentLinksOverview } from './index';

vi.mock('../publish/src', () => ({}));

it('rejects invalid payment link IDs with the same validation error as the overview story', async () => {
    const handlers = await paymentLinksOverview.default.loadHandlers();
    const response = await getResponse(handlers, new Request(`${API_ENVIRONMENTS.test}${API_VERSION}/paybylink/paymentLinks?paymentLinkId=PL...`));
    expect(response?.status).toBe(422);
    expect(await response?.json()).toMatchObject({ status: 422, invalidFields: [{ name: 'paymentLinkId' }] });
});

const session = async () => {
    const handlers = await paymentLinksOverview.default.loadHandlers();
    return async (path: string, body?: BodyInit) => {
        const request = new Request(`${API_ENVIRONMENTS.test}${API_VERSION}/paybylink/${path}`, body ? { method: 'POST', body } : {});
        const response = await getResponse(handlers, request);
        expect(response?.ok).toBe(true);
        return response?.status === 204 ? null : response?.json();
    };
};

it('lists the created open link in its store, then moves it to inactive and resets', async () => {
    expect(setupBasicResponse.endpoints.createPBLPaymentLink.url).toBe('paybylink/paymentLinks/{storeId}');
    const request = await session();
    const storeId = 'STORE_NY_001';
    const amount = { currency: 'EUR', value: 4200 };
    const { paymentLinkId } = await request(
        `paymentLinks/${storeId}`,
        JSON.stringify({ amount, reference: 'REF-OPEN', linkType: 'open', linkValidity: { durationUnit: 'day', quantity: 14 } })
    );
    const { linkInformation } = await request(`paymentLinks/${paymentLinkId}`);
    expect(linkInformation).toMatchObject({ amount, linkType: 'open', merchantReference: 'REF-OPEN', storeCode: storeId, status: 'active' });
    expect(Date.parse(linkInformation.expirationDate) - Date.parse(linkInformation.creationDate)).toBe(14 * 86400000);
    const list = `paymentLinks?storeIds=${storeId}&paymentLinkId=${paymentLinkId}`;
    expect((await request(`${list}&createdSince=${linkInformation.expirationDate}`)).data).toEqual([]);
    expect((await request(`${list}&statusGroup=active`)).data).toHaveLength(1);
    await request(`paymentLinks/${paymentLinkId}/expire`, '{}');
    expect((await request(`${list}&statusGroup=inactive`)).data[0].status).toBe('expired');
    expect((await (await session())(list)).data).toEqual([]);
});

it.each([
    { linkValidity: undefined, hours: 7 * 24 },
    { linkValidity: { quantity: 5 }, hours: 5 * 24 },
    { linkValidity: { durationUnit: 'hour' }, hours: 7 },
    { linkValidity: { durationUnit: 'month', quantity: 3 }, hours: 3 * 24 },
    { linkValidity: { durationUnit: null, quantity: 2 }, hours: 2 * 24 },
    { linkValidity: { durationUnit: '', quantity: 4 }, hours: 4 * 24 },
])('defaults missing validity fields and unknown units for $linkValidity', async ({ linkValidity, hours }) => {
    const request = await session();
    const { updatedAt, expiresAt } = await request(
        'paymentLinks/STORE_NY_001',
        JSON.stringify({ amount: { currency: 'EUR', value: 4200 }, reference: 'REF-VALIDITY', linkValidity })
    );
    expect(Date.parse(expiresAt) - Date.parse(updatedAt)).toBe(hours * 3600000);
});

it('keeps terms and theme changes per store and drops them with the session', async () => {
    const request = await session();
    const settings = { termsOfServiceUrl: 'https://example.com/terms' };
    await request('settings/STORE_NY_001', JSON.stringify(settings));
    expect(await request('settings/STORE_NY_001')).toEqual(settings);
    expect(await request('settings/STORE_LON_001')).not.toEqual(settings);
    const form = new FormData();
    form.set('brandName', 'Demo Shop');
    form.set('logo', new File(['sample'], 'logo.jpg', { type: 'image/jpeg' }));
    await request('themes/STORE_LON_001', form);
    expect(await request('themes/STORE_LON_001')).toMatchObject({ brandName: 'Demo Shop', logoUrl: expect.stringMatching(/^data:image\/jpeg/) });
    const reset = await session();
    expect(await reset('themes/STORE_LON_001')).toEqual({ brandName: 'Adyen London' });
    expect(await reset('settings/STORE_NY_001')).not.toEqual(settings);
});
