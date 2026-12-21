import { fileURLToPath } from 'node:url';
import { normalizePath, type Plugin } from 'vite';

const httpModule = normalizePath(fileURLToPath(new URL('../../packages/shared/core/src/Http/http.ts', import.meta.url)));
const demoFetchModule = normalizePath(fileURLToPath(new URL('../../packages/sdk/src/demoFetch.ts', import.meta.url)));
const demoDependency =
    /(?:^|\/)(?:mocks|fixtures|msw|@mswjs|packages\/shared\/testing|packages\/domains\/[^/]+\/demo)(?:\/|$)|\/packages\/sdk\/src\/demo/;

export const demoTransport = (): Plugin => ({
    name: 'demo-transport',
    apply: 'build',
    enforce: 'pre',
    resolveId(source) {
        return source === 'virtual:adyen-demo-fetch' ? demoFetchModule : null;
    },
    transform(code, id) {
        if (id !== httpModule) return null;

        // Shadow fetch only inside Core's HTTP module. The handlers import Core themselves,
        // so loading them eagerly would introduce a cycle during module initialization.
        const binding = `const fetch = async (...args) => (await import('virtual:adyen-demo-fetch')).demoFetch(...args);`;
        return { code: `${binding}\n${code}`, map: null };
    },
    generateBundle(_, bundle) {
        const hasTransport = Object.values(bundle).some(chunk => chunk.type === 'chunk' && chunk.moduleIds.includes(demoFetchModule));
        if (!hasTransport) this.error('Demo build is missing its local HTTP transport.');
    },
});

export const rejectDemoDependencies = (): Plugin => ({
    name: 'reject-demo-dependencies',
    apply: 'build',
    generateBundle() {
        // Check the whole graph, including lazy, external and tree-shaken dependencies.
        for (const id of this.getModuleIds()) {
            if (demoDependency.test(normalizePath(id))) {
                this.error(`Production SDK includes demo dependency "${id}".`);
            }
        }
    },
});
