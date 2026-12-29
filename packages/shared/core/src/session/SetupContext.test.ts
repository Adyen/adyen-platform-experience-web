/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDeferred } from '@integration-components/utils';
import { SetupContext } from './SetupContext';
import type { SessionObject, SetupResponse } from '../ConfigContext.types';
import { getCustomizedComponentEventPayloads } from '../EventDispatcher/eventDispatcher/core-events';
import { SessionContext } from './SessionContext';
import { AuthSessionSpecification } from './AuthSessionSpecification';
import type { HttpOptions } from '../Http/types';
import type { EndpointData } from '@integration-components/types/api/endpoints';

const accounts: EndpointData<'getAccounts'> = {
    data: [
        { accountKey: 'holder-key', accountType: 'BalanceAccountHolder' },
        { accountKey: 'balance-key', accountType: 'BalanceAccount' },
    ],
};

describe('SetupContext accounts', () => {
    const response = { endpoints: { getAccounts: { method: 'GET', url: '/accounts' } } } as SetupResponse;

    it('fetches accounts after setup and waits for them before completing refresh', async () => {
        const setup = createDeferred<SetupResponse>();
        const pendingAccounts = createDeferred<EndpointData<'getAccounts'>>();
        const http = vi.fn().mockReturnValueOnce(setup.promise).mockReturnValueOnce(pendingAccounts.promise);
        const context = new SetupContext({ http } as never);
        const signal = new AbortController().signal;
        const finished = vi.fn();
        const refresh = context.refresh(signal).then(finished);

        await vi.waitFor(() => expect(http).toHaveBeenCalledTimes(1));
        setup.resolve(response);
        await vi.waitFor(() => expect(http).toHaveBeenCalledTimes(2));
        expect(http).toHaveBeenNthCalledWith(2, null, expect.objectContaining({ method: 'GET', path: '/accounts', errorLevel: 'fatal' }));
        expect(context.accounts).toBeUndefined();
        expect(finished).not.toHaveBeenCalled();

        pendingAccounts.resolve(accounts);
        await refresh;
        expect(context.accounts).toEqual(accounts.data);
        expect(Object.isFrozen(context.accounts)).toBe(true);
        expect(Object.isFrozen(context.accounts?.[0])).toBe(true);
    });

    it('shares the accounts request across simultaneous setup refresh calls', async () => {
        const pendingAccounts = createDeferred<EndpointData<'getAccounts'>>();
        const http = vi.fn().mockResolvedValueOnce(response).mockReturnValueOnce(pendingAccounts.promise);
        const context = new SetupContext({ http } as never);
        const signal = new AbortController().signal;
        const first = context.refresh(signal);
        await vi.waitFor(() => expect(http).toHaveBeenCalledTimes(2));
        const second = context.refresh(signal);

        pendingAccounts.resolve(accounts);
        await Promise.all([first, second]);
        expect(http).toHaveBeenCalledTimes(2);
        expect(context.accounts).toEqual(accounts.data);
    });

    it('reuses the first successful accounts response across setup refreshes', async () => {
        const http = vi.fn().mockResolvedValueOnce(response).mockResolvedValueOnce(accounts);
        const context = new SetupContext({ http } as never);
        const signal = new AbortController().signal;
        await context.refresh(signal);
        const retainedAccounts = context.accounts;
        const pendingSetup = createDeferred<SetupResponse>();
        http.mockReturnValueOnce(pendingSetup.promise);
        const refresh = context.refresh(signal);
        expect(context.accounts).toBe(retainedAccounts);
        pendingSetup.resolve(response);
        await refresh;
        expect(context.accounts).toBe(retainedAccounts);

        http.mockResolvedValueOnce(response);
        await expect(context.refresh(signal)).resolves.toBeUndefined();
        expect(context.accounts).toBe(retainedAccounts);
        expect(http).toHaveBeenCalledTimes(4);
    });

    it.each([
        { name: 'empty accounts', data: [] },
        { name: 'an empty account key', data: [{ accountKey: '', accountType: 'BalanceAccountHolder' }] },
    ])('fails setup without caching $name and loads accounts again on retry', async ({ data }) => {
        const http = vi.fn().mockResolvedValueOnce(response).mockResolvedValueOnce({ data });
        const context = new SetupContext({ http } as never);
        await expect(context.refresh(new AbortController().signal)).rejects.toThrow();
        expect(context.accounts).toBeUndefined();
        expect(context.endpoints.getAccounts).toBeUndefined();

        http.mockResolvedValueOnce(response).mockResolvedValueOnce(accounts);
        await context.refresh(new AbortController().signal);
        expect(context.accounts).toEqual(accounts.data);
        expect(context.endpoints.getAccounts).toBeInstanceOf(Function);
        expect(http).toHaveBeenCalledTimes(4);
    });

    it('keeps cached accounts when a later setup does not advertise getAccounts', async () => {
        const http = vi.fn().mockResolvedValueOnce(response).mockResolvedValueOnce(accounts);
        const context = new SetupContext({ http } as never);
        const signal = new AbortController().signal;
        await context.refresh(signal);

        http.mockResolvedValueOnce({ endpoints: {} });
        await context.refresh(signal);
        expect(context.accounts).toEqual(accounts.data);
        expect(http).toHaveBeenCalledTimes(3);
    });

    it('does not restore accounts from an obsolete refresh that finishes late', async () => {
        const outdated = createDeferred<EndpointData<'getAccounts'>>();
        const replacement: EndpointData<'getAccounts'> = { data: [{ accountKey: 'new-key', accountType: 'BalanceAccount' }] };
        const http = vi.fn().mockResolvedValueOnce(response).mockReturnValueOnce(outdated.promise);
        const context = new SetupContext({ http } as never);
        const first = context.refresh(new AbortController().signal);
        await vi.waitFor(() => expect(http).toHaveBeenCalledTimes(2));

        http.mockResolvedValueOnce(response).mockResolvedValueOnce(replacement);
        await context.refresh(new AbortController().signal);
        expect(context.accounts).toEqual(replacement.data);
        expect(http.mock.calls[1]?.[1].signal.aborted).toBe(true);

        outdated.resolve(accounts);
        await first;
        expect(context.accounts).toEqual(replacement.data);
    });

    it('keeps cached accounts while a new setup is pending and clears them when it fails', async () => {
        const http = vi.fn().mockResolvedValueOnce(response).mockResolvedValueOnce(accounts);
        const context = new SetupContext({ http } as never);
        await context.refresh(new AbortController().signal);
        const pendingSetup = createDeferred<SetupResponse>();
        http.mockReturnValueOnce(pendingSetup.promise);
        const refresh = context.refresh(new AbortController().signal);
        expect(context.accounts).toEqual(accounts.data);

        pendingSetup.reject(new Error('setup unavailable'));
        await expect(refresh).rejects.toThrow('setup unavailable');
        expect(context.accounts).toBeUndefined();
    });

    it('fetches accounts again once setup succeeds after a failed setup', async () => {
        const http = vi.fn().mockResolvedValueOnce(response).mockResolvedValueOnce(accounts);
        const context = new SetupContext({ http } as never);
        const signal = new AbortController().signal;
        await context.refresh(signal);

        http.mockRejectedValueOnce(new Error('setup unavailable'));
        await expect(context.refresh(signal)).rejects.toThrow('setup unavailable');

        const replacement: EndpointData<'getAccounts'> = { data: [{ accountKey: 'new-key', accountType: 'BalanceAccount' }] };
        http.mockResolvedValueOnce(response).mockResolvedValueOnce(replacement);
        await context.refresh(signal);
        expect(http).toHaveBeenCalledTimes(5);
        expect(http).toHaveBeenNthCalledWith(5, null, expect.objectContaining({ method: 'GET', path: '/accounts' }));
        expect(context.accounts).toEqual(replacement.data);
    });
});

