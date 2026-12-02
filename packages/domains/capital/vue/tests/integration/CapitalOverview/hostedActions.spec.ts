import { test, expect } from '@integration-components/testing/fixtures/eventDispatcher/events';
import { expectAnalyticsEvents, goToStory } from '@integration-components/testing/playwright/utils';
import { sharedGrantItemAnalyticsEventProperties } from '../../../../fixtures/CapitalOverview/constants/analytics';
import { sharedCapitalOverviewAnalyticsEventProperties } from '../../../../domain/src/CapitalOverview/constants';

const STORY_ID = 'mocked-capital-capital-overview--hosted-actions';

test.describe('Hosted actions', () => {
    test.beforeEach(async ({ page, analyticsEvents }) => {
        await goToStory(page, { id: STORY_ID });
        await expectAnalyticsEvents(analyticsEvents, [
            [
                'Landed on page',
                {
                    ...sharedCapitalOverviewAnalyticsEventProperties,
                    hasGrants: true,
                    hasOffer: false,
                    offerContractType: null,
                },
            ],
        ]);
    });

    test('should render pending loan with actions', async ({ page }) => {
        await Promise.all([
            expect(
                page.getByText(
                    "You're almost ready. To process your funds, we just need your input. Please complete these actions by February 15, 2025."
                )
            ).toBeVisible(),
            expect(page.getByRole('button', { name: 'Submit information' })).toBeVisible(),
            expect(page.getByRole('button', { name: 'Sign terms of service' })).toBeVisible(),
        ]);
    });

    test('should go to terms of service page when signing button is clicked', async ({ page, analyticsEvents }) => {
        const analyticsEventProperties = { ...sharedGrantItemAnalyticsEventProperties, label: 'Open ToS', contractType: 'Loan' };
        const redirectionURL = 'https://www.adyen.com/';

        await page.getByRole('button', { name: 'Sign terms of service', exact: true }).click();
        await page.waitForURL(redirectionURL, { waitUntil: 'domcontentloaded' });
        expect(page.url()).toBe(redirectionURL);

        await expectAnalyticsEvents(analyticsEvents, [['Clicked link', analyticsEventProperties]]);
    });

    test('should go to business financing page when information submit button is clicked', async ({ page, analyticsEvents }) => {
        const analyticsEventProperties = { ...sharedGrantItemAnalyticsEventProperties, label: 'Open AnaCredit information', contractType: 'Loan' };
        const redirectionURL = 'https://www.adyen.com/capital';

        await page.getByRole('button', { name: 'Submit information', exact: true }).click();
        await page.waitForURL(redirectionURL, { waitUntil: 'domcontentloaded' });
        expect(page.url()).toBe(redirectionURL);

        await expectAnalyticsEvents(analyticsEvents, [['Clicked link', analyticsEventProperties]]);
    });
});
