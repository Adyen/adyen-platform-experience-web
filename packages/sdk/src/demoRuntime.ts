import { Core, type CdnFetcher, type CoreOptions } from '@integration-components/core';
import type { DemoScenario, DemoScenarios } from '@integration-components/testing/demo';

const datasets = import.meta.glob('../../shared/assets/src/datasets/**/*.json', { import: 'default' });
const loadDataset: CdnFetcher = async <T>({ name, subFolder, fallback }: Parameters<CdnFetcher>[0]) => {
    const load = datasets[`../../shared/assets/src/datasets/${subFolder ? `${subFolder}/` : ''}${name}.json`];
    return (load ? await load() : fallback) as T;
};

function createDemoCore() {
    const core = new Core({
        analytics: { enabled: false },
        environment: 'test',
        onSessionCreate: async () => ({ id: 'demo-session', token: 'demo-token' }),
    });
    // Components ship config defaults and a local dataset fallback. No CDN service is needed in a preview.
    core.getCdnConfig = async ({ fallback }) => fallback!;
    core.getCdnDataset = loadDataset;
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
export function updateDemo(options?: Pick<CoreOptions, 'themeMode' | 'customTheme' | 'locale'> | null): Promise<void> {
    const update = pendingUpdate.then(async () => {
        if (!options) return;
        const changes = {
            ...('themeMode' in options && { themeMode: options.themeMode }),
            ...('customTheme' in options && { customTheme: options.customTheme }),
            ...('locale' in options && { locale: options.locale }),
        };
        if (!Object.keys(changes).length) return;
        const core = await getSharedCore();
        await core.update(changes);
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
        const current = shadowHosts.get(host);
        if (!current) return;
        if (current > 1) {
            shadowHosts.set(host, current - 1);
        } else {
            shadowHosts.delete(host);
            core.unregisterThemeRoot(host);
        }
    };
}

// A loader owns one session for all mounted views of a journey. The last unmount discards its state.
type Loader = DemoScenario['loadHandlers'];
type Session = { journey: object; views: Set<() => void>; handlers?: ReturnType<Loader> };
const active = new Map<Loader, Session>();

function registerView(load: Loader, session: Session, render: () => void) {
    session.views.add(render);
    active.set(load, session);
    return () => {
        session.views.delete(render);
        if (!session.views.size) active.delete(load);
    };
}

export const loadActiveHandlers = () =>
    Promise.all(
        Array.from(active, ([load, session]) => {
            const refresh = () => session.views.forEach(render => render());
            session.handlers ??= Promise.resolve()
                .then(() => load(refresh, session.journey))
                .catch(error => {
                    // Keep other journeys available and retry this loader on the next request.
                    session.handlers = undefined;
                    console.error('[adyen-platform-experience-web] Could not load demo handlers', error);
                    return [];
                });
            return session.handlers;
        })
    );

interface DemoInstance {
    mount(target: Element | string): this;
    unmount(): this;
}

export interface DemoConstructor {
    new (options?: { scenario?: string }): DemoInstance;
    readonly scenarios: readonly Readonly<{ id: string; label?: string; description?: string }>[];
}

export function demoComponent(scenarios: DemoScenarios): DemoConstructor {
    return class {
        public static readonly scenarios = Object.freeze(
            Object.entries(scenarios).map(([id, { label, description }]) => Object.freeze({ id, label, description }))
        );
        private readonly scenario: DemoScenario;
        private generation = 0;
        private cleanup?: () => void;

        constructor({ scenario = 'default' }: { scenario?: string } = {}) {
            if (typeof scenario !== 'string' || !Object.hasOwn(scenarios, scenario)) throw new RangeError(`[Demo] Unknown scenario: ${scenario}`);
            this.scenario = scenarios[scenario]!;
        }

        mount(target: Element | string) {
            const element = typeof target === 'string' ? document.querySelector(target) : target;
            if (!element) throw new Error(`[Demo] Mount target not found: ${target}`);

            this.unmount();
            const generation = this.generation;
            const onMountError = (error: unknown) => {
                if (generation !== this.generation) return;
                this.unmount();
                console.error('[adyen-platform-experience-web] Could not mount demo component', error);
            };
            pendingUpdate
                .then(getSharedCore)
                .then(core => {
                    if (generation !== this.generation) return;
                    const session = active.get(this.scenario.loadHandlers) ?? { journey: {}, views: new Set<() => void>() };
                    const component = this.scenario.create(core, session.journey);
                    const unregister = registerShadowHost(core, element);
                    const render = async () => component.mount(element);
                    const release = registerView(this.scenario.loadHandlers, session, () => render().catch(onMountError));
                    this.cleanup = () => {
                        try {
                            component.remove();
                        } finally {
                            release();
                            unregister?.();
                        }
                    };
                    return render();
                })
                .catch(onMountError);
            return this;
        }

        unmount() {
            // Invalidate a pending mount even when no component has been created yet.
            this.generation++;
            const cleanup = this.cleanup;
            this.cleanup = undefined;
            cleanup?.();
            return this;
        }
    };
}