const setupResponse: SetupResponse = {
    endpoints: {
        getAccounts: { method: 'GET', url: 'accounts' },
        sendTrackEvent: { method: 'POST', url: 'https://analytics.test/track' },
        sendEngageEvent: { method: 'POST', url: 'https://analytics.test/engage' },
    },
} as unknown as SetupResponse;

const createSetupContext = () => {
    // The session context is only used for its `http` call, which stubs the setup
    // endpoint response and every subsequent track/engage call.
    const http = vi.fn().mockResolvedValueOnce(setupResponse).mockResolvedValueOnce(accounts).mockResolvedValue({});
    const setupContext = new SetupContext({ http } as never);

    return { http, setupContext };
};

describe('SetupContext endpoint calls', () => {
    afterEach(() => vi.unstubAllGlobals());

    const initialize = async (endpoints: Partial<SetupResponse['endpoints']>) => {
        const fetch = vi
            .fn<typeof globalThis.fetch>()
            .mockResolvedValueOnce(Response.json({ endpoints: { getAccounts: { method: 'GET', url: 'accounts' }, ...endpoints } }));
        fetch.mockImplementation(async input => Response.json(String(input).endsWith('/accounts') ? accounts : {}));
        vi.stubGlobal('fetch', fetch);

        const session = new SessionContext<SessionObject, [HttpOptions]>({
            onRefresh: () => ({ id: 'session-id', token: 'session-token' }),
            deadline: () => new AbortController().signal,
            http: new AuthSessionSpecification().http,
        });
        const signal = new AbortController().signal;
        await session.refresh(signal);

        const setup = new SetupContext(session);
        setup.loadingContext = 'https://platform-components-external-test.adyen.com/platform-components-external/api/';
        await setup.refresh(signal);
        return { fetch, setup, signal };
    };

    it.each([
        { name: 'request parameters are missing', requestParams: undefined },
        { name: 'path parameters are missing', requestParams: {} },
        { name: 'accountKey is missing', requestParams: { path: { transactionId: 'transaction-id' } } },
        { name: 'accountKey is undefined', requestParams: { path: { accountKey: undefined } } },
        { name: 'accountKey is null', requestParams: { path: { accountKey: null } } },
        { name: 'accountKey is empty', requestParams: { path: { accountKey: '' } } },
        { name: 'accountKey is blank', requestParams: { path: { accountKey: '   ' } } },
    ])('rejects an account-dependent endpoint without making a request when $name', async ({ requestParams }) => {
        const { fetch, setup } = await initialize({
            getTransaction: { method: 'GET', url: '/{accountKey}/transactions/{transactionId}' },
        });
        const getTransaction = setup.endpoints.getTransaction!;

        await expect(getTransaction({}, requestParams as Parameters<typeof getTransaction>[1])).rejects.toThrow(
            'Missing required path parameter: accountKey'
        );
        expect(fetch).toHaveBeenCalledTimes(2);

        await getTransaction({}, { path: { accountKey: 'account-key', transactionId: 'transaction-id' } });
        expect(fetch).toHaveBeenCalledTimes(3);
        expect(String(fetch.mock.calls[2]?.[0])).toBe(
            'https://platform-components-external-test.adyen.com/platform-components-external/api/v2/account-key/transactions/transaction-id'
        );
    });

    it.each([
        {
            baseUrl: undefined,
            expected:
                'https://platform-components-external-test.adyen.com/platform-components-external/api/v2/account-key/transactions/transaction-id',
        },
        {
            baseUrl: '',
            expected:
                'https://platform-components-external-test.adyen.com/platform-components-external/api/v2/account-key/transactions/transaction-id',
        },
        {
            baseUrl: 'https://standalone-component-ui-test.adyen.com/api',
            expected: 'https://standalone-component-ui-test.adyen.com/api/v2/account-key/transactions/transaction-id',
        },
        {
            baseUrl: 'https://standalone-component-ui-test.adyen.com/api/',
            expected: 'https://standalone-component-ui-test.adyen.com/api/v2/account-key/transactions/transaction-id',
        },
    ])('resolves $baseUrl using the SDK API version', async ({ baseUrl, expected }) => {
        const { fetch, setup } = await initialize({
            getTransaction: { method: 'GET', url: '/{accountKey}/transactions/{transactionId}', baseUrl },
        });

        await setup.endpoints.getTransaction!({}, { path: { accountKey: 'account-key', transactionId: 'transaction-id' } });

        expect(String(fetch.mock.calls[0]?.[0])).toBe(
            'https://platform-components-external-test.adyen.com/platform-components-external/api/v2/setup'
        );
        expect(String(fetch.mock.calls[2]?.[0])).toBe(expected);
        expect(fetch.mock.calls[2]?.[1]).toMatchObject({
            method: 'GET',
            headers: { Authorization: 'Bearer session-token' },
        });
    });

    it.each([
        {
            baseUrl: 'https://standalone-component-ui-test.adyen.com/cashout-ui/api/{version}',
            expected: 'https://standalone-component-ui-test.adyen.com/cashout-ui/api/v2/account-key/transactions/transaction-id',
        },
        {
            baseUrl: 'https://standalone-component-ui-test.adyen.com/cashout-ui/api/{version}/',
            expected: 'https://standalone-component-ui-test.adyen.com/cashout-ui/api/v2/account-key/transactions/transaction-id',
        },
        {
            baseUrl: 'https://standalone-component-ui-test.adyen.com/cashout-ui/api/{version}/internal',
            expected: 'https://standalone-component-ui-test.adyen.com/cashout-ui/api/v2/internal/account-key/transactions/transaction-id',
        },
        {
            baseUrl: 'https://standalone-component-ui-test.adyen.com/{version}/cashout-ui/api/',
            expected: 'https://standalone-component-ui-test.adyen.com/v2/cashout-ui/api/account-key/transactions/transaction-id',
        },
    ])('replaces the {version} placeholder in $baseUrl with the SDK API version', async ({ baseUrl, expected }) => {
        const { fetch, setup } = await initialize({
            getTransaction: { method: 'GET', url: '/{accountKey}/transactions/{transactionId}', baseUrl },
        });

        await setup.endpoints.getTransaction!({}, { path: { accountKey: 'account-key', transactionId: 'transaction-id' } });

        expect(String(fetch.mock.calls[2]?.[0])).toBe(expected);
    });

    it('routes endpoints independently while preserving query parameters and default API versions', async () => {
        const { fetch, setup } = await initialize({
            getPayout: { method: 'GET', url: 'payouts', baseUrl: 'https://standalone-component-ui-test.adyen.com/cashout-ui/api/{version}' },
            getTransaction: { method: 'GET', url: '/{accountKey}/transactions/{transactionId}' },
        });

        await setup.endpoints.getPayout!({}, { query: { balanceAccountId: 'account-id' } });
        await setup.endpoints.getTransaction!({}, { path: { accountKey: 'account-key', transactionId: 'transaction-id' } });

        expect(String(fetch.mock.calls[2]?.[0])).toBe(
            'https://standalone-component-ui-test.adyen.com/cashout-ui/api/v1/payouts?balanceAccountId=account-id'
        );
        expect(String(fetch.mock.calls[3]?.[0])).toBe(
            'https://platform-components-external-test.adyen.com/platform-components-external/api/v2/account-key/transactions/transaction-id'
        );
    });

    it('uses the latest advertised base URL after setup refresh, including its removal', async () => {
        const { fetch, setup, signal } = await initialize({
            getTransaction: {
                method: 'GET',
                url: '/{accountKey}/transactions/{transactionId}',
                baseUrl: 'https://standalone-component-ui-test.adyen.com/cashout-ui/api/{version}',
            },
        });
        const callEndpoint = () => setup.endpoints.getTransaction!({}, { path: { accountKey: 'account-key', transactionId: 'transaction-id' } });
        await callEndpoint();

        for (const baseUrl of ['https://standalone-component-ui-beta.adyen.com/cashout-ui/api/{version}', undefined]) {
            fetch.mockResolvedValueOnce(
                Response.json({ endpoints: { getTransaction: { method: 'GET', url: '/{accountKey}/transactions/{transactionId}', baseUrl } } })
            );
            await setup.refresh(signal);
            await callEndpoint();
        }

        expect(fetch.mock.calls.map(([url]) => String(url))).toEqual([
            'https://platform-components-external-test.adyen.com/platform-components-external/api/v2/setup',
            'https://platform-components-external-test.adyen.com/platform-components-external/api/v1/accounts',
            'https://standalone-component-ui-test.adyen.com/cashout-ui/api/v2/account-key/transactions/transaction-id',
            'https://platform-components-external-test.adyen.com/platform-components-external/api/v2/setup',
            'https://standalone-component-ui-beta.adyen.com/cashout-ui/api/v2/account-key/transactions/transaction-id',
            'https://platform-components-external-test.adyen.com/platform-components-external/api/v2/setup',
            'https://platform-components-external-test.adyen.com/platform-components-external/api/v2/account-key/transactions/transaction-id',
        ]);
    });
});

