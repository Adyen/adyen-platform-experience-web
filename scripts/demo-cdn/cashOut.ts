import { expect, type Page } from '@playwright/test';
import { mountPreview } from './preview';

export async function checkCashOut(page: Page) {
    const closeOverview = await mountPreview(page, 'CashOutOverview');
    const closeRequest = await mountPreview(page, 'CashOutRequest', '#details');
    const overview = page.locator('#overview');
    const request = page.locator('#details');
    await expect(overview).toContainText('$220.00');
    await expect(request).toContainText('$220.00 available to cash out');
    await request.getByRole('spinbutton', { name: 'Amount to cash out' }).fill('100');
    await expect(request).toContainText('You will receive $98.00');
    await request.getByRole('combobox', { name: 'Account to deposit into' }).click();
    await page.getByRole('option', { name: 'NL**ABNA******4300' }).click();
    await request.getByRole('button', { name: 'Cash out now' }).click();
    await expect(request).toContainText('CashOut successful');
    await closeRequest();
    await overview.getByRole('button', { name: 'Refresh' }).click();
    await expect(overview).toContainText('$120.00');
    await overview.getByRole('button', { name: 'Start instant CashOut' }).click();
    const dialog = page.getByRole('dialog', { name: 'Instant CashOut request' });
    await expect(dialog).toContainText('$120.00 available to cash out');
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await closeOverview();
    const closeReset = await mountPreview(page, 'CashOutOverview');
    await expect(overview).toContainText('$220.00');
    await closeReset();
}
