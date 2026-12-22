import type { Page } from '@playwright/test';

export const finishAnaCreditInformation = async (page: Page) => {
    await page.getByRole('button', { name: 'Submit information', exact: true }).click();

    const balanceSheetTotalInput = page.getByRole('textbox', { name: /Balance sheet total/i });
    await balanceSheetTotalInput.fill('100');
    await balanceSheetTotalInput.blur();

    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('button', { name: 'Submit', exact: true }).click();
    await page.getByRole('button', { name: 'Finish' }).click();
};

export const signTos = async (page: Page) => {
    await page.getByRole('button', { name: 'Sign terms of service', exact: true }).click();
    await page.getByRole('combobox', { name: 'signer' }).click();
    await page.getByRole('option').first().click();
    await page
        .getByText(
            'I have read and I accept these terms and confirm that I am a legal representative authorized to accept these terms on behalf of the company. I have taken notice of the privacy statement (www.adyen.com/policies-and-disclaimer/privacy-policy) and I consent to my (personal) data being used for the purposes described therein.'
        )
        .click();
    await page.getByRole('button', { name: 'Sign', exact: true }).click();
};

export const finishTos = async (page: Page) => {
    await signTos(page);
    const signingAlert = page.getByRole('alert', { name: 'Service agreement signed successfully' });
    await signingAlert.getByRole('button', { name: 'Close' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('button', { name: 'Finish' }).click();
};
