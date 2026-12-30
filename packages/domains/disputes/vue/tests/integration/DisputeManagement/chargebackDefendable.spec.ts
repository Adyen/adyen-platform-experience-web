import { test, expect } from '@integration-components/testing/fixtures/eventDispatcher/events';
import { expectAnalyticsEvents, goToStory } from '@integration-components/testing/playwright/utils';
import { disputeDetailsAnalyticsEventProperties } from '../../../../fixtures/constants/analytics';
import { fileURLToPath } from 'url';
import path from 'path';
import { SESSION_ACCOUNT_HOLDER } from '@integration-components/testing/fixtures';

const STORY_ID = 'mocked-disputes-dispute-management--chargeback-defendable';

test.describe('Chargeback - Defendable', () => {
    test('should track landing on the dispute details page', async ({ page, analyticsEvents }) => {
        await goToStory(page, { id: STORY_ID });

        await expectAnalyticsEvents(analyticsEvents, [['Landed on page', disputeDetailsAnalyticsEventProperties]]);
    });

    test('should render in the compact component container', async ({ page }) => {
        await goToStory(page, { id: STORY_ID });

        await expect(page.locator('.compact-component-wrapper')).toBeVisible();
    });

    test('should render button to accept and alert for defending the chargeback', async ({ page }) => {
        await goToStory(page, { id: STORY_ID });
        await expect(page.getByText('Chargeback', { exact: true })).toBeVisible();
        await expect(page.getByText('Undefended', { exact: true })).toBeVisible();

        await expect(page.getByRole('button', { name: 'Accept' })).toBeVisible();

        await page.getByRole('button', { name: 'Defend chargeback' }).click();

        await expect(
            page.getByText(
                'A fee is charged for every defended chargeback. We recommend responding only when you have clear and convincing evidence.'
            )
        ).toBeVisible();

        const submitButton = page.getByRole('button', { name: 'Submit' });

        const documentsRequest = page.waitForRequest(request => new URL(request.url()).pathname.endsWith('/documents/required'));
        await page.getByRole('button', { name: 'Continue' }).click();
        const documentsUrl = new URL((await documentsRequest).url());
        expect(documentsUrl.pathname).toContain(`/${SESSION_ACCOUNT_HOLDER.accountKey}/disputes/`);
        expect(documentsUrl.searchParams.get('defenseReason')).toBe('AirlineFlightProvided');
        await expect(submitButton).toBeDisabled();

        await page.getByRole('combobox', { name: 'Select document type' }).click();
        await page.getByRole('option', { name: 'Paper airline ticket' }).click();
        await expect(page.getByText('Documentation establishing that the cardholder was issued paper airline tickets.')).toBeVisible();

        // Upload document
        const filename = fileURLToPath(import.meta.url);
        const dirname = path.dirname(filename);
        const fixture = path.resolve(dirname, '../../../../fixtures/files/test-file.pdf');
        const fileInput = page.locator('input[type="file"]');
        await fileInput.setInputFiles(fixture);

        const defendRequest = page.waitForRequest(request => request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/defend'));
        await submitButton.click();
        expect(new URL((await defendRequest).url()).pathname).toContain(`/${SESSION_ACCOUNT_HOLDER.accountKey}/disputes/`);

        await expect(page.getByText('Evidence has been submitted')).toBeVisible();
        await expect(page.getByText('The chargeback details will be reviewed by the scheme, which can take up to 60 days.')).toBeVisible();
        await page.getByRole('button', { name: 'Show details' }).click();
        await expect(page.getByText('Chargeback', { exact: true })).toBeVisible();
    });
});
