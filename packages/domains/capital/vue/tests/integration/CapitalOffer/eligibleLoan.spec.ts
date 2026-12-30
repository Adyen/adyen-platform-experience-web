import type { Page } from '@playwright/test';
import { SESSION_ACCOUNT_HOLDER } from '@integration-components/testing/fixtures';
import { test, expect, type PageAnalyticsEvent } from '@integration-components/testing/fixtures/eventDispatcher/events';
import { expectAnalyticsEvents, goToStory, setTime } from '@integration-components/testing/playwright/utils';
import {
    changedOfferAmountAnalyticsEventProperties,
    changedOfferTermAnalyticsEventProperties,
    landedOnPageAnalyticsEventProperties,
    sharedCapitalOfferSelectionAnalyticsEventProperties,
    sharedCapitalOfferSummaryAnalyticsEventProperties,
} from '../../../../fixtures/CapitalOffer/constants/analytics';

const STORY_ID = 'mocked-capital-capital-offer--eligible-loan';
const CAPITAL_PATH = `/v2/${SESSION_ACCOUNT_HOLDER.accountKey}/capital`;

const expectPageLoadAnalyticsEvents = (analyticsEvents: PageAnalyticsEvent[]) =>
    expectAnalyticsEvents(analyticsEvents, [
        ['Landed on page', landedOnPageAnalyticsEventProperties],
        ['Changed offer amount', changedOfferAmountAnalyticsEventProperties],
        ['Changed offer term', changedOfferTermAnalyticsEventProperties],
    ]);

const goToOfferSummary = async (page: Page, analyticsEvents: PageAnalyticsEvent[]) => {
    const createOfferRequest = page.waitForRequest(request => new URL(request.url()).pathname.endsWith(`${CAPITAL_PATH}/grantOffers/create`));
    await page.getByRole('button', { name: 'Review request' }).click();
    expect((await createOfferRequest).method()).toBe('POST');
    await expectAnalyticsEvents(analyticsEvents, [
        [
            'Clicked button',
            {
                ...sharedCapitalOfferSelectionAnalyticsEventProperties,
                label: 'Review request',
                contractType: 'Loan',
            },
        ],
    ]);
};

