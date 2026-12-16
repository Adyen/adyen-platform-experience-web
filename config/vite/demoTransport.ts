import { fileURLToPath } from 'node:url';
import { normalizePath, type Plugin } from 'vite';

const httpModule = normalizePath(fileURLToPath(new URL('../../packages/shared/core/src/Http/http.ts', import.meta.url)));
const demoFetchModule = normalizePath(fileURLToPath(new URL('../../packages/sdk/src/demoFetch.ts', import.meta.url)));
const demoDependency = /\/(?:mocks|msw|@mswjs|packages\/shared\/testing)\/|\/packages\/sdk\/src\/demo(?:Fetch)?\.ts(?:\?|$)/;

export const demoTransport = (): Plugin => ({
    name: 'demo-transport',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
        if (normalizePath(id) !== httpModule) return null;

        // Shadow fetch only inside Core's HTTP module. The handlers import Core themselves,
        // so loading them eagerly would introduce a cycle during module initialization.
        const binding = `const fetch = async (...args) => (await import(${JSON.stringify(demoFetchModule)})).demoFetch(...args);`;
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
    generateBundle(_, bundle) {
        for (const chunk of Object.values(bundle)) {
            if (chunk.type !== 'chunk') continue;
            for (const id of chunk.moduleIds) {
                if (demoDependency.test(normalizePath(id))) {
                    this.error(`Production SDK chunk "${chunk.fileName}" includes demo dependency "${id}".`);
                }
            }
        }
    },
});
