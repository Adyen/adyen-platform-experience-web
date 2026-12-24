import { getResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { API_ENVIRONMENTS, API_VERSION } from '@integration-components/core';
import { sampleDispute } from './scenarios/default';
import { disputesOverview } from './index';

vi.mock('../publish/src', () => ({}));

it('records defense evidence and acceptance in the same session, not in the seed data', async () => {
    const handlers = await disputesOverview.default.loadHandlers();
    const base = `${API_ENVIRONMENTS.test}${API_VERSION}/disputes`;
    const list = new Request(`${base}?statusGroup=CHARGEBACKS`);
    const { data } = await (await getResponse(handlers, list))!.json();
    expect(data[0].disputePspReference).toBe(sampleDispute);
    const evidence = new FormData();
    evidence.set('defenseReason', 'AirlineFlightProvided');
    const defend = () => getResponse(handlers, new Request(`${base}/${sampleDispute}/defend`, { method: 'POST', body: evidence }));
    expect((await defend())?.status).toBe(400);
    evidence.set('PaperAirlineTicket', new File(['evidence'], 'ticket.pdf', { type: 'application/pdf' }));
    expect(await (await defend())!.json()).toEqual({ disputePspReference: sampleDispute, status: 'PENDING' });
    const details = await getResponse(handlers, new Request(`${base}/${sampleDispute}`));
    expect(await details!.json()).toMatchObject({ defense: { suppliedDocuments: ['PaperAirlineTicket'] } });
    const id = data[2].disputePspReference;
    const accept = await getResponse(handlers, new Request(`${base}/${id}/accept`, { method: 'POST' }));
    expect(await accept!.json()).toEqual({ disputePspReference: id, status: 'ACCEPTED' });
    const reset = await getResponse(await disputesOverview.default.loadHandlers(), list);
    expect((await reset!.json()).data).toEqual(data);
});
