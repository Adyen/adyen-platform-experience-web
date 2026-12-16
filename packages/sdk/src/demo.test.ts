/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { http } from '@integration-components/core';
import { TransactionDetails, TransactionsOverview } from '../../domains/transactions/publish/src';
import { createDemoCore, DEMO_COMPONENT_PROPS, DemoTransactionDetails, DemoTransactionsOverview, updateDemo } from './demo';

// Keep the real demo core and theme manager, but avoid loading the Vue views and their CSS in jsdom.
vi.mock('../../domains/transactions/publish/src', () => {
    class ElementStub {
        public mount = vi.fn();
        public remove = vi.fn();
    }
    return { TransactionsOverview: vi.fn(ElementStub), TransactionDetails: vi.fn(ElementStub) };
});

const API = 'https://platform-components-external-test.adyen.com/platform-components-external/api/v1';

describe('createDemoCore', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('answers setup, balance accounts and transactions from the bundled mocks, without the network', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const networkFetch = vi.fn(() => Promise.reject(new Error('network must not be used')));
        vi.stubGlobal('fetch', networkFetch);

        const core = await createDemoCore({ locale: 'en-US' });
        const demoFetch = core.options.fetch!;

        const setup = await (await demoFetch(`${API}/setup`, { method: 'POST' })).json();
        expect(Object.keys(setup.endpoints)).toContain('getTransactions');

        const accounts = await (await demoFetch(`${API}/balanceAccounts`)).json();
        const balanceAccountId = accounts.data[0].id;
        const transactions = await (await demoFetch(`${API}/transactions?balanceAccountId=${balanceAccountId}`)).json();
        expect(transactions.data.length).toBeGreaterThan(0);

        const details = await demoFetch(`${API}/transactions/${DEMO_COMPONENT_PROPS.TransactionDetails.id}`);
        expect(details.ok).toBe(true);
        expect(networkFetch).not.toHaveBeenCalled();
    });

    it('answers 501 for an endpoint that has no demo data yet', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const core = await createDemoCore();
        expect((await core.options.fetch!(`${API}/payouts`)).status).toBe(501);
    });
});

describe('demo components', () => {
    afterEach(() => {
        document.body.replaceChildren();
        vi.clearAllMocks();
        vi.restoreAllMocks();
    });

    it('returns the instance immediately, shares a core and supplies the sample transaction', async () => {
        const target = document.createElement('div');
        target.id = 'overview';
        document.body.append(target);
        const overview = new DemoTransactionsOverview();
        expect(overview.mount('#overview')).toBe(overview);
        const details = new DemoTransactionDetails().mount(document.createElement('div'));

        await vi.waitFor(() => expect(TransactionDetails).toHaveBeenCalledOnce());
        const [{ core }] = vi.mocked(TransactionsOverview).mock.calls[0]!;
        expect(vi.mocked(TransactionsOverview).mock.instances[0]!.mount).toHaveBeenCalledWith(target);
        expect(vi.mocked(TransactionDetails).mock.calls[0]![0].core).toBe(core);
        expect(vi.mocked(TransactionDetails).mock.calls[0]![0].id).toBe(DEMO_COMPONENT_PROPS.TransactionDetails.id);
        overview.unmount();
        details.unmount();
    });

    it('cancels pending mounts and removes the previous instance on remount', async () => {
        const first = document.createElement('div');
        const second = document.createElement('div');
        new DemoTransactionDetails().mount(first).unmount();
        const overview = new DemoTransactionsOverview().mount(first).mount(second);
        await vi.waitFor(() => expect(TransactionsOverview).toHaveBeenCalledOnce());
        expect(TransactionDetails).not.toHaveBeenCalled();
        const instance = vi.mocked(TransactionsOverview).mock.instances[0]!;
        expect(instance.mount).toHaveBeenCalledWith(second);
        overview.mount(first).unmount();
        expect(instance.remove).toHaveBeenCalledOnce();
    });

    it('applies updates before and after mounting, and keeps a shared shadow host themed until its last unmount', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const root = host.attachShadow({ mode: 'open' });
        const first = document.createElement('div');
        const second = document.createElement('div');
        root.append(first, second);

        void updateDemo({ themeMode: 'dark' });
        const overview = new DemoTransactionsOverview().mount(first);
        const details = new DemoTransactionDetails().mount(second);
        await vi.waitFor(() => expect(host.getAttribute('data-adyen-pe-theme')).toBe('dark'));
        overview.unmount();
        await updateDemo({ themeMode: 'light', customTheme: { light: { primary: '#0f766e' } } });
        expect(host.hasAttribute('data-adyen-pe-theme')).toBe(false);
        expect(getComputedStyle(host).getPropertyValue('--adyen-sdk-color-primary')).toBe('#0f766e');
        details.unmount();
        expect(getComputedStyle(host).getPropertyValue('--adyen-sdk-color-primary')).toBe('');
    });
});

describe('http', () => {
    it('uses the fetch it is given instead of the global one', async () => {
        const globalFetch = vi.fn();
        vi.stubGlobal('fetch', globalFetch);
        const injected = vi.fn(async () => new Response(JSON.stringify({ ok: 1 }), { headers: { 'Content-Type': 'application/json' } }));

        await expect(
            http({ method: 'GET', path: 'x', loadingContext: 'https://example.test/', versionless: true, fetch: injected })
        ).resolves.toEqual({
            ok: 1,
        });
        expect(injected).toHaveBeenCalledTimes(1);
        expect(globalFetch).not.toHaveBeenCalled();
        vi.unstubAllGlobals();
    });
});
