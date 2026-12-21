/**
 * @vitest-environment node
 */
import { build, type Plugin } from 'vite';
import { expect, test } from 'vitest';
import { demoTransport, rejectDemoDependencies, rewriteKycTags } from './demoTransport';

// Exercise Rollup's actual module graph, including dependencies behind a lazy import.
const buildFixture = (plugin: Plugin, dependency: string, source = 'export const value = 1;') =>
    build({
        configFile: false,
        logLevel: 'silent',
        plugins: [
            plugin,
            {
                name: 'fixture',
                resolveId: id => (id === 'fixture-dependency' ? dependency : id),
                load: id => (id === dependency ? source : `export const load = () => import('fixture-dependency');`),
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

test('rewrites paired and self-closing KYC elements without renaming other tags', () => {
    const template = `<adyen-business-financing :locale="locale"></adyen-business-financing>
        <adyen-terms-of-service-management/><adyen-business-financing-help/>`;
    expect(rewriteKycTags(template)).toBe(`<adyen-demo-business-financing :locale="locale"></adyen-demo-business-financing>
        <adyen-demo-terms-of-service-management/><adyen-business-financing-help/>`);
});

test('rejects a KYC transport that bypasses the demo fetch binding', async () => {
    const http = '/repo/node_modules/@adyen/kyc-components/dist/http-abc.js';
    await expect(buildFixture(demoTransport(), http, 'export const request = url => window.fetch(url);')).rejects.toThrow('KYC HTTP');
});

test('rejects a changed KYC registration rather than claiming a production tag', async () => {
    const terms = '/repo/node_modules/@adyen/kyc-components/dist/adyen-terms-of-service-management.js';
    await expect(buildFixture(demoTransport(), terms, 'customElements.define("adyen-terms-of-service-management", Element);')).rejects.toThrow(
        'KYC registration'
    );
});