describe('SetupContext.sendAnalyticsEvent', () => {
    it('queues core events until the setup endpoint resolves', () => {
        const { http, setupContext } = createSetupContext();
        setupContext.analyticsEnabled = true;

        const payload = new URLSearchParams({ data: 'initiated-core-event' });
        setupContext.sendAnalyticsEvent(payload);

        expect(setupContext.analyticsPayload).toEqual([payload]);
        // Nothing is sent yet: no session call has happened at all.
        expect(http).not.toHaveBeenCalled();
    });

    it('flushes queued events through sendTrackEvent once setup resolves', async () => {
        const { http, setupContext } = createSetupContext();
        setupContext.analyticsEnabled = true;

        const payload = new URLSearchParams({ data: 'initiated-core-event' });
        setupContext.sendAnalyticsEvent(payload);

        await setupContext.refresh(new AbortController().signal);

        // setup endpoint + accounts + engage profile + track event
        await vi.waitFor(() => expect(http).toHaveBeenCalledTimes(4));
        expect(setupContext.analyticsPayload).toBeUndefined();
        expect(http.mock.calls[3]?.[1]).toMatchObject({ body: payload, method: 'POST' });
    });

    it('retains component configuration events during setup and sends them only once after readiness', async () => {
        const setup = createDeferred<SetupResponse>();
        const profile = createDeferred<object>();
        const http = vi
            .fn()
            .mockReturnValueOnce(setup.promise)
            .mockResolvedValueOnce(accounts)
            .mockReturnValueOnce(profile.promise)
            .mockResolvedValue({});
        const setupContext = new SetupContext({ http } as never);
        setupContext.analyticsEnabled = true;

        const refresh = setupContext.refresh(new AbortController().signal);
        await vi.waitFor(() => expect(http).toHaveBeenCalledTimes(1));

        const payloads = getCustomizedComponentEventPayloads({
            componentName: 'transactions',
            appearance: { titles: 'hidden' },
            componentProps: { pagination: { defaultLimit: 25 } },
            locale: 'en-US',
        }).filter(payload => payload !== null);
        expect(payloads).toHaveLength(2);

        payloads.forEach(payload => setupContext.sendAnalyticsEvent(payload));

        expect(setupContext.analyticsPayload).toEqual(payloads);
        expect(http).toHaveBeenCalledTimes(1);

        setup.resolve(setupResponse);
        await refresh;
        await vi.waitFor(() => expect(http).toHaveBeenCalledTimes(3));
        expect(http).toHaveBeenNthCalledWith(3, expect.any(Function), expect.objectContaining({ path: 'https://analytics.test/engage' }));
        expect(setupContext.analyticsPayload).toEqual(payloads);

        profile.resolve({});
        await vi.waitFor(() => expect(http).toHaveBeenCalledTimes(5));

        for (const [index, payload] of payloads.entries()) {
            expect(http).toHaveBeenNthCalledWith(
                index + 4,
                expect.any(Function),
                expect.objectContaining({
                    path: 'https://analytics.test/track',
                    method: 'POST',
                    body: payload,
                })
            );
        }
        expect(setupContext.analyticsPayload).toBeUndefined();

        http.mockResolvedValueOnce(setupResponse);
        await setupContext.refresh(new AbortController().signal);
        await vi.waitFor(() => expect(http).toHaveBeenCalledTimes(7));

        const trackedPayloads = http.mock.calls
            .filter(([, options]) => options.path === 'https://analytics.test/track')
            .map(([, options]) => options.body);
        expect(trackedPayloads).toEqual(payloads);
    });

    it('sends events immediately once the setup endpoints are live', async () => {
        const { http, setupContext } = createSetupContext();
        setupContext.analyticsEnabled = true;

        await setupContext.refresh(new AbortController().signal);
        await vi.waitFor(() => expect(http).toHaveBeenCalledTimes(3)); // setup + accounts + engage

        const payload = new URLSearchParams({ data: 'updated-theme-event' });
        setupContext.sendAnalyticsEvent(payload);

        await vi.waitFor(() => expect(http).toHaveBeenCalledTimes(4));
        expect(setupContext.analyticsPayload).toBeUndefined();
        expect(http.mock.calls[3]?.[1]).toMatchObject({ body: payload });
    });

    it('re-queues events that fail to send so the next refresh retries them', async () => {
        const http = vi
            .fn()
            .mockResolvedValueOnce(setupResponse)
            .mockResolvedValueOnce(accounts)
            .mockResolvedValueOnce({})
            .mockRejectedValue(new Error('network down'));
        const setupContext = new SetupContext({ http } as never);
        setupContext.analyticsEnabled = true;

        const payload = new URLSearchParams({ data: 'initiated-core-event' });
        setupContext.sendAnalyticsEvent(payload);

        await setupContext.refresh(new AbortController().signal);

        await vi.waitFor(() => expect(http).toHaveBeenCalledTimes(4));
        expect(setupContext.analyticsPayload).toEqual([payload]);

        // A later refresh retries the failed payload.
        http.mockResolvedValueOnce(setupResponse).mockResolvedValue({});
        await setupContext.refresh(new AbortController().signal);

        await vi.waitFor(() => expect(setupContext.analyticsPayload).toBeUndefined());
    });

    it('ignores events when analytics is disabled', () => {
        const { http, setupContext } = createSetupContext();
        setupContext.analyticsEnabled = false;

        setupContext.sendAnalyticsEvent(new URLSearchParams({ data: 'initiated-core-event' }));

        expect(setupContext.analyticsPayload).toBeUndefined();
        expect(http).not.toHaveBeenCalled();
    });
});
