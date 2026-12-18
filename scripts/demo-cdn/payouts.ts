import { expect, type Page } from '@playwright/test';
import { mountPreview } from './preview';

export async function checkPayouts(page: Page) {
    const closeList = await mountPreview(page, 'PayoutsOverview');
    const closeDetails = await mountPreview(page, 'PayoutDetails', '#details');
    const details = page.locator('#details');
    await expect(details).toContainText('900.00 EUR');
    await expect(details).toContainText('Funds captured');
    const row = page
        .getByRole('grid')
        .getByRole('row')
        .filter({ hasText: /900\.00$/ })
        .first();
    await row.click();
    const dialog = page.getByRole('dialog', { name: 'Payout details' });
    await expect(dialog).toContainText('900.00 EUR');
    await expect(dialog).toContainText('S. Hopper - Main Account');
    await dialog.getByRole('button', { name: 'Close' }).click();
    await closeDetails();
    await page.getByRole('button', { name: /^Balance account/ }).click();
    await page.getByText('S. Hopper - Secondary Account', { exact: true }).click();
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    await expect(page.getByRole('grid').getByRole('gridcell').first()).toBeVisible();
    await page.getByRole('grid').getByRole('gridcell').first().click();
    await expect(dialog).toContainText('S. Hopper - Secondary Account');
    await dialog.getByRole('button', { name: 'Close' }).click();
    await closeList();
}
