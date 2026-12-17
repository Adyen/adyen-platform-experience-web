import { chromium, expect, type Page } from '@playwright/test';
import { preview } from 'vite';

// Exercise the built modules without Storybook's service worker or any host-provided API responses.
async function checkDemo(page: Page, base: string, withProduction: boolean) {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => {
        if (['fetch', 'xhr'].includes(request.resourceType())) errors.push(request.url());
    });
    await page.route(base, route =>
        route.fulfill({
            contentType: 'text/html',
            headers: { 'Content-Security-Policy': "connect-src 'none'" },
            body: `<link rel="stylesheet" href="/adyen-platform-experience-web.css"><div id="overview"></div><div id="details"></div>`,
        })
    );
    await page.goto(base);

    const state = await page.evaluateHandle(async loadProduction => {
        const originalFetch = window.fetch;
        const productionUrl = '/adyen-platform-experience-web.js';
        const demoUrl = '/demo/adyen-platform-experience-web-demo.js';
        if (loadProduction) await import(productionUrl);
        const originalSdk = Reflect.get(window, 'AdyenPlatformExperienceWeb');
        if (Boolean(originalSdk) !== loadProduction) throw new Error('Unexpected production SDK global before demo import.');
        const { DemoTransactionsOverview, DemoTransactionDetails, updateDemo } = await import(demoUrl);
        const overview = new DemoTransactionsOverview().mount('#overview');
        const details = new DemoTransactionDetails().mount('#details');
        await updateDemo({ themeMode: 'dark' });
        return { originalFetch, originalSdk, overview, details, updateDemo };
    }, withProduction);

    await Promise.all([
        expect(page.getByRole('grid').getByRole('gridcell').first()).toBeVisible(),
        expect(page.getByText('Original amount', { exact: true })).toBeVisible(),
        expect(page.locator('#overview')).toHaveAttribute('data-adyen-pe-theme', 'dark'),
        expect(page.locator('#details')).toHaveAttribute('data-adyen-pe-theme', 'dark'),
    ]);
    await state.evaluate(async ({ overview, updateDemo }) => {
        overview.unmount();
        await updateDemo({ themeMode: 'light' });
    });
    await expect(page.locator('#overview')).toBeEmpty();
    await expect(page.locator('#details')).not.toHaveAttribute('data-adyen-pe-theme', 'dark');
    await expect(page.getByText('Original amount', { exact: true })).toBeVisible();
    const unchanged = await state.evaluate(({ details, originalFetch, originalSdk }) => {
        details.unmount();
        return window.fetch === originalFetch && Reflect.get(window, 'AdyenPlatformExperienceWeb') === originalSdk;
    });
    expect(unchanged).toBe(true);
    expect(errors).toEqual([]);
}

const browser = await chromium.launch();
try {
    const server = await preview({ configFile: false, build: { outDir: 'dist-cdn' }, preview: { host: '127.0.0.1', port: 0 } });
    try {
        for (const withProduction of [false, true]) {
            const page = await browser.newPage();
            await checkDemo(page, server.resolvedUrls!.local[0]!, withProduction);
            await page.close();
            console.log(`Demo CDN check passed ${withProduction ? 'alongside the production SDK' : 'standalone'}.`);
        }
    } finally {
        await server.close();
    }
} finally {
    await browser.close();
}
