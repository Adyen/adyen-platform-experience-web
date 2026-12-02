import { test, expect } from '@integration-components/testing/fixtures/eventDispatcher/events';
import { expectAnalyticsEvents, goToStory } from '@integration-components/testing/playwright/utils';
import {
    dismissAnaCreditInformationAnalyticsEventProperties,
    dismissTosAnalyticsEventProperties,
    finishAnaCreditInformationAnalyticsEventProperties,
    finishTosAnalyticsEventProperties,
    openAnaCreditInformationAnalyticsEventProperties,
    openTosAnalyticsEventProperties,
    signTosAnalyticsEventProperties,
} from '../../../../fixtures/CapitalOverview/constants/analytics';
import { finishAnaCreditInformation, signTos, finishTos } from '../../../../fixtures/CapitalOverview/helpers/testActions';
import { sharedCapitalOverviewAnalyticsEventProperties } from '../../../../domain/src/CapitalOverview/constants';

const STORY_ID = 'mocked-capital-capital-overview--actions-cash-advance';

test.describe('Actions - Cash advance', () => {
    test.beforeEach(async ({ page, analyticsEvents }) => {
        await goToStory(page, { id: STORY_ID });
        await expectAnalyticsEvents(analyticsEvents, [
            [
                'Landed on page',
                {
                    ...sharedCapitalOverviewAnalyticsEventProperties,
                    hasGrants: true,
                    hasOffer: false,
                    isEarlyRenewal: false,
                    offerContractType: null,
                },
            ],
        ]);
    });

    test('should render pending cash advance with actions', async ({ page }) => {
        await Promise.all([
            expect(
                page.getByText(
                    "You're almost ready. To process your advance, we just need your input. Please complete these actions by February 15, 2025."
                )
            ).toBeVisible(),
        ]);
    });

    test('should emit relevant analytic events when information submit button is clicked', async ({ page, analyticsEvents }) => {
        await page.getByRole('button', { name: 'Submit information', exact: true }).click();
        await expectAnalyticsEvents(analyticsEvents, [
            ['Clicked button', { ...openAnaCreditInformationAnalyticsEventProperties, contractType: 'CashAdvance' }],
        ]);
    });

    test('should emit relevant analytic events when cancellation buttons are clicked', async ({ page, analyticsEvents }) => {
        await page.getByRole('button', { name: 'Submit information', exact: true }).click();
        await page.getByRole('button', { name: 'Cancel' }).click();
        await page.getByRole('button', { name: 'Leave' }).click();
        await expectAnalyticsEvents(analyticsEvents, [
            ['Clicked button', { ...openAnaCreditInformationAnalyticsEventProperties, contractType: 'CashAdvance' }],
            ['Clicked button', { ...dismissAnaCreditInformationAnalyticsEventProperties, contractType: 'CashAdvance' }],
        ]);
    });

    test('should emit relevant analytic events when business financing information is submitted successfully', async ({ page, analyticsEvents }) => {
        await finishAnaCreditInformation(page);
        await expectAnalyticsEvents(analyticsEvents, [
            ['Clicked button', { ...openAnaCreditInformationAnalyticsEventProperties, contractType: 'CashAdvance' }],
            ['Clicked button', { ...finishAnaCreditInformationAnalyticsEventProperties, contractType: 'CashAdvance' }],
        ]);
    });

    test('should emit relevant analytic events when signing button is clicked', async ({ page, analyticsEvents }) => {
        await page.getByRole('button', { name: 'Sign terms of service', exact: true }).click();
        await expectAnalyticsEvents(analyticsEvents, [['Clicked button', { ...openTosAnalyticsEventProperties, contractType: 'CashAdvance' }]]);
    });

    test('should emit relevant analytic events when cancellation button is clicked', async ({ page, analyticsEvents }) => {
        await page.getByRole('button', { name: 'Sign terms of service', exact: true }).click();
        await page.getByRole('button', { name: 'Cancel' }).click();
        await expectAnalyticsEvents(analyticsEvents, [
            ['Clicked button', { ...openTosAnalyticsEventProperties, contractType: 'CashAdvance' }],
            ['Clicked button', { ...dismissTosAnalyticsEventProperties, contractType: 'CashAdvance' }],
        ]);
    });

    test('should emit relevant analytic events when terms of service are signed successfully', async ({ page, analyticsEvents }) => {
        await signTos(page);
        await expectAnalyticsEvents(analyticsEvents, [
            ['Clicked button', { ...openTosAnalyticsEventProperties, contractType: 'CashAdvance' }],
            ['Clicked button', { ...signTosAnalyticsEventProperties, contractType: 'CashAdvance' }],
        ]);
    });

    test('should emit relevant analytic events when terms of service are completed successfully', async ({ page, analyticsEvents }) => {
        await finishTos(page);
        await expectAnalyticsEvents(analyticsEvents, [
            ['Clicked button', { ...openTosAnalyticsEventProperties, contractType: 'CashAdvance' }],
            ['Clicked button', { ...signTosAnalyticsEventProperties, contractType: 'CashAdvance' }],
            ['Clicked button', { ...finishTosAnalyticsEventProperties, contractType: 'CashAdvance' }],
        ]);
    });
});
