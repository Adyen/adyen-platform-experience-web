import { test, expect } from '@playwright/test';
import { getComponentRoot, goToStory } from '@integration-components/testing/playwright/utils';

const STORY_ID = 'mocked-pay-by-link-payment-link-settings--theme-error';

test.describe('Error - Theme Error', () => {
    test('Should display error when theme endpoint fails', async ({ page }) => {
        await goToStory(page, { id: STORY_ID });

        const component = getComponentRoot(page);

        await expect(component.getByText('Settings', { exact: true })).toBeVisible();

        const saveButton = page.getByRole('button', { name: 'Save' });
        await expect(saveButton).not.toBeVisible();

        await expect(page.getByText('Something went wrong.')).toBeVisible();
        await expect(page.getByText('We couldn’t load your payment links themes.')).toBeVisible();
        await expect(page.getByText('Contact support for help and share error code')).toBeVisible();

        const refreshButton = page.getByRole('button', { name: 'Refresh' });
        await expect(refreshButton).toBeVisible();
    });

    test('Should display the save button when opening terms and conditions after the theme fails', async ({ page }) => {
        await goToStory(page, { id: STORY_ID });

        await expect(page.getByText('We couldn’t load your payment links themes.')).toBeVisible();

        const saveButton = page.getByRole('button', { name: 'Save' });
        await expect(saveButton).not.toBeVisible();

        const navButton = page.getByRole('button', { name: 'Terms and conditions' });
        await navButton.click();

        await expect(page.getByRole('textbox', { name: 'Your terms and conditions URL' })).toBeVisible();
        await expect(saveButton).toBeVisible();
    });
});
