import { expect, type Page } from '@playwright/test';
import { finishAnaCreditInformation, signTos } from '../../packages/domains/capital/fixtures/CapitalOverview/helpers/testActions';
import { mountPreview } from './preview';

async function applyForLoan(page: Page) {
    const close = await mountPreview(page, 'CapitalOverview');
    await page.getByRole('button', { name: 'Request a loan' }).click();
    await page.getByRole('button', { name: 'Review request' }).click();
    await page.getByRole('button', { name: /^Submit .* request/ }).click();
    await expect(page.locator('#overview')).toContainText('Action needed');
    return close;
}

export async function checkCapital(page: Page) {
    const closeOffer = await mountPreview(page, 'CapitalOffer', '#details');
    const offer = page.locator('#details');
    await expect(offer).toContainText('Select a repayment plan');
    await offer.getByRole('button', { name: 'Review request' }).click();
    await expect(offer.getByRole('button', { name: /^Submit .* request/ })).toBeEnabled();
    await closeOffer();

    const overview = page.locator('#overview');
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const sign = button('Sign terms of service');
    const submit = button('Submit information');
    const dialog = page.getByRole('dialog');
    const closeFinancing = await applyForLoan(page);
    await submit.click();
    await expect(dialog.getByText('Additional information for business financing')).toBeVisible();
    await button('Cancel').click();
    await button('Leave').click();
    await expect(dialog).toBeHidden();
    await expect(submit).toBeVisible();
    await closeFinancing();

    const closeOverview = await applyForLoan(page);
    await signTos(page);
    await page.getByRole('alert', { name: 'Service agreement signed successfully' }).getByRole('button', { name: 'Close' }).click();
    await button('Continue').click();
    await button('Finish').click();
    await expect(button('Terms signed')).toBeVisible();
    await finishAnaCreditInformation(page);
    await expect(overview).toContainText('of \u20ac28,305.00 repaid');
    await page.getByRole('button', { name: 'Send repayment' }).click();
    await expect(page.getByRole('dialog')).toContainText('Adyen N.V.');
    await page.keyboard.press('Escape');
    await closeOverview();

    // A fresh application must not inherit the previous signature from KYC's query cache.
    const closeTerms = await applyForLoan(page);
    await sign.click();
    await expect(dialog.getByRole('heading').getByText('Capital User Terms')).toBeVisible();
    await expect(dialog.getByRole('combobox', { name: 'signer' })).toBeVisible();
    await button('Cancel').click();
    await expect(dialog).toBeHidden();
    await expect(sign).toBeVisible();
    await closeTerms();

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
