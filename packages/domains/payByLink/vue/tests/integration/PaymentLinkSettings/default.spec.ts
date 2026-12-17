import { test, expect } from '@integration-components/testing/fixtures/eventDispatcher/events';
import { SESSION_ACCOUNT_HOLDER } from '@integration-components/testing/fixtures';
import { expectAnalyticsEvents, goToStory } from '@integration-components/testing/playwright/utils';
import { paymentLinkSettingsAnalyticsEventProperties } from '../../../../fixtures/constants/analytics';
import { fileURLToPath } from 'url';
import path from 'path';

const STORY_ID = 'mocked-pay-by-link-payment-link-settings--default';

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);
const fullSizeIcon = path.resolve(dirname, '../../../../fixtures/files/theme-logo.jpg');
const fullWidthIcon = path.resolve(dirname, '../../../../fixtures/files/theme-logo-full-width.jpg');
const invalidDimensionsMessage = 'File dimensions not met with the requirements';

test.describe('Default', () => {
    let requestPaths: string[];
    test.beforeEach(async ({ page, analyticsEvents }) => {
        requestPaths = [];
        page.on('request', request => requestPaths.push(new URL(request.url()).pathname));
        await goToStory(page, { id: STORY_ID });
        await expectAnalyticsEvents(analyticsEvents, [['Landed on page', paymentLinkSettingsAnalyticsEventProperties]]);
    });

    test('should fetch stores and the selected store theme for the session account', async () => {
        await Promise.all(
            ['stores', 'themes/STORE_NY_001'].map(endpoint =>
                expect
                    .poll(() => requestPaths.some(path => path.endsWith(`/v1/${SESSION_ACCOUNT_HOLDER.accountKey}/paybylink/${endpoint}`)))
                    .toBe(true)
            )
        );
    });

    test('should keep the title in the standalone settings content', async ({ page }) => {
        await Promise.all([
            expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible(),
            expect(page.getByRole('dialog')).toHaveCount(0),
        ]);
    });

    test('should render the settings sections as accessible navigation items', async ({ page }) => {
        const navigation = page.getByRole('navigation', { name: 'Settings' });

        await expect(navigation).toBeVisible();
        await expect(navigation.locator('button[aria-current="true"]')).toContainText('Theme');

        await navigation.getByRole('button', { name: 'Terms and conditions' }).click();
        await expect(navigation.locator('button[aria-current="true"]')).toContainText('Terms and conditions');
    });

    test('should only show navigation chevrons on mobile', async ({ page }) => {
        const navigation = page.getByRole('navigation', { name: 'Settings' });
        const chevrons = navigation.getByTestId('secondary-nav-chevron');

        await expect(chevrons).toHaveCount(0);

        await page.setViewportSize({ width: 375, height: 800 });
        await expect(chevrons).toHaveCount(2);
        await expect(chevrons.first()).toBeVisible();
    });

    test('should successfully save theme changes', async ({ page }) => {
        const saveButton = page.getByRole('button', { name: 'Save' });
        await saveButton.click();

        // Upload documents
        const fullSizeUpload = page.locator('input[type="file"]').first();
        await fullSizeUpload.setInputFiles(fullSizeIcon);

        const fullWidthUpload = page.locator('input[type="file"]').nth(1);
        await fullWidthUpload.setInputFiles(fullWidthIcon);

        const brandInput = page.getByRole('textbox', { name: 'Brand name' });
        await brandInput.fill('Test brand name');

        const saveRequest = page.waitForRequest(request => request.method() === 'POST' && request.url().includes('/paybylink/themes/'));
        await saveButton.click();
        expect(new URL((await saveRequest).url()).pathname.endsWith(`/v1/${SESSION_ACCOUNT_HOLDER.accountKey}/paybylink/themes/STORE_NY_001`)).toBe(
            true
        );

        await expect(page.getByText('The changes have been saved successfully.')).toBeVisible();
    });

    test('should successfully save terms and conditions changes', async ({ page }) => {
        const navButton = page.getByRole('button', { name: 'Terms and conditions' });
        await navButton.click();

        const termsAndConditionsInput = page.getByRole('textbox', { name: 'Your terms and conditions URL' });
        await termsAndConditionsInput.fill('https://example.com/terms');
        await expect(page.getByText('Your terms and conditions URL has changed, you need to confirm this again')).toBeVisible();

        await page.getByRole('button', { name: 'all requirements.' }).click();
        await expect(page.getByText('Terms and conditions requirements for Pay by Link')).toBeVisible();
        await page.getByRole('button', { name: 'Dismiss' }).click();

        await page.getByText('I confirm that these Terms').click();

        const saveButton = page.getByRole('button', { name: 'Save' });
        await saveButton.click();

        await expect(page.getByText('The changes have been saved successfully.')).toBeVisible();
    });

    test('should save the existing terms and conditions URL without changes', async ({ page }) => {
        const settingsRequest = page.waitForRequest(request => request.method() === 'GET' && request.url().includes('/paybylink/settings/'));
        await page.getByRole('button', { name: 'Terms and conditions' }).click();
        expect(
            new URL((await settingsRequest).url()).pathname.endsWith(`/v1/${SESSION_ACCOUNT_HOLDER.accountKey}/paybylink/settings/STORE_NY_001`)
        ).toBe(true);
        await expect(page.getByRole('textbox', { name: 'Your terms and conditions URL' })).toHaveValue('https://example.com/terms-and-conditions');

        const saveRequest = page.waitForRequest(request => request.method() === 'POST' && request.url().includes('/paybylink/settings/'));
        await page.getByRole('button', { name: 'Save' }).click();

        const request = await saveRequest;
        expect(new URL(request.url()).pathname.endsWith(`/v1/${SESSION_ACCOUNT_HOLDER.accountKey}/paybylink/settings/STORE_NY_001`)).toBe(true);
        expect(request.postDataJSON()).toEqual({ termsOfServiceUrl: 'https://example.com/terms-and-conditions' });
        await expect(page.getByText('The changes have been saved successfully.')).toBeVisible();
    });

    test('should validate fields for theme changes', async ({ page }) => {
        const saveButton = page.getByRole('button', { name: 'Save' });
        await saveButton.click();
        // Check the required field error
        await expect(page.getByText('You need to provide a brand')).toBeVisible();

        // Check the correct files specifications for uploads
        const fullSizeUpload = page.locator('input[type="file"]').first();
        await fullSizeUpload.setInputFiles(fullWidthIcon);

        const fullSizeValidationDimensionError = page.getByText(invalidDimensionsMessage);
        await expect(fullSizeValidationDimensionError).toBeVisible();
        const fullSizeValidationMaxImageError = page.getByText('Max image dimensions: 200 × 200px');
        await expect(fullSizeValidationMaxImageError).toBeVisible();
        await expect(fullSizeValidationMaxImageError).toHaveClass(/b-file-uploader-restrictions--error/);
        await page.getByRole('button', { name: /Cancel - theme-logo-full-width\.jpg/ }).click();

        const fullWidthUpload = page.locator('input[type="file"]').nth(1);
        await fullWidthUpload.setInputFiles(fullSizeIcon);
        const fullWidthValidationError = page.getByText(invalidDimensionsMessage);
        await expect(fullWidthValidationError).toBeVisible();
        const fullWidthMaxImageError = page.getByText('Max image dimensions: 300 × 30px');
        await expect(fullWidthMaxImageError).toBeVisible();
        await expect(fullWidthMaxImageError).toHaveClass(/b-file-uploader-restrictions--error/);

        // Check that the messages disappear when submitting right files
        await fullSizeUpload.setInputFiles(fullSizeIcon);
        await fullWidthUpload.setInputFiles(fullWidthIcon);

        await expect(fullSizeValidationDimensionError).not.toBeVisible();
        await expect(fullWidthValidationError).not.toBeVisible();
    });

    test('should validate fields for terms and conditions changes', async ({ page }) => {
        const navButton = page.getByRole('button', { name: 'Terms and conditions' });
        await navButton.click();

        const termsAndConditionsInput = page.getByRole('textbox', { name: 'Your terms and conditions URL' });
        await termsAndConditionsInput.fill('example.com/terms');

        const saveButton = page.getByRole('button', { name: 'Save' });
        await saveButton.click();

        const confirmErrorMessage = page.getByText('You must confirm acceptance of the terms to continue');
        const validUrlErrorMessage = page.getByText('Please enter a valid URL.');
        await expect(confirmErrorMessage).toBeVisible();
        await expect(validUrlErrorMessage).toBeVisible();

        // Check that the messages disappear when submitting right information
        await termsAndConditionsInput.fill('https://example.com/term');
        await page.getByRole('button', { name: 'all requirements.' }).click();
        await expect(page.getByText('Terms and conditions requirements for Pay by Link')).toBeVisible();
        await page.getByRole('button', { name: 'Confirm requirements' }).click();

        await saveButton.click();

        await expect(confirmErrorMessage).not.toBeVisible();
        await expect(validUrlErrorMessage).not.toBeVisible();
    });

    test('should show store description as selected value in the store selector', async ({ page }) => {
        const storeSelector = page.getByRole('combobox').first();
        await expect(storeSelector).toHaveText('Main Store - New York');
    });
});