test.describe('Eligible - Loan', () => {
    test.beforeEach(async ({ page, analyticsEvents }) => {
        await setTime(page);
        const dynamicOfferRequest = page.waitForRequest(request => new URL(request.url()).pathname.endsWith(`${CAPITAL_PATH}/grantOffers/dynamic`));
        await goToStory(page, { id: STORY_ID });
        expect((await dynamicOfferRequest).method()).toBe('GET');
        await expectPageLoadAnalyticsEvents(analyticsEvents);
    });

    test('should render loan offer selection screen', async ({ page }) => {
        await Promise.all([
            expect(page.getByText('Business financing request')).toBeVisible(),
            expect(page.getByText('Adyen Capital is provided by Adyen N.V.')).toBeVisible(),
            expect(page.getByText('Select loan amount')).toBeVisible(),
            expect(page.getByText('€13,000')).toBeVisible(),
            expect(page.getByRole('slider')).toBeVisible(),
            expect(page.getByText('min', { exact: true })).toBeVisible(),
            expect(page.getByText('€1,000')).toBeVisible(),
            expect(page.getByText('max', { exact: true })).toBeVisible(),
            expect(page.getByText('€25,000')).toBeVisible(),
            expect(page.getByText('Select a repayment plan')).toBeVisible(),
            expect(page.getByText('3 months')).toBeVisible(),
            expect(page.getByText('8% of daily sales')).toBeVisible(),
            expect(page.getByText('6 months')).toBeVisible(),
            expect(page.getByText('11% of daily sales').first()).toBeVisible(),
            expect(page.getByText('12 months')).toBeVisible(),
            expect(page.getByText('15% of daily sales')).toBeVisible(),
            expect(page.getByText('Financing terms')).toBeVisible(),
            expect(page.getByText('Fees')).toBeVisible(),
            expect(page.getByText('€1,430.00')).toBeVisible(),
            expect(page.getByText('Total repayment amount')).toBeVisible(),
            expect(page.getByText('€14,430.00')).toBeVisible(),
            expect(page.getByText('Daily repayment')).toBeVisible(),
            expect(page.getByText('11% of daily sales', { exact: true }).last()).toBeVisible(),
            expect(page.getByText('Maximum repayment date')).toBeVisible(),
            expect(page.getByText('Sep 28, 2025')).toBeVisible(),
            expect(page.getByRole('button', { name: 'Go back' })).toBeHidden(),
            expect(page.getByRole('button', { name: 'Review request' })).toBeVisible(),
        ]);
    });

    test('should update offer details when slider value is changed', async ({ page, analyticsEvents }) => {
        const slider = page.getByRole('slider');

        await slider.focus();
        await page.keyboard.press('Home');
        await expectAnalyticsEvents(analyticsEvents, [
            [
                'Changed offer amount',
                {
                    ...sharedCapitalOfferSelectionAnalyticsEventProperties,
                    contractType: 'Loan',
                    currency: 'EUR',
                    value: 100000,
                    valuePercentage: 0,
                    min: 100000,
                    max: 2500000,
                    relativeToDefault: 'Decreased',
                },
            ],
        ]);
        await Promise.all([
            expect(page.getByRole('status')).toHaveText('€1,000'),
            expect(page.getByText('€110.00')).toBeVisible(),
            expect(page.getByText('€1,110.00')).toBeVisible(),
        ]);
    });

    test('should update terms when slider value is changed', async ({ page }) => {
        const slider = page.getByRole('slider');

        await slider.focus();
        await page.keyboard.press('Home');
        await Promise.all([
            expect(page.getByRole('radio', { name: '3 months' })).toBeEnabled(),
            expect(page.getByRole('radio', { name: '6 months' })).toBeEnabled(),
            expect(page.getByRole('radio', { name: '12 months' })).toBeDisabled(),
        ]);
        await slider.focus();
        await page.keyboard.press('End');
        await Promise.all([
            expect(page.getByRole('radio', { name: '3 months' })).toBeDisabled(),
            expect(page.getByRole('radio', { name: '6 months' })).toBeEnabled(),
            expect(page.getByRole('radio', { name: '12 months' })).toBeEnabled(),
        ]);
    });

    test('should update offer details when term selector value is changed', async ({ page, analyticsEvents }) => {
        await page.getByText('3 months', { exact: true }).click();
        await expectAnalyticsEvents(analyticsEvents, [
            [
                'Changed offer term',
                {
                    ...sharedCapitalOfferSelectionAnalyticsEventProperties,
                    contractType: 'Loan',
                    allTerms: [90, 180, 360],
                    availableRates: [800, 1100, 1500],
                    availableTerms: [90, 180, 360],
                    relativeToDefault: 'Decreased',
                    selectedRate: 800,
                    selectedTerm: 90,
                },
            ],
        ]);
        await Promise.all([
            expect(page.getByText('€1,040.00')).toBeVisible(),
            expect(page.getByText('€14,040.00')).toBeVisible(),
            expect(page.getByText('8% of daily sales', { exact: true }).last()).toBeVisible(),
            expect(page.getByText('Jun 30, 2025')).toBeVisible(),
        ]);
    });

    test('should go to offer summary screen when "Review request" button is clicked', async ({ page, analyticsEvents }) => {
        await goToOfferSummary(page, analyticsEvents);
        await expect(page.getByText('Business financing summary')).toBeVisible();
    });

    test('should show the last selected amount and term when navigating back to offer selection screen', async ({ page }) => {
        const slider = page.getByRole('slider');

        await slider.focus();
        await page.keyboard.press('Home');
        await page.getByText('3 months', { exact: true }).click();
        await page.getByRole('button', { name: 'Review request' }).click();
        await page.getByRole('button', { name: 'Go back' }).click();
        await Promise.all([
            expect(page.getByRole('status')).toHaveText('€1,000'),
            expect(page.getByRole('radio', { name: '3 months' })).toBeChecked(),
        ]);
    });

    test('should render loan offer summary screen', async ({ page, analyticsEvents }) => {
        await goToOfferSummary(page, analyticsEvents);
        const offerSummary = page.getByTestId('capital-offer-summary');

        await Promise.all([
            expect(page.getByText('Business financing summary')).toBeVisible(),
            expect(page.getByText('Adyen Capital is provided by Adyen N.V.')).toBeVisible(),
            expect(offerSummary.getByText('New loan details')).toBeHidden(),
            expect(offerSummary.getByText('Financing', { exact: true })).toBeVisible(),
            expect(offerSummary.getByText('€13,000', { exact: true })).toBeVisible(),
            expect(offerSummary.getByText('Fees')).toBeVisible(),
            expect(offerSummary.getByText('€1,430')).toBeVisible(),
            expect(offerSummary.getByText('Total repayment amount')).toBeVisible(),
            expect(offerSummary.getByText('€14,430', { exact: true })).toBeVisible(),
            expect(offerSummary.getByText('Compare your loans')).toBeHidden(),
            expect(offerSummary.getByText('Financing terms')).toBeVisible(),
            expect(offerSummary.getByText('Daily repayment')).toBeVisible(),
            expect(offerSummary.getByText('11% of daily sales')).toBeVisible(),
            expect(offerSummary.getByText('30-day repayment minimum')).toBeVisible(),
            expect(offerSummary.getByText('€2,405.00', { exact: true })).toBeVisible(),
            expect(offerSummary.getByText('Expected repayment period')).toBeVisible(),
            expect(offerSummary.getByText('6 months')).toBeVisible(),
            expect(offerSummary.getByText('Maximum repayment date')).toBeVisible(),
            expect(offerSummary.getByText('Sep 28, 2025')).toBeVisible(),
            expect(offerSummary.getByText('Account', { exact: true })).toBeVisible(),
            expect(offerSummary.getByText('Primary account')).toBeVisible(),
            expect(offerSummary.getByRole('button', { name: 'Go back' })).toBeVisible(),
            expect(offerSummary.getByRole('button', { name: 'Submit €13,000 request' })).toBeVisible(),
        ]);
    });

    test('should show a tooltip when repayment period info icon is hovered', async ({ page, analyticsEvents }) => {
        const tooltipText = 'Minimum repayment every 30 days to repay the financing on time';
        const tooltip = page.getByTestId('focus-trap').getByText(tooltipText);

        await goToOfferSummary(page, analyticsEvents);
        await page.getByLabel(tooltipText).hover();
        await tooltip.waitFor();
        await expect(tooltip).toBeVisible();
    });

    test('should go back to offer selection screen when back button in offer summary screen is clicked', async ({ page, analyticsEvents }) => {
        await goToOfferSummary(page, analyticsEvents);
        await page.getByRole('button', { name: 'Go back' }).click();
        await expectAnalyticsEvents(analyticsEvents, [
            ['Clicked button', { ...sharedCapitalOfferSummaryAnalyticsEventProperties, contractType: 'Loan', label: 'Go back' }],
        ]);
        await expect(page.getByText('Business financing request')).toBeVisible();
    });

    test('should disable request submit button after funds request call succeeds', async ({ page, analyticsEvents }) => {
        await goToOfferSummary(page, analyticsEvents);
        const requestFundsButton = page.getByTestId('capital-offer-summary').getByRole('button', { name: 'Submit €13,000 request' });

        const fundsRequest = page.waitForRequest(request =>
            new URL(request.url()).pathname.startsWith(`/platform-components-external/api/v1/${SESSION_ACCOUNT_HOLDER.accountKey}/capital/grants/`)
        );
        await requestFundsButton.click();
        const request = await fundsRequest;
        expect(request.method()).toBe('POST');
        expect(new URL(request.url()).pathname).toMatch(/\/capital\/grants\/[^/]+$/);
        await expectAnalyticsEvents(analyticsEvents, [
            ['Clicked button', { ...sharedCapitalOfferSummaryAnalyticsEventProperties, contractType: 'Loan', label: 'Submit request' }],
        ]);
        await expect(requestFundsButton).toBeDisabled();
    });
});
