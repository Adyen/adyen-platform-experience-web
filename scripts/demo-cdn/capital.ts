import { expect, type Page } from '@playwright/test';
import { mountPreview } from './preview';

export async function checkCapital(page: Page) {
    const closeOverview = await mountPreview(page, 'CapitalOverview');
    const closeOffer = await mountPreview(page, 'CapitalOffer', '#details');
    const offer = page.locator('#details');
    await expect(offer).toContainText('Select a repayment plan');
    await offer.getByRole('button', { name: 'Review request' }).click();
    await expect(offer.getByRole('button', { name: /^Submit .* request/ })).toBeEnabled();
    await closeOffer();

    const overview = page.locator('#overview');
    await page.getByRole('button', { name: 'Request a loan' }).click();
    await page.getByRole('button', { name: 'Review request' }).click();
    await page.getByRole('button', { name: /^Submit .* request/ }).click();
    await expect(overview).toContainText('Action needed');
    await page.getByRole('button', { name: 'Sign terms of service' }).click();
    await page.getByRole('button', { name: 'Submit information' }).click();
    await expect(overview).toContainText('of \u20ac28,305.00 repaid');
    await page.getByRole('button', { name: 'Send repayment' }).click();
    await expect(page.getByRole('dialog')).toContainText('Adyen N.V.');
    await page.keyboard.press('Escape');
    await closeOverview();

    for (const [scenario, outcome] of [
        ['halfRepaid', '11,100.00 of \u20ac22,200.00 repaid'],
        ['repaid', 'Fully repaid'],
        ['default', 'pre-qualified'],
    ] as const) {
        const close = await mountPreview(page, 'CapitalOverview', '#overview', scenario);
        await expect(overview).toContainText(outcome);
        await close();
    }
}
