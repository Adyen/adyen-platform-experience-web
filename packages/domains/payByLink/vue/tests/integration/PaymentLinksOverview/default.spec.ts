import { test, expect } from '@integration-components/testing/fixtures/eventDispatcher/events';
import type { Request } from '@playwright/test';
import { SESSION_ACCOUNT_HOLDER } from '@integration-components/testing/fixtures';
import { expectAnalyticsEvents, expectPaginationReset, goToStory, updateStoryArgs } from '@integration-components/testing/playwright/utils';
import { applyTextFilter, goToTab, openCreatePaymentLinkModal, openSettingsModal } from '../../../../fixtures/integration/utils';
import { DEFAULT_STORY_ID, INVALID_PAYMENT_LINK_ID, MERCHANT_REFERENCE, PAYMENT_LINK_ID } from '../../../../fixtures/constants/PaymentLinksOverview';
import {
    paymentLinkCreationAnalyticsEventProperties,
    paymentLinkDetailsAnalyticsEventProperties,
    paymentLinkSettingsAnalyticsEventProperties,
    paymentLinksOverviewAnalyticsEventProperties,
} from '../../../../fixtures/constants/analytics';

test.describe('Payment Links Overview', () => {
    let requestPaths: string[];
    test.beforeEach(async ({ page, analyticsEvents }) => {
        requestPaths = [];
        page.on('request', request => requestPaths.push(new URL(request.url()).pathname));
        await goToStory(page, { id: DEFAULT_STORY_ID });
        await expectAnalyticsEvents(analyticsEvents, [['Landed on page', paymentLinksOverviewAnalyticsEventProperties]]);
    });

    test('should scope stores, filters, and payment links to the session account', async () => {
        await Promise.all(
            ['stores', 'filters', 'paymentLinks'].map(endpoint =>
                expect
                    .poll(() => requestPaths.some(path => path.endsWith(`/v1/${SESSION_ACCOUNT_HOLDER.accountKey}/paybylink/${endpoint}`)))
                    .toBe(true)
            )
        );
    });

    test.describe('Payment Links Overview - Validations', () => {
        test('should display empty list message (not an error) when filtering by paymentLinkId with invalid characters', async ({ page }) => {
            await expect(page.getByText('Payment links')).toBeVisible();

            await applyTextFilter(page, 'Payment Link ID', INVALID_PAYMENT_LINK_ID);

            await expect(page.getByText('No links to display')).toBeVisible();
        });
    });

    test.describe('Payment Links Overview - Default Flow', () => {
        test('should display list with correct initial state - first row has Active status', async ({ page }) => {
            await expect(page.getByText('Payment links')).toBeVisible();

            const grid = page.getByRole('grid');
            await expect(grid).toBeVisible();

            const rows = grid.getByRole('rowgroup').nth(1).getByRole('row');
            await expect(rows.first().getByText('Active', { exact: true })).toBeVisible();
        });

        test('should switch to Inactive tab and display first row with Completed status', async ({ page }) => {
            await expect(page.getByText('Payment links')).toBeVisible();

            await goToTab(page, 'Inactive');

            const grid = page.getByRole('grid');
            const rows = grid.getByRole('rowgroup').nth(1).getByRole('row');
            await expect(rows.first().getByText('Completed', { exact: true })).toBeVisible();
        });

        test('should display Active and Inactive tabs', async ({ page }) => {
            await expect(page.getByRole('tab', { name: 'Active', exact: true })).toBeVisible();
            await expect(page.getByRole('tab', { name: 'Inactive', exact: true })).toBeVisible();
            await expect(page.getByRole('tab', { name: 'Active', exact: true })).toHaveAttribute('aria-selected', 'true');
        });

        test('should display all filter options', async ({ page }) => {
            await expect(page.getByRole('button', { name: /^Creation date/ })).toBeVisible();
            await expect(page.getByRole('button', { name: 'Type' })).toBeVisible();
            await expect(page.getByRole('button', { name: 'Status' })).toBeVisible();
            await expect(page.getByRole('button', { name: 'Merchant reference' })).toBeVisible();
            await expect(page.getByRole('button', { name: 'Payment Link ID' })).toBeVisible();
        });

        test('should only show Clear all while a link type or status is selected', async ({ page }) => {
            const clearAll = page.getByRole('button', { name: 'Clear all', exact: true });
            await expect(page.getByRole('button', { name: 'Status', exact: true })).toBeVisible();
            await expect(clearAll).toHaveCount(0);

            for (const { filter, option } of [
                { filter: 'Type', option: 'Single use' },
                { filter: 'Status', option: 'Payment pending' },
            ]) {
                await page.getByRole('button', { name: filter, exact: true }).click();
                const filterDialog = page.getByRole('dialog');
                await filterDialog.getByRole('checkbox', { name: option, exact: true }).click();
                await filterDialog.getByRole('button', { name: 'Apply', exact: true }).click();
                await expect(filterDialog).toHaveCount(0);

                await expect(clearAll).toBeVisible();
                await clearAll.click();
                await expect(clearAll).toHaveCount(0);
            }
        });

        test('should render Stores before the other filters when stores load', async ({ page }) => {
            const filterButtons = page.getByRole('button', {
                name: /^(?:Stores|Creation date|Type|Status|Merchant reference|Payment Link ID)/,
            });

            await expect(filterButtons.first()).toHaveText('Stores');
            await expect(filterButtons.nth(1)).toHaveText('Creation date:Last 30 days');
        });

        test('should display Create Payment Link and Settings buttons', async ({ page }) => {
            await expect(page.getByRole('button', { name: 'Create payment link' })).toBeVisible();
            await expect(page.getByRole('button', { name: /settings/i })).toBeVisible();
        });

        test('should open Create Payment Link modal when clicking the create button', async ({ page, analyticsEvents }) => {
            const dialog = await openCreatePaymentLinkModal(page);

            await Promise.all([
                expect(dialog).toHaveAccessibleName('New payment link'),
                expect(dialog.locator('.b-modal-page__title')).toHaveText('New payment link'),
                expect(dialog.getByText('New payment link', { exact: true })).toHaveCount(1),
            ]);
            await expect(dialog.getByTestId('form-field-store')).toBeVisible();
            await expectAnalyticsEvents(analyticsEvents, [['Landed on page', paymentLinkCreationAnalyticsEventProperties]]);
        });

        test('should open Settings modal when clicking the settings button', async ({ page, analyticsEvents }) => {
            const dialog = await openSettingsModal(page);

            await Promise.all([
                expect(dialog).toHaveAccessibleName('Settings'),
                expect(dialog.locator('.b-modal-page__title')).toHaveText('Settings'),
                expect(dialog.getByText('Settings', { exact: true })).toHaveCount(1),
            ]);
            await expectAnalyticsEvents(analyticsEvents, [['Landed on page', paymentLinkSettingsAnalyticsEventProperties]]);
        });

        test('should keep the settings title in the modal header on mobile', async ({ page }) => {
            await page.setViewportSize({ width: 375, height: 800 });
            const dialog = await openSettingsModal(page);

            await dialog.getByRole('navigation', { name: 'Settings' }).getByRole('button', { name: 'Theme' }).click();

            await Promise.all([
                expect(dialog.locator('.b-modal-page__title')).toHaveText('Settings'),
                expect(dialog.getByText('Settings', { exact: true })).toHaveCount(1),
                expect(dialog.getByRole('textbox', { name: 'Brand name' })).toBeVisible(),
            ]);
        });

        test('should update the modal title when navigating to terms settings and back', async ({ page }) => {
            const dialog = await openCreatePaymentLinkModal(page);
            const storeSelect = dialog.getByTestId('form-field-store').getByRole('combobox');
            await storeSelect.click();
            await page.getByRole('option', { name: 'AM001' }).click();
            await dialog.getByRole('button', { name: 'Set up Terms and Conditions' }).click();

            await Promise.all([
                expect(dialog).toHaveAccessibleName('Settings'),
                expect(dialog.locator('.b-modal-page__title')).toHaveText('Settings'),
                expect(dialog.getByText('Settings', { exact: true })).toHaveCount(1),
                expect(dialog.getByRole('textbox', { name: 'Your terms and conditions URL' })).toBeVisible(),
            ]);

            await dialog.getByRole('button', { name: 'Go back', exact: true }).click();

            await Promise.all([
                expect(dialog).toHaveAccessibleName('New payment link'),
                expect(dialog.locator('.b-modal-page__title')).toHaveText('New payment link'),
                expect(storeSelect).toHaveText('Main Store - Amsterdam'),
            ]);
        });

        test('should display payment link grid with expected columns', async ({ page }) => {
            const grid = page.getByRole('grid');
            await expect(grid).toBeVisible();

            await expect(grid.getByRole('columnheader', { name: /reference/i })).toBeVisible();
            await expect(grid.getByRole('columnheader', { name: /amount/i })).toBeVisible();
            await expect(grid.getByRole('columnheader', { name: /status/i })).toBeVisible();
        });

        test('should fill the available horizontal width in wide containers', async ({ page }) => {
            await page.setViewportSize({ width: 2560, height: 900 });

            const grid = page.getByRole('grid');
            await expect(grid.getByRole('columnheader')).toHaveCount(10);
            await expect(grid.getByRole('rowgroup').nth(1).getByRole('row')).toHaveCount(10);

            for (const width of [2560, 1600, 2560]) {
                await page.setViewportSize({ width, height: 900 });

                await expect
                    .poll(async () => {
                        const gridBounds = await grid.boundingBox();
                        const lastHeaderBounds = await grid.getByRole('columnheader').last().boundingBox();
                        const lastCellBounds = await grid
                            .getByRole('rowgroup')
                            .nth(1)
                            .getByRole('row')
                            .first()
                            .getByRole('gridcell')
                            .last()
                            .boundingBox();
                        if (!gridBounds || !lastHeaderBounds || !lastCellBounds) return Infinity;

                        const rightEdge = gridBounds.x + gridBounds.width;
                        return Math.max(
                            Math.abs(rightEdge - lastHeaderBounds.x - lastHeaderBounds.width),
                            Math.abs(rightEdge - lastCellBounds.x - lastCellBounds.width)
                        );
                    })
                    .toBeLessThanOrEqual(2);
            }
        });

        test('should display the two-column layout in small containers', async ({ page }) => {
            await page.setViewportSize({ width: 480, height: 800 });

            const grid = page.getByRole('grid');
            await expect(grid.getByRole('columnheader')).toHaveCount(2);
            await expect(grid.getByRole('columnheader', { name: 'Payment link ID', exact: true })).toBeVisible();
            await expect(grid.getByRole('columnheader', { name: 'Amount', exact: true })).toBeVisible();
        });

        test('should display multiple rows in the payment links grid', async ({ page }) => {
            const grid = page.getByRole('grid');
            const rows = grid.getByRole('rowgroup').nth(1).getByRole('row');
            await expect(rows).toHaveCount(10);
        });

        test('should display payment link details when a row is clicked', async ({ page, analyticsEvents }) => {
            const grid = page.getByRole('grid');
            const firstRow = grid.getByRole('rowgroup').nth(1).getByRole('row').first();

            await firstRow.click();

            const detailsModal = page.getByRole('dialog', { name: 'Payment link details' });
            await expect(detailsModal.locator('.b-modal-page__title')).toHaveText('Payment link details');
            await expect(detailsModal.getByText('Payment link details', { exact: true })).toHaveCount(1);
            await expect(detailsModal.getByText('Payment link ID')).toBeVisible();
            await expect(detailsModal.getByText(PAYMENT_LINK_ID)).toBeVisible();
            await expect(detailsModal.getByRole('tab', { name: 'Link information' })).toBeVisible();
            await expect(detailsModal.getByRole('button', { name: 'Expire now' })).toBeVisible();

            await expectAnalyticsEvents(analyticsEvents, [['Landed on page', paymentLinkDetailsAnalyticsEventProperties]]);
        });

        test('should keep the expiration success title in the content and restore the modal header for details', async ({ page }) => {
            await page.getByRole('grid').getByRole('rowgroup').nth(1).getByRole('row').first().click();
            const dialog = page.getByRole('dialog');

            await dialog.getByRole('button', { name: 'Expire now' }).click();
            await dialog.getByRole('button', { name: 'Expire link' }).click();

            await Promise.all([
                expect(dialog.locator('.b-modal-page__title')).toBeEmpty(),
                expect(dialog.getByText('Link has been deactivated', { exact: true })).toBeVisible(),
                expect(dialog.getByText('Link has been deactivated', { exact: true })).toHaveCount(1),
            ]);

            await dialog.getByRole('button', { name: 'Show details' }).click();

            await Promise.all([
                expect(dialog).toHaveAccessibleName('Payment link details'),
                expect(dialog.locator('.b-modal-page__title')).toHaveText('Payment link details'),
                expect(dialog.getByText('Expired', { exact: true })).toBeVisible(),
            ]);
        });

        test('should display the expiration title in the modal header and restore the details title when going back', async ({ page }) => {
            const grid = page.getByRole('grid');
            await grid.getByRole('rowgroup').nth(1).getByRole('row').first().click();

            const detailsModal = page.getByRole('dialog', { name: 'Payment link details' });
            await detailsModal.getByRole('button', { name: 'Expire now' }).click();

            const expirationModal = page.getByRole('dialog', { name: 'Expire this link', exact: true });
            await Promise.all([
                expect(expirationModal.locator('.b-modal-page__title')).toHaveText('Expire this link'),
                expect(expirationModal.getByText('Expire this link', { exact: true })).toBeVisible(),
                expect(expirationModal.getByText('Expire this link', { exact: true })).toHaveCount(1),
            ]);
            await expirationModal.getByRole('button', { name: 'Go back', exact: true }).click();

            await expect(detailsModal).toBeVisible();
            await expect(detailsModal.locator('.b-modal-page__title')).toHaveText('Payment link details');
            await expect(detailsModal.getByText('Expire this link', { exact: true })).toHaveCount(0);
            await expect(detailsModal.getByRole('button', { name: 'Expire now' })).toBeVisible();
        });

        test('should refresh the current-day date range after expiring a payment link', async ({ page }) => {
            const grid = page.getByRole('grid');
            const firstRow = grid.getByRole('rowgroup').nth(1).getByRole('row').first();
            await firstRow.click();

            const detailsModal = page.getByRole('dialog');
            await detailsModal.getByRole('button', { name: 'Expire now' }).click();
            const expirationModal = page.getByRole('dialog', { name: 'Expire this link', exact: true });
            await expirationModal.getByRole('button', { name: 'Expire link' }).click();
            await expect(detailsModal.getByText('Link has been deactivated')).toBeVisible();
            await expect(detailsModal.getByText('Expire this link', { exact: true })).toHaveCount(0);

            const refreshRequest = page.waitForRequest(request => {
                const url = new URL(request.url());
                return request.method() === 'GET' && url.pathname.endsWith('/paybylink/paymentLinks') && url.searchParams.has('createdUntil');
            });
            const refreshStartedAt = Date.now();

            await detailsModal.getByRole('button', { name: 'Close', exact: true }).click();

            const createdUntil = new URL((await refreshRequest).url()).searchParams.get('createdUntil');
            expect(createdUntil).not.toBeNull();
            expect(Math.abs(new Date(createdUntil!).getTime() - refreshStartedAt)).toBeLessThan(10_000);
        });

        test('should filter by Link Type', async ({ page }) => {
            await page.getByRole('button', { name: 'Type' }).click();

            const filterDialog = page.getByRole('dialog');
            await filterDialog.getByRole('checkbox', { name: 'Single use', exact: true, checked: false }).click();
            await filterDialog.getByRole('button', { name: 'Apply', exact: true, disabled: false }).click();
            await expect(filterDialog).toBeHidden();

            const grid = page.getByRole('grid');
            const rows = grid.getByRole('rowgroup').nth(1).getByRole('row');
            await expect.poll(async () => rows.count()).toBeGreaterThan(0);
            const rowCount = await rows.count();

            for (let i = 0; i < rowCount; i++) {
                await expect(rows.nth(i).getByText('Single use', { exact: true })).toBeVisible();
            }
        });

        test('should filter by Status', async ({ page }) => {
            await page.getByRole('button', { name: 'Status' }).click();

            const filterDialog = page.getByRole('dialog');
            await filterDialog.getByRole('checkbox', { name: 'Payment pending', exact: true, checked: false }).click();
            await filterDialog.getByRole('button', { name: 'Apply', exact: true, disabled: false }).click();
            await expect(filterDialog).toBeHidden();

            const grid = page.getByRole('grid');
            const rows = grid.getByRole('rowgroup').nth(1).getByRole('row');
            await expect.poll(async () => rows.count()).toBeGreaterThan(0);
            const rowCount = await rows.count();

            for (let i = 0; i < rowCount; i++) {
                await expect(rows.nth(i).getByText('Payment pending', { exact: true })).toBeVisible();
            }
        });

        test('should filter by Merchant Reference text', async ({ page }) => {
            await applyTextFilter(page, 'Merchant reference', MERCHANT_REFERENCE);

            const grid = page.getByRole('grid');
            const rows = grid.getByRole('rowgroup').nth(1).getByRole('row');
            await expect(rows).toHaveCount(1);
            await expect(rows.first().getByText(MERCHANT_REFERENCE)).toBeVisible();
        });

        test('should filter by Payment Link ID', async ({ page }) => {
            await applyTextFilter(page, 'Payment Link ID', PAYMENT_LINK_ID);

            const grid = page.getByRole('grid');
            const rows = grid.getByRole('rowgroup').nth(1).getByRole('row');
            await expect(rows).toHaveCount(1);
            await expect(rows.first().getByText(PAYMENT_LINK_ID)).toBeVisible();
        });

        test('should reset pagination without sending private store state', async ({ page }) => {
            const storeId = 'STORE_NY_001';
            const paymentLinkRequests: URL[] = [];

            const collectPaymentLinkRequests = (request: Request) => {
                const url = new URL(request.url());
                if (url.pathname.endsWith('/paymentLinks')) paymentLinkRequests.push(url);
            };

            page.on('request', collectPaymentLinkRequests);

            try {
                await expectPaginationReset({
                    endpointPath: '/paymentLinks',
                    isFilterRequest: (request, expectedStoreId) => {
                        const url = new URL(request.url());
                        return url.searchParams.get('storeIds') === expectedStoreId && !url.searchParams.has('_storeIds');
                    },
                    page,
                    triggerFilterChange: async () => {
                        await updateStoryArgs(page, DEFAULT_STORY_ID, { storeIds: storeId });
                        return storeId;
                    },
                });
            } finally {
                page.off('request', collectPaymentLinkRequests);
            }

            const storeRequests = paymentLinkRequests.filter(url => url.searchParams.get('storeIds') === storeId);
            expect(storeRequests.length).toBeGreaterThan(0);

            storeRequests.forEach(url => {
                expect(url.searchParams.has('_storeIds')).toBe(false);
            });
        });
    });
});
