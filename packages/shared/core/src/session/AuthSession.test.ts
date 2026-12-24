// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import AuthSession from './AuthSession';
import sessionReady from './utils/sessionReady';
import { checkComponentPermission, subscribeToSession } from '../setupConfig';
import { noop } from '@integration-components/utils';
import type { EndpointData } from '@integration-components/types/api/endpoints';

describe('AuthSession', () => {
    let session: AuthSession;
    let sessionsCreated: number;
    const accounts: EndpointData<'getAccounts'> = {
        data: [{ accountKey: 'holder-key', accountType: 'BalanceAccountHolder' }],
    };
    const setupResponse = { endpoints: { getAccounts: { method: 'GET', url: 'accounts' } } };

    const settle = async () => {
        for (let i = 0; i < 2; i++) await new Promise(resolve => setTimeout(resolve, 10));
    };

    const mountComponent = () => {
        const unmount = subscribeToSession(session, { onContextChange: noop, onUnsubscribe: noop });
        void checkComponentPermission(undefined, session);
        return unmount;
    };

    beforeEach(() => {
        sessionsCreated = 0;
        vi.stubGlobal(
            'fetch',
            vi.fn(async input => Response.json(String(input).endsWith('/setup') ? setupResponse : accounts))
        );
        session = new AuthSession();
        session.loadingContext = 'https://example.test/';
        session.onSessionCreate = async () => ({ id: `session-${++sessionsCreated}`, token: 'opaque-token' });
    });

    afterEach(() => {
        session.freeze();
        vi.unstubAllGlobals();
    });

    test.each(['empty accounts', 'an accounts endpoint failure'])(
        'reports %s as a session error and recovers after a successful refresh',
        async failure => {
            const fetch = vi.mocked(globalThis.fetch);
            fetch
                .mockResolvedValueOnce(Response.json(setupResponse))
                .mockResolvedValueOnce(failure === 'empty accounts' ? Response.json({ data: [] }) : Response.json({}, { status: 500 }));
            const unmount = mountComponent();

            await vi.waitFor(() => expect(session.context.hasError).toBe(true));
            expect(session.context.refreshing).toBe(false);
            expect(session.context.accounts).toBeUndefined();
            expect(session.context.endpoints.getAccounts).toBeUndefined();

            session.refresh();
            await vi.waitFor(() => expect(session.context.accounts).toEqual(accounts.data));
            expect(session.context.hasError).toBe(false);
            expect(session.context.refreshing).toBe(false);
            expect(fetch.mock.calls.filter(([url]) => String(url).endsWith('/accounts'))).toHaveLength(2);

            unmount();
        }
    );

    test('should reuse a session without a deadline across component mounts and session ready checks', async () => {
        const unmountFirst = mountComponent();
        await settle();
        expect(sessionsCreated).toBe(1);

        const unmountSecond = mountComponent();
        await settle();

        unmountFirst();
        unmountSecond();
        const unmountThird = mountComponent();
        await settle();

        await sessionReady(session);
        unmountThird();
        await sessionReady(session);
        await settle();

        expect(sessionsCreated).toBe(1);
        expect(session.context.isExpired).toBe(false);
    });
});
