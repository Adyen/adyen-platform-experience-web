import { getResponse } from 'msw';
import { getMockHandlers } from '@integration-components/testing/msw';
import { analyticsMock } from '../../../mocks/mock-server/eventDispatcher';
import { balanceAccountMock } from '../../../mocks/mock-server/balanceAccounts';
import { setupMock } from '../../../mocks/mock-server/setup';
import { loadActiveHandlers } from './demoRuntime';

const commonHandlers = getMockHandlers([setupMock, balanceAccountMock, analyticsMock]);

export const demoFetch: typeof fetch = async (input, init) => {
    const request = new Request(input, init);
    const response = (await getResponse(commonHandlers, request)) ?? (await getResponse((await loadActiveHandlers()).flat(), request));
    if (response) return response;

    return new Response(JSON.stringify({ status: 501, detail: `No demo data for ${request.method} ${request.url}` }), {
        status: 501,
        headers: { 'Content-Type': 'application/json' },
    });
};
