import { test, expect } from '@integration-components/testing/fixtures/eventDispatcher/events';
import { SESSION_ACCOUNT_HOLDER } from '@integration-components/testing/fixtures';
import type { Page } from '@playwright/test';
import { expectAnalyticsEvents, goToStory } from '@integration-components/testing/playwright/utils';
import { paymentLinkCreationAnalyticsEventProperties } from '../../../../fixtures/constants/analytics';

const STORY_ID = 'mocked-pay-by-link-payment-link-creation--default';
const getFieldError = (page: Page, name: string) =>
    page
        .getByTestId('form-field-' + name)
        .locator('[aria-live="polite"]')
        .filter({ hasText: /.+/ });

test.describe('Payment link creation - Standalone title', () => {
    test.beforeEach(async ({ page }) => {
        await goToStory(page, { id: STORY_ID });
    });

    test('should keep the title in the standalone creation content', async ({ page }) => {
        await expect(page.getByTestId('form-field-store')).toBeVisible();
        await Promise.all([
            expect(page.getByText('New payment link', { exact: true })).toBeVisible(),
            expect(page.getByRole('dialog')).toHaveCount(0),
        ]);
    });
});

test.describe('Payment link creation - Store data in progress', () => {
    test.beforeEach(async ({ page }) => {
        await goToStory(page, { id: STORY_ID, args: { 'delayedEndpoints.configuration': '1000' } });
    });

    test('should show an enabled loading Continue button while store data is fetched', async ({ page }) => {
        await page.getByTestId('form-field-store').getByRole('combobox').click();
        const configurationRequest = page.waitForRequest(request => request.url().includes('/configuration'));
        await page.getByRole('option', { name: 'NY001' }).click();
        await configurationRequest;

        const continueButton = page.getByRole('button', { name: 'Continue', exact: true });
        const loadingIndicator = continueButton.getByTestId('loading-indicator');
        await Promise.all([
            expect(loadingIndicator).toBeVisible(),
            expect(continueButton.filter({ has: page.getByTestId('loading-indicator') })).toBeEnabled(),
        ]);
        await expect(loadingIndicator).toBeHidden();
        await expect(continueButton).toBeEnabled();
    });
});

test('should track landing on the payment link creation page', async ({ page, analyticsEvents }) => {
    await goToStory(page, { id: STORY_ID });

    await expectAnalyticsEvents(analyticsEvents, [['Landed on page', paymentLinkCreationAnalyticsEventProperties]]);
});

test('Shows the selected store description as selected value', async ({ page }) => {
    await goToStory(page, { id: STORY_ID });

    const storeField = page.getByTestId('form-field-store');
    await storeField.getByRole('combobox').click();
    await page.getByRole('option', { name: 'NY001' }).click();

    await expect(storeField.getByRole('combobox')).toHaveText('Main Store - New York');
});

