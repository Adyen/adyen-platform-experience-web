import { test, expect } from '@playwright/test';
import { goToStory } from '@integration-components/testing/playwright/utils';

test.describe('Restricted downloads', () => {
    test('hides the download action for a user without download permission', async ({ page }) => {
        await goToStory(page, { id: 'mocked-reports-reports-overview--empty-list' });
        await expect(page.getByText('No reports found', { exact: true })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Download report' })).toHaveCount(0);
    });
});
