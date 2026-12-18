import { readFile } from 'node:fs/promises';
import { expect, type Page } from '@playwright/test';
import { mountPreview } from './preview';

export async function checkReports(page: Page) {
    const close = await mountPreview(page, 'ReportsOverview');
    const download = page.getByRole('button', { name: 'Download report' });
    await expect(download).toHaveCount(10);
    await page.getByRole('button', { name: /Next page/i }).click();
    await expect(page.getByRole('button', { name: /Previous page/i })).toBeEnabled();
    const file = page.waitForEvent('download');
    await download.first().click();
    const report = await file;
    expect(report.suggestedFilename()).toMatch(/payout_report_\d{4}_\d{2}_\d{2}\.csv$/);
    expect(await readFile(await report.path(), 'utf8')).toContain(',payout,EUR,900.00');
    await close();
}
