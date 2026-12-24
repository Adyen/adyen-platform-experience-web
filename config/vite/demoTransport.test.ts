/**
 * @vitest-environment node
 */
import { build, type Plugin } from 'vite';
import { expect, test } from 'vitest';
import { demoTransport, rejectDemoDependencies } from './demoTransport';

// Exercise Rollup's actual module graph, including dependencies behind a lazy import.
const buildFixture = (plugin: Plugin, dependency: string) =>
    build({
        configFile: false,
        logLevel: 'silent',
        plugins: [
            plugin,
            {
                name: 'fixture',
                resolveId: id => (id === 'fixture-dependency' ? dependency : id),
                load: id => (id === dependency ? 'export const value = 1;' : `export const load = () => import('fixture-dependency');`),
            },
        ],
        build: { write: false, lib: { entry: 'entry', formats: ['es'], fileName: 'fixture' } },
    });

test.each([
    '/repo/node_modules/msw/lib/core/index.js',
    '/repo/packages/domains/example/mocks/mock-data/rows.ts',
    '/repo/packages/domains/example/demo/scenarios/default.ts',
    '/repo/packages/sdk/src/demoRuntime.ts',
    '/repo/packages/shared/testing/src/fixtures/index.ts',
])('rejects a lazy production dependency on %s', async id => {
    await expect(buildFixture(rejectDemoDependencies(), id)).rejects.toThrow('includes demo dependency');
});

test('fails the demo build if the HTTP module no longer loads the local transport', async () => {
    await expect(buildFixture(demoTransport(), '/repo/other-http.js')).rejects.toThrow('missing its local HTTP transport');
});