test.describe('Payment link creation - Link creation success', () => {
    let requestPaths: string[];
    test.beforeEach(async ({ page }) => {
        requestPaths = [];
        page.on('request', request => requestPaths.push(new URL(request.url()).pathname));
        await goToStory(page, { id: STORY_ID });
    });

    test('should successfully create a payment link after filling out all form fields', async ({ page }) => {
        await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);

        // Step 1: Store Selection
        await page.getByTestId('form-field-store').getByRole('combobox').click();
        await page.getByRole('option', { name: 'NY001' }).click();
        await expect(page.getByRole('button', { name: 'Continue' }).getByTestId('loading-indicator')).toBeHidden();
        await page.getByRole('button', { name: 'Continue' }).click();

        // Step 2: Payment Details
        // Set validity to Custom 30 hours
        await page.getByRole('combobox', { name: 'Validity' }).click();
        await page.getByRole('option', { name: 'Custom' }).click();
        await page.getByTestId('form-field-linkValidity.quantity').getByRole('spinbutton').fill('30');
        await page.getByTestId('form-field-linkValidity.quantity').getByRole('combobox').click();
        await page.getByRole('option', { name: 'hours' }).click();

        // Set amount to CNY 3000
        await page.getByRole('combobox', { name: 'Amount currency' }).click();
        await page.getByRole('option', { name: 'CNY' }).click();
        await page.getByTestId('form-field-amount.value').getByRole('spinbutton').fill('3000');

        // Fill merchant reference
        await page.getByTestId('form-field-reference').getByRole('textbox').fill('MERCH00001');

        // Select link type Open
        await page.getByRole('combobox', { name: 'Link type' }).click();
        await page.getByRole('option', { name: 'Open' }).click();

        // Fill description
        await page.getByTestId('form-field-description').getByRole('textbox').fill('This is a test description');

        await page.getByRole('button', { name: 'Continue' }).click();

        // Step 3: Customer Details
        // Shopper reference
        await page.getByTestId('form-field-shopperReference').getByRole('textbox').fill('SHP000001');

        // Shopper name
        await page.getByTestId('form-field-shopperName.firstName').getByRole('textbox').fill('John');
        await page.getByTestId('form-field-shopperName.lastName').getByRole('textbox').fill('Doe');

        // Shopper email
        await page.getByTestId('form-field-shopperEmail').getByRole('textbox').fill('john.doe@adyen.com');

        // Phone number with country code
        await page.getByTestId('form-field-telephoneNumber').getByRole('combobox').click();
        await page.getByRole('combobox', { name: 'Country selector dropdown' }).fill('colombia');
        await page.getByRole('option', { name: 'Colombia +57' }).click();
        await page.getByTestId('form-field-telephoneNumber').getByRole('textbox').fill('3002119220');

        // Country/Region
        await page.getByTestId('form-field-countryCode').getByRole('combobox').click();
        await page.getByRole('combobox', { name: 'Country/Region' }).fill('united');
        await page.getByRole('option', { name: 'United States' }).click();

        // Billing address
        await page.getByTestId('form-field-billingAddress.street').getByRole('textbox').fill('Imaginary Street');
        await page.getByTestId('form-field-billingAddress.houseNumberOrName').getByRole('textbox').fill('100');
        await page.getByTestId('form-field-billingAddress.country').getByRole('combobox').click();
        await page.getByRole('option', { name: 'Mexico' }).click();
        await page.getByTestId('form-field-billingAddress.city').getByRole('textbox').fill('Monterrey');
        await page.getByTestId('form-field-billingAddress.postalCode').getByRole('textbox').fill('050010');

        // Enable separate delivery address
        await page.getByText('Shipping and billing addresses are the same').click();

        // Delivery address
        await page.getByTestId('form-field-deliveryAddress.street').getByRole('textbox').fill('Test Street');
        await page.getByTestId('form-field-deliveryAddress.houseNumberOrName').getByRole('textbox').fill('123');
        await page.getByTestId('form-field-deliveryAddress.country').getByRole('combobox').click();
        await page.getByRole('option', { name: 'United States', exact: true }).click();
        await page.getByTestId('form-field-deliveryAddress.city').getByRole('textbox').fill('Gaithersburg');
        await page.getByTestId('form-field-deliveryAddress.postalCode').getByRole('textbox').fill('20878');

        // Language
        await page.getByTestId('form-field-shopperLocale').getByRole('combobox').click();
        await page.getByRole('combobox', { name: 'Language' }).fill('spa');
        await page.getByRole('option', { name: 'Español' }).click();

        await page.getByRole('button', { name: 'Continue' }).click();

        // Step 4: Summary
        await expect(page.getByText('Payment details')).toBeVisible();
        await expect(page.getByRole('alert')).toBeVisible();

        // Submit the form
        const createPaymentLinkRequest = page.waitForRequest(
            request => request.method() === 'POST' && request.url().includes('/paybylink/paymentLinks')
        );
        await page.getByRole('button', { name: 'Create payment link' }).click();
        const request = await createPaymentLinkRequest;
        expect(new URL(request.url()).pathname.endsWith(`/v1/${SESSION_ACCOUNT_HOLDER.accountKey}/paybylink/paymentLinks/STORE_NY_001`)).toBe(true);
        for (const endpoint of ['stores', 'paymentLinks/STORE_NY_001/configuration', 'settings/STORE_NY_001', 'countries']) {
            expect(requestPaths.some(path => path.endsWith(`/v1/${SESSION_ACCOUNT_HOLDER.accountKey}/paybylink/${endpoint}`))).toBe(true);
        }
        expect(request.postDataJSON()).toMatchObject({
            amount: {
                currency: 'CNY',
                value: 300000,
            },
        });

        // Verify success
        await expect(page.getByText('Payment link created')).toBeVisible();
        await expect(page.getByText('Copy the unique link below', { exact: false })).toBeVisible();

        // Test copy button
        await page.getByRole('button', { name: 'Copy payment link' }).click();
        await expect(page.getByRole('button', { name: 'Copied to clipboard' })).toBeVisible();

        const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
        expect(clipboardText).toBe('https://pay.adyen/links/12345');

        // Verify show details button is present
        await expect(page.getByRole('button', { name: 'Show details' })).toBeVisible();
    });
});

