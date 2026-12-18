import { resolve } from 'node:path';
import { chromium, expect } from '@playwright/test';
import { build, preview } from 'vite';

// Never put a private fixture in a release directory, even when running checks after a real build.
const outDir = resolve('.demo/fixture/dist');
await build({
    configFile: 'packages/sdk/vite.config.ts',
    mode: 'cdn-demo',
    build: { outDir, rollupOptions: { input: resolve('packages/sdk/tests/demoFixture.ts') } },
});

const server = await preview({ configFile: false, build: { outDir }, preview: { host: '127.0.0.1', port: 0 } });
try {
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage();
        const base = server.resolvedUrls!.local[0]!;
        const errors: string[] = [];
        page.on('pageerror', error => errors.push(error.message));
        page.on('request', request => {
            if (!request.url().startsWith(base)) errors.push(request.url());
        });
        await page.route(base, route =>
            route.fulfill({ contentType: 'text/html', headers: { 'Content-Security-Policy': "connect-src 'none'" }, body: '<main></main>' })
        );
        await page.goto(base);
        const fetch = await page.evaluateHandle(() => window.fetch);
        await page.evaluate(async url => {
            const { Fixture, updateDemo } = await import(url);
            await updateDemo({ locale: 'de-DE' });
            new Fixture().mount('main');
        }, '/adyen-platform-experience-web-demo.js');
        await expect(page.getByRole('main')).toHaveText('501');
        expect(await fetch.evaluate(original => original === window.fetch && !('AdyenPlatformExperienceWeb' in window))).toBe(true);
        expect(errors).toEqual([]);
    } finally {
        await browser.close();
    }
} finally {
    await server.close();
}
