import { expect, type Page } from '@playwright/test';
import { finishAnaCreditInformation } from '../../packages/domains/capital/fixtures/CapitalOverview/helpers/testActions';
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
    const progress = await overview.evaluateHandle(target => {
        const state: { events: unknown[]; repay?: (part: 'half' | 'remaining') => boolean } = { events: [] };
        target.addEventListener('adyen-demo-capital-progress', event => {
            if (!(event instanceof CustomEvent) || event.target !== target || event.bubbles) return;
            const { repay: action, ...notice } = event.detail;
            state.events.push({ ...notice, repay: typeof action });
            if (action) state.repay = action;
        });
        return state;
    });
    const notices = () => progress.evaluate(state => state.events);
    const terms = { step: 'terms', active: false, repay: 'undefined' };
    const finished = [terms, { step: 'financing', active: true, repay: 'function' }];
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
    await sign.click();
    // The signer is interactive before the document needed by Sign has loaded.
    await expect(dialog.getByRole('heading').getByText('Capital User Terms')).toBeVisible();
    await dialog.getByRole('combobox', { name: 'Signer' }).click();
    await page.getByRole('option', { name: /John Dough/ }).click();
    const consent = dialog.getByRole('checkbox', { name: /I have read and I accept/ });
    await consent.press('Space');
    await expect(consent).toBeChecked();
    await button('Sign').press('Enter');
    // The success toast can overlap Finish until it disappears.
    await button('Continue').click();
    expect(await notices()).toEqual([]);
    await button('Finish').press('Enter');
    await expect(button('Terms signed')).toBeVisible();
    await expect.poll(notices).toEqual([terms]);
    await finishAnaCreditInformation(page);
    await expect(overview).toContainText('of \u20ac28,305.00 repaid');
    expect(await notices()).toEqual(finished);
    await page.getByRole('button', { name: 'Send repayment' }).click();
    await expect(page.getByRole('dialog')).toContainText('Adyen N.V.');
    await page.keyboard.press('Escape');
    expect(await progress.evaluate(state => state.repay?.('remaining'))).toBe(false);
    expect(await progress.evaluate(state => state.repay?.('half'))).toBe(true);
    await expect(overview).toContainText('14,152.50 of \u20ac28,305.00 repaid');
    expect(await progress.evaluate(state => state.repay?.('half'))).toBe(false);
    expect(await progress.evaluate(state => state.repay?.('remaining'))).toBe(true);
    await expect(overview).toContainText('Fully repaid');
    expect(await progress.evaluate(state => state.repay?.('remaining'))).toBe(false);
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
        ['active', '0.00 of \u20ac22,200.00 repaid'],
        ['halfRepaid', '11,100.00 of \u20ac22,200.00 repaid'],
        ['repaid', 'Fully repaid'],
        ['default', 'pre-qualified'],
    ] as const) {
        const close = await mountPreview(page, 'CapitalOverview', '#overview', scenario);
        await expect(overview).toContainText(outcome);
        await close();
    }
    expect(await notices()).toEqual(finished);
    await progress.dispose();
}
