import { expect, type Page } from '@playwright/test';

export async function mountPreview(page: Page, component: string, target = '#overview', scenario?: string) {
    const instance = await page.evaluateHandle(
        async ({ component, target, scenario }) => {
            const url = '/demo/adyen-platform-experience-web-demo.js';
            const Component = (await import(url))[`Demo${component}`];
            if (!Component.scenarios.some(({ id }: { id: string }) => id === (scenario ?? 'default')))
                throw new Error(`Missing scenario: ${component}`);
            return (scenario ? new Component({ scenario }) : new Component()).mount(target);
        },
        { component, target, scenario }
    );
    return async () => {
        await instance.evaluate(preview => {
            preview.unmount();
        });
        await instance.dispose();
        await expect(page.locator(target)).toBeEmpty();
    };
}
