import { fileURLToPath } from 'node:url';
import { expect, type Page } from '@playwright/test';
import { mountPreview } from './preview';

export async function checkDisputes(page: Page) {
    const closeList = await mountPreview(page, 'DisputesOverview');
    const closeManagement = await mountPreview(page, 'DisputeManagement', '#details');
    const grid = page.getByRole('grid');
    const details = page.locator('#details');
    await expect(grid).toContainText('2,111.00');
    await expect(details).toContainText('2,111.00');
    await details.getByRole('button', { name: 'Defend chargeback' }).click();
    await details.getByRole('button', { name: 'Continue' }).click();
    await details.getByRole('combobox', { name: 'Select document type' }).click();
    await page.getByRole('option', { name: 'Paper airline ticket' }).click();
    const file = fileURLToPath(new URL('../../packages/domains/disputes/fixtures/files/test-file.pdf', import.meta.url));
    await details.locator('input[type="file"]').setInputFiles(file);
    await details.getByRole('button', { name: 'Submit' }).click();
    await expect(details).toContainText('Evidence has been submitted');
    await closeManagement();

    await grid.getByRole('row').filter({ hasText: '2,333.00' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('2,333.00');
    await dialog.getByRole('button', { name: 'Accept', exact: true }).click();
    await dialog.getByText('I agree').click();
    await dialog.getByRole('button', { name: 'Accept chargeback' }).click();
    await expect(dialog).toContainText('Chargeback has been accepted');
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(grid).toContainText('2,444.00');
    await page.getByRole('tab', { name: 'Ongoing & closed' }).click();
    await expect(grid.getByRole('row').filter({ hasText: '2,333.00' })).toContainText('Accepted');
    await expect(grid.getByRole('row').filter({ hasText: '2,111.00' })).toContainText('Pending');
    await closeList();
    const reset = await mountPreview(page, 'DisputeManagement');
    await expect(page.getByRole('button', { name: 'Defend chargeback' })).toBeVisible();
    await reset();
}
