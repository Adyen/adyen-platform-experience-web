import { test, expect } from '@integration-components/testing/fixtures/eventDispatcher/events';
import {
    clickOutsideDialog,
    expectAnalyticsEvents,
    expectBalanceAccountPaginationReset,
    goToStory,
} from '@integration-components/testing/playwright/utils';
import { testBalanceAccountFilter, testDateRangeFilter } from '../../../../fixtures/integration/filters';
import { payoutDetailsAnalyticsEventProperties, payoutsOverviewAnalyticsEventProperties } from '../../../../fixtures/constants/analytics';
import { openPayoutDetailsModal } from './shared/utils';
import { BALANCE_ACCOUNTS } from '@integration-components/testing/fixtures';

const STORY_ID = 'mocked-payouts-payouts-overview--default';

test.describe('Default', () => {
    const NOW = Date.now();

    test.beforeEach(async ({ page, analyticsEvents }) => {
        await page.clock.setFixedTime(NOW);
        const payoutRequest = page.waitForRequest(request => new URL(request.url()).pathname.endsWith('/payouts'));
        await goToStory(page, { id: STORY_ID });
        const url = new URL((await payoutRequest).url());
        expect(url.pathname).toContain(`/${encodeURIComponent(BALANCE_ACCOUNTS[0].accountKey)}/payouts`);
        expect(url.searchParams.has('balanceAccountId')).toBe(false);
        await expectAnalyticsEvents(analyticsEvents, [['Landed on page', payoutsOverviewAnalyticsEventProperties]]);
    });

    test.describe('Render', () => {
        test('should render transactions overview', async ({ page }) => {
            const information = 'Payout information becomes available after the payout has been fully processed.';
            const toolbar = page.getByRole('toolbar');
            const dataGrid = page.getByRole('grid');

            const pagination = page.getByRole('navigation', { name: /Pagination/i });
            const limitSelect = pagination.getByRole('combobox', { name: /Items/i, disabled: false, expanded: false });

            // (1) Information
            await expect(page.getByText(information, { exact: true })).toBeVisible();

            // (2) Filter controls
            await expect(toolbar.getByRole('button', { name: /^Balance account/, disabled: false })).toBeVisible();
            await expect(toolbar.getByRole('button', { name: /^Date range/, disabled: false })).toBeVisible();

            // (3) Table
            await expect(dataGrid.getByRole('columnheader', { name: 'Date', exact: true })).toBeVisible();
            await expect(dataGrid.getByRole('columnheader', { name: 'Funds captured', exact: true })).toBeVisible();
            await expect(dataGrid.getByRole('columnheader', { name: 'Adjustments', exact: true })).toBeVisible();
            await expect(dataGrid.getByRole('columnheader', { name: 'Net payout', exact: true })).toBeVisible();

            await expect(dataGrid.getByRole('columnheader')).toHaveCount(4);
            await expect(dataGrid.getByRole('rowgroup')).toHaveCount(2);
            await expect(dataGrid.getByRole('row')).toHaveCount(11);
            await expect(dataGrid.getByRole('gridcell')).toHaveCount(40);

            // (4) Pagination controls
            await expect(limitSelect).toBeVisible();
            await expect(limitSelect).toHaveText('10');
            await expect(pagination.getByText('items')).toBeVisible();

            await expect(pagination.getByRole('button', { name: /Previous page/i, disabled: true })).toBeVisible();
            await expect(pagination.getByRole('button', { name: /Next page/i, disabled: false })).toBeVisible();
        });
    });

    test.describe('Details modal', () => {
        test.beforeEach(async ({ page, analyticsEvents }) => {
            const payoutRequest = page.waitForRequest(request => new URL(request.url()).pathname.endsWith('/payouts/breakdown'));
            await openPayoutDetailsModal(page, 0);
            const url = new URL((await payoutRequest).url());
            expect(url.pathname).toContain(`/${encodeURIComponent(BALANCE_ACCOUNTS[0].accountKey)}/payouts/breakdown`);
            expect(url.searchParams.has('balanceAccountId')).toBe(false);
            expect(url.searchParams.has('createdAt')).toBe(true);
            await expectAnalyticsEvents(analyticsEvents, [['Landed on page', payoutDetailsAnalyticsEventProperties]]);
        });

        test('should render payout details modal and close the modal when dismissed', async ({ page }) => {
            const detailsModal = page.getByRole('dialog', { name: 'Payout details', exact: true });
            await expect(detailsModal.getByText('Payout details', { exact: true })).toHaveCount(0);
            await detailsModal.getByRole('button', { name: 'Close', exact: true, disabled: false }).click();
            await expect(detailsModal).toBeHidden();
        });

        test('should render payout details modal and close the modal when clicked outside', async ({ page }) => {
            const detailsModal = page.getByRole('dialog');
            await clickOutsideDialog(detailsModal);
        });
    });
});

test.describe('Filters', () => {
    // Use specific date to evade Bento's preset resolution/auto-selection for current day selection
    const now = new Date('2024-07-17T00:00:00.000Z').getTime();
    const variant = 'Bento';

    test.beforeEach(async ({ page }) => {
        await page.clock.setFixedTime(now);
        await goToStory(page, { id: STORY_ID });
    });

    testBalanceAccountFilter({ variant });
    testDateRangeFilter({ variant, now });
});

test('should reset pagination when selecting another balance account', async ({ page }) => {
    await goToStory(page, { id: STORY_ID, args: { 'pagination.disableLimitSelection': '!true' } });
    await expectBalanceAccountPaginationReset({
        endpointPath: '/payouts',
        page,
        variant: 'Bento',
        accountKeyForBalanceAccount: id => BALANCE_ACCOUNTS.find(account => account.id === id)?.accountKey,
    });
});
