import { readFile } from 'node:fs/promises';
import { chromium, expect, type Page } from '@playwright/test';
import { preview } from 'vite';
import { checkCapital } from './demo-cdn/capital';
import { checkCashOut } from './demo-cdn/cashOut';
import { checkDisputes } from './demo-cdn/disputes';
import { checkPaymentLinks } from './demo-cdn/paymentLinks';
import { checkPayouts } from './demo-cdn/payouts';
import { mountPreview } from './demo-cdn/preview';
import { checkReports } from './demo-cdn/reports';

// Exercise the built modules without Storybook's service worker or any host-provided API responses.
async function checkDemo(page: Page, base: string, withProduction: boolean) {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
        if (message.type() === 'error' && !message.text().startsWith('Failed to load resource:')) errors.push(message.text());
    });
    page.on('request', request => {
        if (['fetch', 'xhr'].includes(request.resourceType())) errors.push(request.url());
        if (!request.url().startsWith(base) && request.resourceType() !== 'image') errors.push(request.url());
    });
    page.on('requestfailed', request => {
        if (request.url().startsWith(base)) errors.push(request.url());
    });
    await page.route('**/*', route => (route.request().url().startsWith(base) ? route.continue() : route.abort()));
    await page.route(base, route =>
        route.fulfill({
            contentType: 'text/html',
            headers: { 'Content-Security-Policy': "connect-src 'none'; worker-src 'none'" },
            body: `<link rel="stylesheet" href="/adyen-platform-experience-web.css"><div id="overview"></div><div id="details"></div>`,
        })
    );
    await page.goto(base);
    expect(await page.evaluate(() => document.styleSheets[0]?.cssRules.length)).toBeGreaterThan(0);

    const state = await page.evaluateHandle(async loadProduction => {
        // HTTP previews outside localhost lack randomUUID. Exercise the SDK fallback in the standalone run.
        if (!loadProduction) Object.defineProperty(crypto, 'randomUUID', { value: undefined });
        const originalFetch = window.fetch;
        const productionUrl = '/adyen-platform-experience-web.js';
        const demoUrl = '/demo/adyen-platform-experience-web-demo.js';
        if (loadProduction) await import(productionUrl);
        const originalSdk = Reflect.get(window, 'AdyenPlatformExperienceWeb');
        if (Boolean(originalSdk) !== loadProduction) throw new Error('Unexpected production SDK global before demo import.');
        // Production loads KYC lazily. Stand in for a host that already registered
        // those names without instantiating a production session.
        const hostTags = ['adyen-business-financing', 'adyen-terms-of-service-management'];
        if (loadProduction) {
            for (const tag of hostTags) customElements.define(tag, class extends HTMLElement {});
        }
        const registrations = hostTags.map(tag => [tag, customElements.get(tag)] as const);
        const demo = await import(demoUrl);
        const { DemoTransactionsOverview, DemoTransactionDetails, updateDemo } = demo;
        const wrappers = Object.keys(demo).filter(name => name.startsWith('Demo'));
        if (originalSdk) {
            const components = Object.keys(originalSdk).filter(name => !name.startsWith('AdyenPlatformExperience'));
            if (components.length !== wrappers.length || components.some(name => !wrappers.includes(`Demo${name}`))) {
                throw new Error(`Mismatched public SDK and demo exports: ${components} / ${wrappers}`);
            }
        }
        for (const name of wrappers) {
            const Component = demo[name];
            if (!Component.scenarios.some(({ id }: { id: string }) => id === 'default')) throw new Error('Missing default scenario');
            try {
                new Component({ scenario: 'unknown' });
                throw new Error('Accepted unknown scenario');
            } catch (error) {
                if (!(error instanceof RangeError)) throw error;
            }
        }
        const overview = new DemoTransactionsOverview().mount('#overview');
        const details = new DemoTransactionDetails(loadProduction ? { scenario: 'default' } : undefined).mount('#details');
        return { originalFetch, originalSdk, overview, details, updateDemo, registrations };
    }, withProduction);

    const grid = page.getByRole('grid');
    const details = page.locator('#details');
    const payment = grid.getByRole('row').filter({ hasText: 'Klarna Pay Later' }).first();
    await expect(payment).toContainText('216.50 USD');
    await expect(payment).toContainText('220.00 USD');
    await expect(details).toContainText('216.50 USD');
    await expect(details).toContainText('220.00 USD');
    await expect(details).toContainText('Gross amount');

    await payment.click();
    const dialog = page.getByRole('dialog', { name: 'Transaction details' });
    await expect(dialog).toContainText('216.50 USD');
    await dialog.getByRole('tab', { name: 'Details', exact: true }).click();
    await expect(dialog).toContainText('PSP reference');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download', exact: true }).click();
    expect(await readFile(await (await download).path(), 'utf8')).toContain('216.50');

    await state.evaluate(({ updateDemo }) => updateDemo({ themeMode: 'dark', locale: 'de-DE' }));
    await Promise.all([
        expect(grid.getByRole('columnheader', { name: 'Bruttobetrag' })).toBeVisible(),
        expect(details).toContainText('Bruttobetrag'),
        expect(payment).toContainText('216,50 USD'),
        expect(page.locator('#overview')).toHaveAttribute('data-adyen-pe-theme', 'dark'),
        expect(page.locator('#details')).toHaveAttribute('data-adyen-pe-theme', 'dark'),
    ]);
    await state.evaluate(async ({ overview, updateDemo }) => {
        overview.unmount();
        await updateDemo({ themeMode: 'light', locale: 'en-US' });
    });
    await expect(page.locator('#overview')).toBeEmpty();
    await expect(page.locator('#details')).not.toHaveAttribute('data-adyen-pe-theme', 'dark');
    await expect(details).toContainText('Gross amount');
    await expect(details).toContainText('216.50 USD');
    await state.evaluate(({ details }) => {
        details.unmount();
    });
    await expect(details).toBeEmpty();
    await checkPayouts(page);
    await checkReports(page);
    await checkCapital(page);
    await checkPaymentLinks(page);
    await checkDisputes(page);
    await checkCashOut(page);
    const closeLink = await mountPreview(page, 'PaymentLinkDetails');
    const closePayout = await mountPreview(page, 'PayoutDetails', '#details');
    await expect(details).toContainText('900.00 EUR');
    await expect(page.locator('#overview')).toContainText('REF-001');
    await closePayout();
    await page.getByRole('button', { name: 'Expire now' }).click();
    await page.getByRole('button', { name: 'Expire link' }).click();
    await expect(page.locator('#overview')).toContainText('Link has been deactivated');
    await closeLink();
    const unchanged = await state.evaluate(({ originalFetch, originalSdk, registrations }) => {
        return (
            window.fetch === originalFetch &&
            registrations.every(([tag, constructor]) => customElements.get(tag) === constructor) &&
            Reflect.get(window, 'AdyenPlatformExperienceWeb') === originalSdk &&
            !Object.getOwnPropertyNames(window).some(key => /^(Adyen.*Demo|DemoTransaction|updateDemo)/i.test(key))
        );
    });
    expect(unchanged).toBe(true);
    const verified = page.locator('link[rel="modulepreload"][integrity^="sha256-"][href*="/demo/chunks/"]');
    expect(await verified.count()).toBeGreaterThan(0);
    expect(errors).toEqual([]);
}

const browser = await chromium.launch();
try {
    const server = await preview({ configFile: false, build: { outDir: process.argv[2] ?? 'dist-cdn' }, preview: { host: '127.0.0.1', port: 0 } });
    try {
        for (const withProduction of [false, true]) {
            const page = await browser.newPage();
            page.setDefaultTimeout(10000);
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
