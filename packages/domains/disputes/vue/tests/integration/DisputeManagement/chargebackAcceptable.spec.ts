import { test, expect } from '@playwright/test';
import { goToStory } from '@integration-components/testing/playwright/utils';
import { SESSION_ACCOUNT_HOLDER } from '@integration-components/testing/fixtures';

const STORY_ID = 'mocked-disputes-dispute-management--chargeback-acceptable';

test.describe('Chargeback - Acceptable', () => {
    test('should render button to accept and alert for defending the chargeback', async ({ page }) => {
        await goToStory(page, { id: STORY_ID });
        await Promise.all([
            expect(page.getByText('Chargeback', { exact: true })).toBeVisible(),
            expect(page.getByText('Undefended', { exact: true })).toBeVisible(),
            expect(page.getByRole('alert')).toBeVisible(),
            expect(page.getByText('Contact support to defend this dispute.')).toBeVisible(),
            expect(page.getByRole('button', { name: 'Accept' })).toBeVisible(),
            expect(page.getByRole('button', { name: 'Defend chargeback' })).not.toBeVisible(),
        ]);
    });

    test('should render contact support button', async ({ page }) => {
        await goToStory(page, { id: STORY_ID, args: { onContactSupport: 'Enabled' } });

        await expect(page.getByRole('button', { name: 'Accept' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Reach out to support' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Defend chargeback' })).not.toBeVisible();
    });

    test('should complete accept flow', async ({ page }) => {
        await goToStory(page, { id: STORY_ID, args: { onContactSupport: 'Enabled' } });

        await page.getByRole('button', { name: 'Accept' }).click();
        await expect(page.getByText('By accepting, you agree that the disputed amount will not be returned to your account.')).toBeVisible();
        await page.getByText('I agree').click();
        const acceptRequest = page.waitForRequest(request => request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/accept'));
        await page.getByRole('button', { name: 'Accept chargeback' }).click();
        expect(new URL((await acceptRequest).url()).pathname).toContain(`/${SESSION_ACCOUNT_HOLDER.accountKey}/disputes/`);

        const successMessage = page.getByText('Chargeback has been accepted');
        const successIcon = page.getByTestId('accept-dispute-success-icon');

        await expect(successMessage).toBeVisible();
        await expect(successIcon).toHaveAttribute('width', '40');
        await expect(successIcon).toHaveAttribute('height', '40');
        await expect(page.getByRole('button', { name: 'Show details' })).toBeVisible();
    });
});
