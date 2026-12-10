import { test, expect } from '@integration-components/testing/fixtures/eventDispatcher/events';
import type { Page } from '@playwright/test';
import { expectAnalyticsEvents, expectBalanceAccountPaginationReset, goToStory } from '@integration-components/testing/playwright/utils';
import { testBalanceAccountFilter, testDateRangeFilter } from '../../../../fixtures/integration/filters';
import { reportsOverviewAnalyticsEventProperties } from '../../../../fixtures/constants/analytics';
import { BALANCE_ACCOUNTS } from '@integration-components/testing/fixtures';
import { BalanceAccountFilter } from '@integration-components/testing/playwright/utils/filters';

const STORY_ID = 'mocked-reports-reports-overview--default';
const REPORTS_PER_PAGE = 10;

const getReportsDataGrid = (page: Page) => page.getByRole('grid');
const getReportRows = (page: Page) => getReportsDataGrid(page).getByRole('rowgroup').nth(1).getByRole('row');

test.describe('Default', () => {
    const NOW = Date.now();

    test.beforeEach(async ({ page, analyticsEvents }) => {
        await page.clock.setFixedTime(NOW);
        const reportsRequest = page.waitForRequest(request => new URL(request.url()).pathname.endsWith('/reports'));
        await goToStory(page, { id: STORY_ID });
        const url = new URL((await reportsRequest).url());
        expect(url.pathname).toContain(`/${encodeURIComponent(BALANCE_ACCOUNTS[0].accountKey)}/reports`);
        expect(url.searchParams.has('balanceAccountId')).toBe(false);
        await expectAnalyticsEvents(analyticsEvents, [['Landed on page', reportsOverviewAnalyticsEventProperties]]);
    });

    test.describe('Render', () => {
        test('should render the component title', async ({ page }) => {
            await expect(page.getByText('Reports', { exact: true })).toBeVisible();
        });

        test('should render table with correct columns', async ({ page }) => {
            const dataGrid = getReportsDataGrid(page);

            await expect(dataGrid.getByRole('columnheader', { name: 'Date', exact: true })).toBeVisible();
            await expect(dataGrid.getByRole('columnheader', { name: 'Report', exact: true })).toBeVisible();
            await expect(dataGrid.getByRole('columnheader', { name: 'File', exact: true })).toBeVisible();
            await expect(dataGrid.getByRole('columnheader')).toHaveCount(3);
        });

        test('should render report rows', async ({ page }) => {
            await expect(getReportRows(page)).toHaveCount(REPORTS_PER_PAGE);
        });

        test('should render a secondary download button in the File column of each row', async ({ page }) => {
            const rows = getReportRows(page);
            const downloadButtons = rows.getByRole('gridcell').getByRole('button', { name: 'Download report', exact: true });
            await expect(downloadButtons).toHaveCount(REPORTS_PER_PAGE);
            await expect(rows.first().getByRole('gridcell').nth(2).getByRole('button', { name: 'Download report', exact: true })).toBeVisible();
            await expect(downloadButtons.first()).toHaveClass(/b-button--secondary/);
        });

        test('should keep the File column and download buttons in small containers', async ({ page }) => {
            await page.setViewportSize({ width: 479, height: 800 });

            const dataGrid = getReportsDataGrid(page);
            await expect(dataGrid.getByRole('columnheader', { name: 'File', exact: true })).toBeVisible();
            await expect(dataGrid.getByRole('columnheader')).toHaveCount(2);
            await expect(getReportRows(page).getByRole('gridcell').getByRole('button', { name: 'Download report', exact: true })).toHaveCount(
                REPORTS_PER_PAGE
            );
        });

        test('should render pagination controls', async ({ page }) => {
            const pagination = page.getByRole('navigation', { name: /Pagination/i });

            await expect(pagination.getByText('items')).toBeVisible();
            await expect(pagination.getByRole('combobox', { name: /Items/i, disabled: false, expanded: false })).toBeVisible();
            await expect(pagination.getByRole('button', { name: /Previous page/i, disabled: true })).toBeVisible();
            await expect(pagination.getByRole('button', { name: /Next page/i, disabled: false })).toBeVisible();
        });

        test('should only offer the supported page limits', async ({ page }) => {
            const pagination = page.getByRole('navigation', { name: /Pagination/i });

            await pagination.getByRole('combobox', { name: /Items/i }).click();
            await expect(page.getByRole('listbox').getByRole('option')).toHaveText([/^10(?!\d)/, /^20(?!\d)/, /^30(?!\d)/, /^40(?!\d)/, /^50(?!\d)/]);
        });

        test('should apply the pagination config', async ({ page }) => {
            await goToStory(page, { id: STORY_ID, args: { 'pagination.defaultLimit': '20', 'pagination.disableLimitSelection': '!true' } });

            await expect(getReportRows(page)).toHaveCount(20);
            await expect(page.getByRole('navigation', { name: /Pagination/i }).getByRole('combobox', { name: /Items/i })).toHaveCount(0);
        });

        test('should disable downloading in desktop and small containers', async ({ page }) => {
            await goToStory(page, { id: STORY_ID, args: { enforceDownloadDelay: 'true' } });

            const downloadButtonsDisabled = page.getByRole('button', { name: /^Download/, disabled: true });
            const downloadButtons = page.getByRole('button', { name: /^Download/ });
            const firstDownloadButton = downloadButtons.first();

            const downloadFirstReport = async () => {
                await expect(downloadButtons).toHaveCount(REPORTS_PER_PAGE);
                await expect(downloadButtonsDisabled).toHaveCount(0);
                await expect(firstDownloadButton).toHaveAccessibleName('Download report');
                await expect(firstDownloadButton).toBeEnabled();

                await firstDownloadButton.click();
                await expect(firstDownloadButton).toBeDisabled();
                await expect(firstDownloadButton.getByTestId('loading-indicator')).toBeVisible();
                await expect(firstDownloadButton).toHaveAccessibleName('Download report');
                await expect(downloadButtonsDisabled).toHaveCount(REPORTS_PER_PAGE);
            };

            await downloadFirstReport();

            await expect(firstDownloadButton).toBeEnabled();
            await page.setViewportSize({ width: 479, height: 800 }); // and switch to smaller viewport container
            await downloadFirstReport();
        });

        test('should download a report using the selected balance account key', async ({ page }) => {
            await expect(getReportRows(page)).toHaveCount(REPORTS_PER_PAGE);
            const downloadRequest = page.waitForRequest(request => new URL(request.url()).pathname.endsWith('/reports/download'));
            const downloadEvent = page.waitForEvent('download');
            await page.getByRole('button', { name: 'Download report', exact: true }).first().click();
            const url = new URL((await downloadRequest).url());
            expect(url.pathname).toContain(`/${encodeURIComponent(BALANCE_ACCOUNTS[0].accountKey)}/reports/download`);
            expect(url.searchParams.has('balanceAccountId')).toBe(false);
            expect(url.searchParams.get('type')).toBe('payout');
            expect(url.searchParams.get('createdAt')).toBeTruthy();
            expect((await downloadEvent).suggestedFilename()).toMatch(/^balanceaccount_payout_report_\d{4}_\d{2}_\d{2}\.csv$/);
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

    testBalanceAccountFilter({ variant, getReportRows, reportsPerPage: REPORTS_PER_PAGE });
    testDateRangeFilter({ variant, now });

    test('should reset pagination when selecting another balance account', async ({ page }) => {
        await expectBalanceAccountPaginationReset({
            endpointPath: '/reports',
            page,
            variant,
            accountKeyForBalanceAccount: id => BALANCE_ACCOUNTS.find(account => account.id === id)?.accountKey,
        });
        await expect(getReportRows(page)).toHaveCount(REPORTS_PER_PAGE);
    });

    test('should download from the new account after changing the balance account filter', async ({ page }) => {
        await expect(getReportRows(page)).toHaveCount(REPORTS_PER_PAGE);
        const filter = new BalanceAccountFilter.Bento(page);
        await filter.selectFirstUnselected();
        await expect(filter.button).toHaveText(/S\. Hopper - (Secondary Account)?/);
        await expect(getReportRows(page)).toHaveCount(REPORTS_PER_PAGE);
        const downloadRequest = page.waitForRequest(request => new URL(request.url()).pathname.endsWith('/reports/download'));
        const downloadEvent = page.waitForEvent('download');
        await page.getByRole('button', { name: 'Download report', exact: true }).first().click();
        const url = new URL((await downloadRequest).url());
        expect(url.pathname).toContain(`/${encodeURIComponent(BALANCE_ACCOUNTS[1].accountKey)}/reports/download`);
        expect(url.searchParams.has('balanceAccountId')).toBe(false);
        expect((await downloadEvent).suggestedFilename()).toMatch(/^balanceaccount_payout_report_\d{4}_\d{2}_\d{2}\.csv$/);
    });
});
