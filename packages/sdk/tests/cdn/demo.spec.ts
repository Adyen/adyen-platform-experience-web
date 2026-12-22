import { expect, test as base } from '@playwright/test';
import { preview, type PreviewServer } from 'vite';

type Demo = typeof import('../../src/demo');
type Component = Exclude<keyof Demo, 'updateDemo'>;

const samples: Record<Component, string> = {
    DemoTransactionsOverview: 'Klarna Pay Later',
    DemoTransactionDetails: '216.50 USD',
    DemoPayoutsOverview: '900.00',
    DemoPayoutDetails: '900.00 EUR',
    DemoReportsOverview: 'Download report',
    DemoDisputesOverview: '2,111.00',
    DemoDisputeManagement: '2,111.00 EUR',
    DemoPaymentLinksOverview: 'REF-001',
    DemoPaymentLinkDetails: 'REF-001',
    DemoPaymentLinkCreation: 'Select option',
    DemoPaymentLinkSettings: 'Main Store - New York',
    DemoCapitalOverview: 'Request a loan',
    DemoCapitalOffer: 'Select a repayment plan',
    DemoCashOutOverview: '$220.00',
    DemoCashOutRequest: '$220.00 available to cash out',
};

type DemoHost = {
    mount: (name: Component, target?: string) => Promise<() => Promise<void>>;
    update: Demo['updateDemo'];
};

let server: PreviewServer;
base.beforeAll(async () => {
    const build = { outDir: process.env.CDN_DEMO_DIR ?? 'dist-cdn' };
    server = await preview({ configFile: false, build, preview: { host: '127.0.0.1', port: 0 } });
});
base.afterAll(async () => server?.close());

const test = base.extend<{ demos: DemoHost }>({
    demos: async ({ page }, use, testInfo) => {
        const withProduction = testInfo.project.name === 'with-production';
        const baseURL = server.resolvedUrls!.local[0]!;
        const errors: string[] = [];
        page.on('pageerror', error => errors.push(error.message));
        page.on('requestfailed', request => {
            if (request.url().startsWith(baseURL)) errors.push(request.url());
        });
        page.on('console', message => {
            if (message.type() === 'error' && !message.text().startsWith('Failed to load resource:')) errors.push(message.text());
        });
        await page.route('**/*', route => {
            const request = route.request();
            if (request.url().startsWith(baseURL) && !['fetch', 'xhr'].includes(request.resourceType())) return route.continue();
            if (request.resourceType() !== 'image') errors.push(request.url());
            return route.abort();
        });
        await page.route(baseURL, route =>
            route.fulfill({
                contentType: 'text/html',
                headers: { 'Content-Security-Policy': "connect-src 'none'; worker-src 'none'" },
                body: '<link rel="stylesheet" href="/adyen-platform-experience-web.css"><main></main><aside></aside>',
            })
        );
        await page.goto(baseURL);
        expect(await page.evaluate(() => document.styleSheets[0]?.cssRules.length)).toBeGreaterThan(0);

        const host = await page.evaluateHandle(async production => {
            const sdk = () => Reflect.get(window, 'AdyenPlatformExperienceWeb');
            const fetch = window.fetch;
            const tags = ['adyen-business-financing', 'adyen-terms-of-service-management'];
            if (production) {
                const entry = '/adyen-platform-experience-web.js';
                await import(entry);
                for (const tag of tags) customElements.define(tag, class extends HTMLElement {});
            } else {
                // Like an HTTP preview outside localhost.
                Object.defineProperty(crypto, 'randomUUID', { value: undefined });
            }
            const original = sdk();
            if (Boolean(original) !== production) throw new Error('Unexpected production SDK global');
            const registrations = tags.map(tag => customElements.get(tag));
            const entry = '/demo/adyen-platform-experience-web-demo.js';
            const demo: Demo = await import(entry);
            return {
                demo,
                components: Object.keys(original ?? {}).filter(key => !key.startsWith('AdyenPlatformExperience')),
                unchanged: () =>
                    window.fetch === fetch &&
                    sdk() === original &&
                    tags.every((tag, i) => customElements.get(tag) === registrations[i]) &&
                    !Object.keys(demo).some(key => key in window),
            };
        }, withProduction);

        const names = Object.keys(samples).sort() as Component[];
        expect(
            await host.evaluate(({ demo }) =>
                Object.keys(demo)
                    .filter(key => key.startsWith('Demo'))
                    .sort()
            )
        ).toEqual(names);
        if (withProduction) expect(await host.evaluate(({ components }) => components.map(name => `Demo${name}`).sort())).toEqual(names);

        const mount = async (name: Component, target = 'main') => {
            const instance = await host.evaluateHandle(({ demo }, { key, selector }) => new demo[key]().mount(selector), {
                key: name,
                selector: target,
            });
            const root = page.locator(target);
            await expect(root).toContainText(samples[name]);
            return async () => {
                await instance.evaluate(view => {
                    view.unmount();
                });
                await instance.dispose();
                await expect(root).toBeEmpty();
            };
        };

        await use({ mount, update: options => host.evaluate(({ demo }, changes) => demo.updateDemo(changes), options) });
        expect(await host.evaluate(state => state.unchanged())).toBe(true);
        expect(errors).toEqual([]);
    },
});

