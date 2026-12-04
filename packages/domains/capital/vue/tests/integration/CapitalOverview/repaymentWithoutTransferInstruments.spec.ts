import { test, expect } from '@playwright/test';
import { goToStory } from '@integration-components/testing/playwright/utils';

const STORY_ID = 'mocked-capital-capital-overview--repayment-without-transfer-instruments';

test.describe('Repayment without transfer instruments', () => {
    test('should render repayment details without verified bank accounts', async ({ page }) => {
        await goToStory(page, { id: STORY_ID });
        await page.getByRole('button', { name: 'Send repayment', exact: true }).click();
        await expect(page.getByRole('dialog').getByText('Your verified bank accounts', { exact: true })).toHaveCount(0);
    });
});
