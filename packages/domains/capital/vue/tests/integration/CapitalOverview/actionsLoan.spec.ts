import { test, expect } from '@integration-components/testing/fixtures/eventDispatcher/events';
import { SESSION_ACCOUNT_HOLDER } from '@integration-components/testing/fixtures';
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

const STORY_ID = 'mocked-capital-capital-overview--actions-loan';

test.describe('Actions - Loan', () => {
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

    test('should render pending loan with actions', async ({ page }) => {
        await Promise.all([
            expect(page.getByText('Requested funds')).toBeVisible(),
            expect(page.getByText('€20,000.00')).toBeVisible(),
            expect(page.getByText('Action needed')).toBeVisible(),
            expect(page.getByText('Grant ID')).toBeVisible(),
            expect(page.getByRole('button', { name: 'Copy grant ID' })).toBeVisible(),
            expect(
                page.getByText(
                    "You're almost ready. To process your funds, we just need your input. Please complete these actions by February 15, 2025."
                )
            ).toBeVisible(),
            expect(page.getByRole('button', { name: 'Submit information' })).toBeVisible(),
            expect(page.getByRole('button', { name: 'Sign terms of service' })).toBeVisible(),
        ]);
    });

    test('should render business financing component when information submit button is clicked', async ({ page, analyticsEvents }) => {
        const tokenRequest = page.waitForRequest(request =>
            new URL(request.url()).pathname.endsWith(`/v1/${SESSION_ACCOUNT_HOLDER.accountKey}/capital/onboardingConfiguration`)
        );
        await page.getByRole('button', { name: 'Submit information', exact: true }).click();
        expect((await tokenRequest).method()).toBe('GET');
        await Promise.all([
            expect(page.getByText('Additional information for business financing')).toBeVisible(),
            expectAnalyticsEvents(analyticsEvents, [
                ['Clicked button', { ...openAnaCreditInformationAnalyticsEventProperties, contractType: 'Loan' }],
            ]),
        ]);
    });

    test('should dismiss business financing component when cancellation buttons are clicked', async ({ page, analyticsEvents }) => {
        await page.getByRole('button', { name: 'Submit information', exact: true }).click();
        await page.getByRole('button', { name: 'Cancel' }).click();
        await page.getByRole('button', { name: 'Leave' }).click();
        await expect(page.getByText('Submit information')).toBeVisible();
        await expectAnalyticsEvents(analyticsEvents, [
            ['Clicked button', { ...openAnaCreditInformationAnalyticsEventProperties, contractType: 'Loan' }],
            ['Clicked button', { ...dismissAnaCreditInformationAnalyticsEventProperties, contractType: 'Loan' }],
        ]);
    });

    test('should indicate when business financing information is submitted successfully', async ({ page, analyticsEvents }) => {
        await finishAnaCreditInformation(page);
        await expect(page.getByRole('button', { name: 'Information submitted', exact: true })).toBeVisible();
        await expectAnalyticsEvents(analyticsEvents, [
            ['Clicked button', { ...openAnaCreditInformationAnalyticsEventProperties, contractType: 'Loan' }],
            ['Clicked button', { ...finishAnaCreditInformationAnalyticsEventProperties, contractType: 'Loan' }],
        ]);
    });

    test('should render terms of service component when signing button is clicked', async ({ page, analyticsEvents }) => {
        await page.getByRole('button', { name: 'Sign terms of service', exact: true }).click();
        await expect(page.getByRole('heading').getByText('Capital User Terms')).toBeVisible();
        await expectAnalyticsEvents(analyticsEvents, [['Clicked button', { ...openTosAnalyticsEventProperties, contractType: 'Loan' }]]);
    });

    test('should dismiss terms of service component when cancellation button is clicked', async ({ page, analyticsEvents }) => {
        await page.getByRole('button', { name: 'Sign terms of service', exact: true }).click();
        await page.getByRole('button', { name: 'Cancel' }).click();
        await expect(page.getByText('Sign terms of service')).toBeVisible();
        await expectAnalyticsEvents(analyticsEvents, [
            ['Clicked button', { ...openTosAnalyticsEventProperties, contractType: 'Loan' }],
            ['Clicked button', { ...dismissTosAnalyticsEventProperties, contractType: 'Loan' }],
        ]);
    });

    test('should indicate when terms of service are signed successfully', async ({ page, analyticsEvents }) => {
        await signTos(page);
        await expectAnalyticsEvents(analyticsEvents, [
            ['Clicked button', { ...openTosAnalyticsEventProperties, contractType: 'Loan' }],
            ['Clicked button', { ...signTosAnalyticsEventProperties, contractType: 'Loan' }],
        ]);
    });

    test('should indicate when terms of service are completed successfully', async ({ page, analyticsEvents }) => {
        await finishTos(page);
        await expect(page.getByRole('button', { name: 'Terms signed', exact: true })).toBeVisible();
        await expectAnalyticsEvents(analyticsEvents, [
            ['Clicked button', { ...openTosAnalyticsEventProperties, contractType: 'Loan' }],
            ['Clicked button', { ...signTosAnalyticsEventProperties, contractType: 'Loan' }],
            ['Clicked button', { ...finishTosAnalyticsEventProperties, contractType: 'Loan' }],
        ]);
    });

    test('should indicate that all actions are completed', async ({ page }) => {
        await finishAnaCreditInformation(page);
        await finishTos(page);

        await Promise.all([
            expect(page.getByText('Pending')).toBeVisible(),
            expect(
                page.getByText('We received your information and we’re working on your request. Check back soon for the next steps.')
            ).toBeVisible(),
        ]);
    });
});
