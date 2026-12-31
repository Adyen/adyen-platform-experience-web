import { test, expect } from '@playwright/test';
import { getComponentRoot, goToStory } from '@integration-components/testing/playwright/utils';

const STORY_ID = 'mocked-pay-by-link-payment-link-settings--settings-error';

test.describe('Error - Terms and Conditions Error', () => {
    test('Should display error when fetching terms and conditions fails', async ({ page }) => {
        await goToStory(page, { id: STORY_ID });

        const component = getComponentRoot(page);

        await expect(component.getByText('Settings', { exact: true })).toBeVisible();

        const navButton = page.getByRole('button', { name: 'Terms and conditions' });

        await navButton.click();

        const saveButton = page.getByRole('button', { name: 'Save' });
        await expect(saveButton).not.toBeVisible();

        await expect(page.getByText('Something went wrong.')).toBeVisible();
        await expect(page.getByText('We couldn’t load your payment links terms and conditions URL.')).toBeVisible();
        await expect(page.getByText('Contact support for help and share error code')).toBeVisible();

        const refreshButton = page.getByRole('button', { name: 'Refresh' });
        await expect(refreshButton).toBeVisible();
    });

    test('Should display the save button when opening the theme after terms and conditions fail', async ({ page }) => {
        await goToStory(page, { id: STORY_ID });

        const termsNavButton = page.getByRole('button', { name: 'Terms and conditions' });
        await termsNavButton.click();

        await expect(page.getByText('We couldn’t load your payment links terms and conditions URL.')).toBeVisible();

        const saveButton = page.getByRole('button', { name: 'Save' });
        await expect(saveButton).not.toBeVisible();

        const themeNavButton = page.getByRole('button', { name: 'Theme' });
        await themeNavButton.click();

        await expect(page.getByRole('textbox', { name: 'Brand name' })).toBeVisible();
        await expect(saveButton).toBeVisible();
    });
});
