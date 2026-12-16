import { getResponse } from 'msw';
import { Core, type CoreOptions } from '@integration-components/core';
import { getMockHandlers } from '@integration-components/testing/msw';
import { analyticsMock } from '../../../mocks/mock-server/eventDispatcher';
import { balanceAccountMock } from '../../../mocks/mock-server/balanceAccounts';
import { setupMock } from '../../../mocks/mock-server/setup';
import { TRANSACTIONS } from '../../domains/transactions/mocks/mock-data/transactions';
import { transactionsMocks } from '../../domains/transactions/mocks/mock-server/transactions';
import { TransactionDetails, TransactionsOverview } from '../../domains/transactions/publish/src';

/**
 * Spike: a Core that answers its API requests from the mock data the library already maintains for Storybook and
 * the integration tests. Components mounted with it render without a backend, a session or network interception.
 * Only the Transactions domain is wired so far.
 */
const handlers = getMockHandlers([setupMock, balanceAccountMock, analyticsMock, transactionsMocks]);

const demoFetch: typeof fetch = async (input, init) => {
    const request = new Request(input, init);
    const response = await getResponse(handlers, request);
    if (response) return response;

    return new Response(JSON.stringify({ status: 501, detail: `No demo data for ${request.method} ${request.url}` }), {
        status: 501,
        headers: { 'Content-Type': 'application/json' },
    });
};

export type DemoCoreOptions = Omit<CoreOptions, 'analytics' | 'environment' | 'fetch' | 'loadingContext' | 'onSessionCreate'>;

/** Props for the components that cannot render without being told what to show. */
export const DEMO_COMPONENT_PROPS = {
    TransactionDetails: { id: TRANSACTIONS[0]!.id },
} as const;

let hasWarned = false;

export async function createDemoCore(options: DemoCoreOptions = {}) {
    if (!hasWarned) {
        hasWarned = true;
        console.warn('[adyen-platform-experience-web] Demo core in use: components show sample data. Do not ship it.');
    }

    const core = new Core({
        ...options,
        analytics: { enabled: false },
        environment: 'test',
        fetch: demoFetch,
        onSessionCreate: async () => ({ id: 'demo-session', token: 'demo-token' }),
    });
    return core.initialize();
}

let sharedCore: Promise<Core> | undefined;
let pendingUpdate = Promise.resolve();

function getSharedCore() {
    return (sharedCore ??= createDemoCore().catch(error => {
        sharedCore = undefined;
        throw error;
    }));
}

/** Apply theme and locale changes in order, including updates made before the first mount. */
export function updateDemo(options: Pick<DemoCoreOptions, 'themeMode' | 'customTheme' | 'locale'>): Promise<void> {
    const update = pendingUpdate.then(async () => {
        const core = await getSharedCore();
        await core.update({
            ...('themeMode' in options && { themeMode: options.themeMode }),
            ...('customTheme' in options && { customTheme: options.customTheme }),
            ...('locale' in options && { locale: options.locale }),
        });
    });
    // A failed update rejects for its caller without blocking subsequent mounts or updates.
    pendingUpdate = update.catch(() => undefined);
    return update;
}

// Document-level theme CSS reaches shadow previews through their host. Several demos may share one host.
const shadowHosts = new WeakMap<Element, number>();

function registerShadowHost(core: Core, target: Element) {
    const root = target.getRootNode();
    if (!(root instanceof ShadowRoot)) return;
    const { host } = root;
    const count = shadowHosts.get(host) ?? 0;
    if (!count) core.registerThemeRoot(host);
    shadowHosts.set(host, count + 1);
    return () => {
        const remaining = shadowHosts.get(host)! - 1;
        if (remaining) {
            shadowHosts.set(host, remaining);
        } else {
            shadowHosts.delete(host);
            core.unregisterThemeRoot(host);
        }
    };
}

interface DemoComponent {
    mount(target: Element | string): this;
    unmount(): this;
}

function demoComponent(create: (core: Core) => { mount(target: Element): void; remove(): void }): new () => DemoComponent {
    return class implements DemoComponent {
        private generation = 0;
        private cleanup?: () => void;

        mount(target: Element | string) {
            const element = typeof target === 'string' ? document.querySelector(target) : target;
            if (!element) throw new Error(`[Demo] Mount target not found: ${target}`);

            this.unmount();
            const generation = this.generation;
            pendingUpdate
                .then(getSharedCore)
                .then(core => {
                    if (generation !== this.generation) return;
                    const unregister = registerShadowHost(core, element);
                    this.cleanup = unregister;
                    const component = create(core);
                    this.cleanup = () => {
                        component.remove();
                        unregister?.();
                    };
                    component.mount(element);
                })
                .catch(error => {
                    if (generation !== this.generation) return;
                    this.unmount();
                    console.error('[adyen-platform-experience-web] Could not mount demo component', error);
                });
            return this;
        }

        unmount() {
            // Invalidate a pending mount even when no component has been created yet.
            this.generation++;
            this.cleanup?.();
            this.cleanup = undefined;
            return this;
        }
    };
}

export const DemoTransactionsOverview = demoComponent(core => new TransactionsOverview({ core }));
export const DemoTransactionDetails = demoComponent(core => new TransactionDetails({ core, ...DEMO_COMPONENT_PROPS.TransactionDetails }));
