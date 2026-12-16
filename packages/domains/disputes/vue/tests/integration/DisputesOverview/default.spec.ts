import { test, expect } from '@integration-components/testing/fixtures/eventDispatcher/events';
import { expectAnalyticsEvents, expectBalanceAccountPaginationReset, goToStory } from '@integration-components/testing/playwright/utils';
import { disputesOverviewAnalyticsEventProperties } from '../../../../fixtures/constants/analytics';
import { BALANCE_ACCOUNTS, SESSION_ACCOUNT_HOLDER } from '@integration-components/testing/fixtures';
import { MAIN_BALANCE_ACCOUNT } from '../../../../mocks/mock-data/disputes';

const STORY_ID = 'mocked-disputes-disputes-overview--default';
const NOW = '2025-08-22T00:00:00.000Z';

test.describe('Disputes Overview - Default', () => {
    test.beforeEach(async ({ page }) => {
        await page.clock.setFixedTime(NOW);
        await goToStory(page, { id: STORY_ID });
    });

    test('should track landing on the disputes overview page', async ({ analyticsEvents }) => {
        await expectAnalyticsEvents(analyticsEvents, [['Landed on page', disputesOverviewAnalyticsEventProperties]]);
    });

    test('should render the title and status group tabs', async ({ page }) => {
        await Promise.all([
            expect(page.getByText('Disputes', { exact: true })).toBeVisible(),
            expect(page.getByRole('tab', { name: 'Chargebacks', exact: true })).toHaveAttribute('aria-selected', 'true'),
            expect(page.getByRole('tab', { name: 'Fraud alerts', exact: true })).toBeVisible(),
            expect(page.getByRole('tab', { name: 'Ongoing & closed', exact: true })).toBeVisible(),
            expect(page.getByRole('tab')).toHaveCount(3),
        ]);
    });

    test('should render the chargebacks columns and a populated list', async ({ page }) => {
        const grid = page.getByRole('grid');

        await expect(grid.getByRole('columnheader', { name: 'Respond by', exact: true })).toBeVisible();
        await expect(grid.getByRole('columnheader', { name: 'Opened on', exact: true })).toBeVisible();
        await expect(grid.getByRole('columnheader', { name: 'Disputed amount', exact: true })).toBeVisible();
        await expect(page.getByText('No chargebacks found')).toBeHidden();
    });

    test('should reset pagination when selecting another balance account', async ({ page }) => {
        await expectBalanceAccountPaginationReset({
            endpointPath: '/disputes',
            page,
            variant: 'Bento',
            accountKeyForBalanceAccount: id => BALANCE_ACCOUNTS.find(account => account.id === id)?.accountKey,
        });
    });

    test('should use the holder key for all accounts and the balance account key for a selection', async ({ page }) => {
        await expect(page.getByRole('grid')).toBeVisible();
        const filter = page.getByRole('button', { name: /^Balance account/, disabled: false });
        const dialog = page.getByRole('dialog', { name: 'Balance account', exact: true });

        await filter.click();
        await dialog.getByRole('option', { name: 'All accounts', exact: true }).click();
        const holderRequest = page.waitForRequest(request =>
            new URL(request.url()).pathname.endsWith(`/${SESSION_ACCOUNT_HOLDER.accountKey}/disputes`)
        );
        await dialog.getByRole('button', { name: 'Apply', exact: true }).click();
        const holderUrl = new URL((await holderRequest).url());
        expect(holderUrl.searchParams.has('balanceAccountId')).toBe(false);
        await expect(page.getByRole('grid')).toBeVisible();

        await filter.click();
        await dialog.getByRole('option').filter({ hasText: MAIN_BALANCE_ACCOUNT.id }).click();
        const selectedRequest = page.waitForRequest(request =>
            new URL(request.url()).pathname.endsWith(`/${MAIN_BALANCE_ACCOUNT.accountKey}/disputes`)
        );
        await dialog.getByRole('button', { name: 'Apply', exact: true }).click();
        const selectedUrl = new URL((await selectedRequest).url());
        expect(selectedUrl.searchParams.has('balanceAccountId')).toBe(false);
        expect(selectedUrl.searchParams.has('cursor')).toBe(false);
        await expect(page.getByRole('grid')).toBeVisible();
    });
});