test('every public component loads its sample and unmounts', async ({ page, demos }) => {
    for (const name of Object.keys(samples) as Component[]) {
        await test.step(name, async () => {
            const unmount = await demos.mount(name);
            if (name === 'DemoPaymentLinkCreation') {
                await page.getByRole('combobox').click();
                await expect(page.getByRole('option', { name: /NY001/ })).toBeVisible();
                await page.keyboard.press('Escape');
            }
            await unmount();
        });
    }
    expect(await page.locator('link[rel="modulepreload"][integrity^="sha256-"][href*="/demo/chunks/"]').count()).toBeGreaterThan(0);
});

test('theme and locale changes reach mounted demos', async ({ page, demos }) => {
    await demos.mount('DemoTransactionDetails');
    const main = page.getByRole('main');
    await demos.update({ themeMode: 'dark', locale: 'de-DE' });
    await expect(main).toHaveAttribute('data-adyen-pe-theme', 'dark');
    await expect(main).toContainText('Bruttobetrag');
    await demos.update({ themeMode: 'light', locale: 'en-US' });
    await expect(main).not.toHaveAttribute('data-adyen-pe-theme', 'dark');
    await expect(main).toContainText('Gross amount');
});

test('related demos share changes until the last unmount', async ({ page, demos }) => {
    const closeList = await demos.mount('DemoPaymentLinksOverview');
    const closeDetails = await demos.mount('DemoPaymentLinkDetails', 'aside');
    await page.getByRole('button', { name: 'Expire now' }).click();
    await page.getByRole('button', { name: 'Expire link' }).click();
    await expect(page.getByText('Link has been deactivated')).toBeVisible();
    await closeDetails();
    await page.getByRole('tab', { name: 'Inactive', exact: true }).click();
    const row = page.getByRole('row').filter({ hasText: 'REF-001' });
    await expect(row).toContainText('Expired');
    await closeList();
    await demos.mount('DemoPaymentLinksOverview');
    await expect(row).toContainText('Active');
});

// Only the built demo rewrites the embedded KYC elements and their HTTP transport.
for (const [action, content] of [
    ['Sign terms of service', 'Capital User Terms'],
    ['Submit information', 'Additional information for business financing'],
] as const) {
    test(`Capital loads the embedded form for "${action}"`, async ({ page, demos }) => {
        await demos.mount('DemoCapitalOverview');
        await page.getByRole('button', { name: 'Request a loan' }).click();
        await page.getByRole('button', { name: 'Review request' }).click();
        await page.getByRole('button', { name: /^Submit .* request/ }).click();
        await page.getByRole('button', { name: action, exact: true }).click();
        await expect(page.getByRole('dialog')).toContainText(content);
    });
}