test.describe('Payment link creation - Link creation validation', () => {
    test('should retain the amount when currency validation fails', async ({ page }) => {
        await goToStory(page, { id: STORY_ID });

        // Step 1: Store Selection
        await page.getByTestId('form-field-store').getByRole('combobox').click();
        await page.getByRole('option', { name: 'NY001' }).click();
        await expect(page.getByRole('button', { name: 'Continue' }).getByTestId('loading-indicator')).toBeHidden();
        await page.getByRole('button', { name: 'Continue' }).click();

        // Step 2: Payment Details
        const amountField = page.getByTestId('form-field-amount.value').getByRole('spinbutton');
        await amountField.fill('3000');
        await page.getByRole('button', { name: 'Continue' }).click();

        await expect(getFieldError(page, 'amount.value')).toContainText('Please select a currency');
        await expect(amountField).toHaveValue('3000');
    });

    test('should prevent entering more decimals than the selected currency supports', async ({ page }) => {
        await goToStory(page, { id: STORY_ID });

        // Step 1: Store Selection
        await page.getByTestId('form-field-store').getByRole('combobox').click();
        await page.getByRole('option', { name: 'NY001' }).click();
        await expect(page.getByRole('button', { name: 'Continue' }).getByTestId('loading-indicator')).toBeHidden();
        await page.getByRole('button', { name: 'Continue' }).click();

        // Step 2: Payment Details
        await page.getByRole('combobox', { name: 'Amount currency' }).click();
        await page.getByRole('option', { name: 'CNY' }).click();

        const amountField = page.getByTestId('form-field-amount.value').getByRole('spinbutton');
        await amountField.fill('123.456');
        await expect(amountField).toHaveValue('123.45');
        await amountField.press('6');
        await expect(amountField).toHaveValue('123.45');
    });

    test('should show custom validity errors on the field requiring attention', async ({ page }) => {
        await goToStory(page, { id: STORY_ID });

        await page.getByTestId('form-field-store').getByRole('combobox').click();
        await page.getByRole('option', { name: 'NY001' }).click();
        await expect(page.getByRole('button', { name: 'Continue' }).getByTestId('loading-indicator')).toBeHidden();
        await page.getByRole('button', { name: 'Continue' }).click();

        await page.getByRole('combobox', { name: 'Validity' }).click();
        await page.getByRole('option', { name: 'Custom' }).click();
        await page.getByRole('button', { name: 'Continue' }).click();

        const customValidity = page.getByTestId('form-field-linkValidity.quantity');
        const quantity = customValidity.getByRole('spinbutton');
        const unit = customValidity.getByRole('combobox');
        await expect(quantity).toHaveAttribute('aria-invalid', 'true');
        await expect(customValidity).toContainText('Please enter a duration value');

        await quantity.fill('1');
        await page.getByRole('button', { name: 'Continue' }).click();

        await expect(unit).toHaveAttribute('aria-invalid', 'true');
        await expect(customValidity).toContainText('Please select a duration unit');

        await unit.click();
        await page.getByRole('option', { name: 'days', exact: true }).click();

        await Promise.all([
            expect(unit).not.toHaveAttribute('aria-invalid', 'true'),
            expect(customValidity).not.toContainText('Please select a duration unit'),
        ]);
    });

    test.describe('Custom validity unit changes', () => {
        test.beforeEach(async ({ page }) => {
            await goToStory(page, { id: STORY_ID });
            await page.getByTestId('form-field-store').getByRole('combobox').click();
            await page.getByRole('option', { name: 'NY001' }).click();
            await expect(page.getByRole('button', { name: 'Continue' }).getByTestId('loading-indicator')).toBeHidden();
            await page.getByRole('button', { name: 'Continue' }).click();
            await page.getByRole('combobox', { name: 'Validity' }).click();
            await page.getByRole('option', { name: 'Custom' }).click();
        });

        test('should keep a missing duration value error on the quantity when the unit changes', async ({ page }) => {
            const customValidity = page.getByTestId('form-field-linkValidity.quantity');
            const quantity = customValidity.getByRole('spinbutton');
            const unit = customValidity.getByRole('combobox');
            const errorMessage = /Please enter a duration value/;

            await page.getByRole('button', { name: 'Continue' }).click();
            await expect(quantity).toHaveAccessibleDescription(errorMessage);

            await unit.click();
            await page.getByRole('option', { name: 'days', exact: true }).click();

            await Promise.all([
                expect(quantity).toHaveAttribute('aria-invalid', 'true'),
                expect(quantity).toHaveAccessibleDescription(errorMessage),
                expect(unit).not.toHaveAttribute('aria-invalid', 'true'),
            ]);

            await quantity.fill('1');

            await Promise.all([expect(quantity).not.toHaveAttribute('aria-invalid', 'true'), expect(customValidity).not.toContainText(errorMessage)]);
        });

        test('should revalidate an existing duration error when the unit changes', async ({ page }) => {
            const customValidity = page.getByTestId('form-field-linkValidity.quantity');
            const quantity = customValidity.getByRole('spinbutton');
            const unit = customValidity.getByRole('combobox');
            const errorMessage = /Duration cannot exceed 70 days/;

            await quantity.fill('71');
            await unit.click();
            await page.getByRole('option', { name: 'days', exact: true }).click();
            await page.getByRole('button', { name: 'Continue' }).click();

            await Promise.all([expect(quantity).toHaveAttribute('aria-invalid', 'true'), expect(quantity).toHaveAccessibleDescription(errorMessage)]);

            await unit.click();
            await page.getByRole('option', { name: 'weeks', exact: true }).click();

            await Promise.all([expect(quantity).toHaveAttribute('aria-invalid', 'true'), expect(quantity).toHaveAccessibleDescription(errorMessage)]);

            await unit.click();
            await page.getByRole('option', { name: 'hours', exact: true }).click();

            await Promise.all([
                expect(quantity).toHaveValue('71'),
                expect(quantity).not.toHaveAttribute('aria-invalid', 'true'),
                expect(customValidity).not.toContainText(errorMessage),
            ]);
        });
    });

    test('should validate all required form fields', async ({ page }) => {
        await goToStory(page, { id: STORY_ID });

        await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);

        // Step 1: Store Selection
        await page.getByTestId('form-field-store').getByRole('combobox').click();
        await page.getByRole('option', { name: 'NY001' }).click();
        await expect(page.getByRole('button', { name: 'Continue' }).getByTestId('loading-indicator')).toBeHidden();
        await page.getByRole('button', { name: 'Continue' }).click();

        // Step 2: Payment Details
        await page.getByRole('button', { name: 'Continue' }).click();

        const amountField = page.getByTestId('form-field-amount.value').getByRole('spinbutton');
        await expect(getFieldError(page, 'amount.value')).toContainText('Please select a currency');

        await page.getByRole('combobox', { name: 'Amount currency' }).click();
        await page.getByRole('option', { name: 'CNY' }).click();
        await expect(getFieldError(page, 'amount.value')).toContainText('This field is required');

        const referenceField = page.getByTestId('form-field-reference').getByRole('textbox');
        await expect(getFieldError(page, 'reference')).toContainText('This field is required');
        await expect(referenceField).toHaveAttribute('aria-invalid', 'true');

        const linkTypeField = page.getByTestId('form-field-linkType').getByRole('combobox');
        await expect(getFieldError(page, 'linkType')).toContainText('This field is required');

        const descriptionField = page.getByTestId('form-field-description').getByRole('textbox');
        await expect(getFieldError(page, 'description')).toContainText('This field is required');

        await amountField.fill('100000000000001');
        await expect(amountField).toHaveValue('10000000000000');
        await amountField.press('1');
        await expect(amountField).toHaveValue('10000000000000');
        await referenceField.fill('MERCH00001');
        await linkTypeField.click();
        await page.getByRole('option', { name: 'Open' }).click();
        await descriptionField.fill('This is a test description');
        await page.getByRole('button', { name: 'Continue' }).click();

        // Step 3: Customer Details
        await page.getByRole('button', { name: 'Continue' }).click();

        const shopperReferenceField = page.getByTestId('form-field-shopperReference').getByRole('textbox');
        await expect(getFieldError(page, 'shopperReference')).toContainText('This field is required');

        const shopperPhoneField = page.getByTestId('form-field-telephoneNumber').getByRole('textbox');
        await expect(getFieldError(page, 'telephoneNumber')).toContainText('This field is required');

        const countryField = page.getByTestId('form-field-countryCode').getByRole('combobox');
        await expect(getFieldError(page, 'countryCode')).toContainText('This field is required');

        const languageField = page.getByTestId('form-field-shopperLocale').getByRole('combobox');
        await expect(getFieldError(page, 'shopperLocale')).toContainText('This field is required');

        const billingStreetField = page.getByTestId('form-field-billingAddress.street').getByRole('textbox');
        await expect(getFieldError(page, 'billingAddress.street')).toContainText('This field is required');

        const billingHouseNumberField = page.getByTestId('form-field-billingAddress.houseNumberOrName').getByRole('textbox');
        await expect(getFieldError(page, 'billingAddress.houseNumberOrName')).toContainText('This field is required');

        const billingCountryField = page.getByTestId('form-field-billingAddress.country').getByRole('combobox');
        await expect(getFieldError(page, 'billingAddress.country')).toContainText('This field is required');

        const billingCityField = page.getByTestId('form-field-billingAddress.city').getByRole('textbox');
        await expect(getFieldError(page, 'billingAddress.city')).toContainText('This field is required');

        const billingPostalCodeField = page.getByTestId('form-field-billingAddress.postalCode').getByRole('textbox');
        await expect(getFieldError(page, 'billingAddress.postalCode')).toContainText('This field is required');

        await shopperReferenceField.fill('SHP000001');
        await page.getByTestId('form-field-shopperEmail').getByRole('textbox').fill('john.doe@adyen.com');
        await shopperPhoneField.fill('3002119220');

        await countryField.click();
        await page.getByRole('combobox', { name: 'Country/Region' }).fill('united');
        await page.getByRole('option', { name: 'United States' }).click();

        // Billing address
        await billingStreetField.fill('Imaginary Street');
        await billingHouseNumberField.fill('100');
        await billingCountryField.click();
        await page.getByRole('option', { name: 'Mexico' }).click();
        await billingCityField.fill('Monterrey');
        await billingPostalCodeField.fill('050010');

        await languageField.click();
        await page.getByRole('combobox', { name: 'Language' }).fill('spa');
        await page.getByRole('option', { name: 'Español' }).click();

        await page.getByRole('button', { name: 'Continue' }).click();
        await expect(getFieldError(page, 'telephoneNumber')).toContainText('You must select a phone prefix');

        await page.getByTestId('form-field-telephoneNumber').getByRole('combobox').click();
        await page.getByRole('combobox', { name: 'Country selector dropdown' }).fill('colombia');
        await page.getByRole('option', { name: 'Colombia +57' }).click();
        await expect(page.getByRole('listbox')).toBeHidden();
        await shopperPhoneField.fill('');
        await page.getByRole('button', { name: 'Continue' }).click();
        await expect(getFieldError(page, 'telephoneNumber')).toContainText('This field is required');

        await shopperPhoneField.fill('3002119220');
        await page.getByRole('button', { name: 'Continue' }).click();

        // Step 4: Summary
        await expect(page.getByText('Payment details')).toBeVisible();
        await expect(page.getByText('Shopper information')).toBeVisible();
    });
});
