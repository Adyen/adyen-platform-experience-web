import type { Page } from '@playwright/test';
import { SESSION_ACCOUNT_HOLDER } from '@integration-components/testing/fixtures';
import { test, expect } from '@integration-components/testing/fixtures/eventDispatcher/events';
import { expectAnalyticsEvents, goToStory, setTime } from '@integration-components/testing/playwright/utils';
import {
    sharedCapitalOverviewAnalyticsEventProperties,
    openRepaymentButtonAnalyticsEventProperties,
    dismissRepaymentAnalyticsEventProperties,
} from '../../../../fixtures/CapitalOverview/constants/analytics';

const STORY_ID = 'mocked-capital-capital-overview--loans';

const getDetailsToggle = (page: Page) => page.getByLabel('Show details').first();

test.describe('Loans', () => {
    test.beforeEach(async ({ page, analyticsEvents }) => {
        await setTime(page);
        const requests = Promise.all(
            ['capitalState', 'grants'].map(endpoint =>
                page.waitForRequest(request =>
                    new URL(request.url()).pathname.endsWith(`/v1/${SESSION_ACCOUNT_HOLDER.accountKey}/capital/${endpoint}`)
                )
            )
        );
        await goToStory(page, { id: STORY_ID });
        for (const request of await requests) expect(request.method()).toBe('GET');
        await expectAnalyticsEvents(analyticsEvents, [
            [
                'Landed on page',
                {
                    ...sharedCapitalOverviewAnalyticsEventProperties,
                },
            ],
        ]);
    });

    test('should render loans screen with tabs', async ({ page }) => {
        await Promise.all([
            expect(page.getByText('Adyen Capital', { exact: true })).toBeVisible(),
            expect(page.getByText('Adyen Capital is provided by Adyen N.V.')).toBeVisible(),
            expect(page.getByRole('group', { name: 'Filter by status' })).toBeVisible(),
            expect(page.getByRole('radio', { name: 'In progress' })).toBeVisible(),
            expect(page.getByRole('radio', { name: 'Closed' })).toBeVisible(),
            expect(page.getByRole('button', { name: 'Send repayment', exact: true }).first()).toHaveText('Send repayment'),
        ]);
    });

    test('should render in-progress loans when in-progress tab is clicked', async ({ page }) => {
        await page.getByRole('radio', { name: 'Closed' }).click();
        await page.getByRole('radio', { name: 'In progress' }).click();

        const progressBar = page.getByRole('progressbar').first();

        await Promise.all([
            expect(page.getByTestId('grant-amount-label').first()).toHaveText('Remaining'),
            expect(page.getByText('€8,220.00').first()).toBeVisible(),
            expect(page.getByText('Term ends: May 16, 2025').first()).toBeVisible(),
            expect(page.getByText('€12,000.00 of €20,220.00 repaid')).toBeVisible(),
            expect(progressBar).toHaveAttribute('aria-valuenow', '59.34718100890207'),
            expect(progressBar).toHaveAttribute('aria-valuemax', '100'),
            expect(page.getByRole('button', { name: 'Send repayment', exact: true }).first()).toBeVisible(),
            expect(getDetailsToggle(page)).toBeVisible(),
        ]);
    });

    test('should show loan details when loan card is expanded', async ({ page }) => {
        await getDetailsToggle(page).click();

        await Promise.all([
            expect(page.getByText('Your requested funds were: €20,000.00')).toBeVisible(),
            expect(page.getByText('Remaining amount')).toBeVisible(),
            expect(page.getByText('€8,130.00')).toBeVisible(),
            expect(page.getByText('Remaining fees')).toBeVisible(),
            expect(page.getByText('€90.00')).toBeVisible(),
            expect(page.getByText('Repaid amount')).toBeVisible(),
            expect(page.getByText('€11,870.00')).toBeVisible(),
            expect(page.getByText('Repaid fees')).toBeVisible(),
            expect(page.getByText('€130.00')).toBeVisible(),
            expect(page.getByText('Total repayment amount')).toBeVisible(),
            expect(page.getByText('€20,220.00', { exact: true })).toBeVisible(),
            expect(page.getByText('Total fees')).toBeVisible(),
            expect(page.getByText('€220.00', { exact: true })).toBeVisible(),
            expect(page.getByText('Daily repayment')).toBeVisible(),
            expect(page.getByText('11%')).toBeVisible(),
            expect(page.getByText('30-day repayment minimum')).toBeVisible(),
            expect(page.getByText('€800.00')).toBeVisible(),
            expect(page.getByText('Maximum repayment period')).toBeVisible(),
            expect(page.getByText('9 months')).toBeVisible(),
            expect(page.getByText('Expected repayment period')).toBeVisible(),
            expect(page.getByText('180 days (135 days left)')).toBeVisible(),
            expect(page.getByText('Grant ID').first()).toBeVisible(),
            expect(page.getByText('afedbe0e05e9')).toBeVisible(),
            expect(page.getByText('Account description')).toBeVisible(),
            expect(page.getByText('Primary balance account')).toBeVisible(),
            expect(page.getByText('Account ID')).toBeVisible(),
            expect(page.getByText('BA1234567')).toBeVisible(),
        ]);
    });

    test('should hide loan details when loan card is collapsed', async ({ page }) => {
        await getDetailsToggle(page).click();
        await getDetailsToggle(page).click();

        await expect(page.getByText('Your requested funds were: €20,000.00')).toBeHidden();
    });

    test('should show a tooltip when repayment-threshold info icon is hovered', async ({ page }) => {
        await getDetailsToggle(page).click();
        await page.getByLabel('Minimum repayment every 30 days to repay the financing on time').hover();

        await expect(page.getByRole('tooltip', { name: 'Minimum repayment every 30 days to repay the financing on time' })).toBeVisible();
    });

    test('should show repayment details after send repayment button is clicked', async ({ page, analyticsEvents }) => {
        await page.getByRole('button', { name: 'Send repayment', exact: true }).click();

        const repaymentModal = page.getByRole('dialog');
        const copyIconButtons = repaymentModal.getByRole('button', { name: /^Copy (IBAN|account owner)$/ });

        await Promise.all([
            expectAnalyticsEvents(analyticsEvents, [
                [
                    'Clicked button',
                    {
                        ...openRepaymentButtonAnalyticsEventProperties,
                        contractType: 'Loan',
                    },
                ],
            ]),
            expect(repaymentModal.getByText('Manual bank transfer')).toBeVisible(),
            expect(
                repaymentModal.getByText(
                    'Repay your loan early by transferring money to the provided bank account. Payments could be made from any of your preferred or one of your verified bank accounts.'
                )
            ).toBeVisible(),
            expect(repaymentModal.getByText('Adyen’s bank account details')).toBeVisible(),
            expect(copyIconButtons).toHaveCount(2),
            expect(repaymentModal.getByText('IBAN')).toBeVisible(),
            expect(repaymentModal.getByText('NL69 RABO 1319 7782 91')).toBeVisible(),
            expect(repaymentModal.getByText('Account owned by')).toBeVisible(),
            expect(repaymentModal.getByText('Adyen N.V.', { exact: true }).first()).toBeVisible(),
            expect(repaymentModal.getByText('Country/region')).toBeVisible(),
            expect(repaymentModal.getByText('NL', { exact: true })).toBeVisible(),
            expect(repaymentModal.getByText('Your verified bank accounts', { exact: true })).toBeVisible(),
            expect(repaymentModal.getByText('NL**INGB******8101')).toBeVisible(),
            expect(repaymentModal.getByText('NL**INGB******4151')).toBeVisible(),
            expect(repaymentModal.getByText('How to send a manual repayment')).toBeVisible(),
            expect(repaymentModal.getByText('Add Adyen N.V. as a payee using your bank’s website or app.')).toBeVisible(),
            expect(repaymentModal.getByText('Transfer up to €8,220.00 to the bank account provided below.')).toBeVisible(),
            expect(repaymentModal.getByText('Wait 1-3 business days for the payment to be applied.')).toBeVisible(),
        ]);
    });

    test('should return to loans list when repayment dismiss button is clicked', async ({ page, analyticsEvents }) => {
        const dismissButton = page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true });

        await page.getByRole('button', { name: 'Send repayment', exact: true }).click();
        await dismissButton.click();
        await dismissButton.waitFor({ state: 'detached' });
        await expectAnalyticsEvents(analyticsEvents, [
            [
                'Clicked button',
                {
                    ...openRepaymentButtonAnalyticsEventProperties,
                    contractType: 'Loan',
                },
            ],
            [
                'Clicked button',
                {
                    ...dismissRepaymentAnalyticsEventProperties,
                    contractType: 'Loan',
                },
            ],
        ]);
        await Promise.all([
            expect(page.getByTestId('grant-amount-label').first()).toBeVisible(),
            expect(page.getByRole('progressbar').first()).toBeVisible(),
            expect(page.getByRole('button', { name: 'Send repayment', exact: true }).first()).toBeVisible(),
        ]);
    });

    test('should render closed loans when closed tab is clicked', async ({ page }) => {
        await page.getByRole('radio', { name: 'Closed' }).click();
        await Promise.all([
            expect(page.getByText('Requested funds', { exact: true })).toHaveCount(4),
            expect(page.getByText('€20,000.00')).toHaveCount(4),
            expect(page.getByText('Grant ID')).toHaveCount(4),
            expect(page.getByRole('button', { name: 'Copy grant ID' })).toHaveCount(4),
            expect(page.getByText('Fully repaid')).toBeVisible(),
            expect(page.getByText('Canceled')).toBeVisible(),
            expect(page.getByText('Defaulted')).toBeVisible(),
            expect(page.getByText('Failed', { exact: true })).toBeVisible(),
            expect(page.getByRole('progressbar')).toBeHidden(),
            expect(page.getByRole('button', { name: 'Show details' })).toBeHidden(),
        ]);
    });

    test('should render a tooltip with the loan ID when the id label is hovered', async ({ page }) => {
        await page.getByRole('radio', { name: 'Closed' }).click();
        await page.getByText('Grant ID').last().hover();

        await expect(page.getByText('6d9d171783ba')).toBeVisible();
    });

    test('should not render a tooltip when repaid status tag is hovered', async ({ page }) => {
        await page.getByRole('radio', { name: 'Closed' }).click();
        await page.getByText('Fully repaid', { exact: true }).hover();
        await expect(page.getByRole('tooltip')).toBeHidden();
    });

    test('should render the relevant tooltip when revoked status tag is hovered', async ({ page }) => {
        await page.getByRole('radio', { name: 'Closed' }).click();
        await page.getByText('Canceled').hover();

        await expect(page.getByText('You returned the loan amount, so this loan was canceled.')).toBeVisible();
    });

    test('should render the relevant tooltip when written-off status tag is hovered', async ({ page }) => {
        await page.getByRole('radio', { name: 'Closed' }).click();
        await page.getByText('Defaulted').hover();

        await expect(page.getByText('This loan was not repaid as agreed.')).toBeVisible();
    });

    test('should render the relevant tooltip when failed status tag is hovered', async ({ page }) => {
        await page.getByRole('radio', { name: 'Closed' }).click();
        await page.getByLabel('Failed').hover();

        await expect(page.getByText("This offer expired or we couldn't process the request. You can try again with a new offer.")).toBeVisible();
    });
});
