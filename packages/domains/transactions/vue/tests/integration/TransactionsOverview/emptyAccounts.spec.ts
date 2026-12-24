import { test, expect } from '@playwright/test';
import { goToStory, setTime } from '@integration-components/testing/playwright/utils';

const STORY_ID = 'mocked-transactions-transactions-overview--empty-accounts';

test.describe('Empty accounts', () => {
    let accountDependentRequests: string[];

    test.beforeEach(async ({ page }) => {
        accountDependentRequests = [];
        page.on('request', request => {
            if (!['fetch', 'xhr'].includes(request.resourceType())) return;
            const { pathname } = new URL(request.url());
            if (/\/(balanceAccounts|balances|transactions)(\/|$)/.test(pathname)) accountDependentRequests.push(pathname);
        });
        await setTime(page);
        await goToStory(page, { id: STORY_ID });
    });

    test('shows the unavailable error without sending account-dependent requests', async ({ page }) => {
        const errorMessage = page.getByText("We couldn't load the transactions overview.");
        await Promise.all([
            expect(page.getByText('Something went wrong.', { exact: true })).toBeVisible(),
            expect(errorMessage).toContainText("We couldn't load the transactions overview."),
            expect(errorMessage).toContainText('Contact support for help.'),
            expect(page.getByRole('grid')).toHaveCount(0),
            expect(page.getByRole('button', { name: 'Export', exact: true })).toHaveCount(0),
            expect(page.locator('[aria-busy="true"]')).toHaveCount(0),
        ]);
        expect(accountDependentRequests).toEqual([]);
    });
});
