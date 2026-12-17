import { test, expect, type Request } from '@playwright/test';
import { SESSION_ACCOUNT_HOLDER } from '@integration-components/testing/fixtures';
import { getComponentRoot, goToStory } from '@integration-components/testing/playwright/utils';
import { expectToldState, recordRequests } from '../shared/utils';

const STORY_ID = 'mocked-cashout-cashout-overview--state-without-restrictions';

let stateRequests: Request[];
let balanceAccountRequests: Request[];

test.beforeEach(async ({ page }) => {
    stateRequests = recordRequests(page, '/cashout/state');
    balanceAccountRequests = recordRequests(page, '/balanceAccounts');
    await goToStory(page, { id: STORY_ID });
});

test.describe('CashOut Overview - State - Without restrictions', () => {
    test('should ask cashout-ui once for the state of the account holder of the session', async ({ page }) => {
        await expectToldState(page, { isAvailable: true, restrictions: [] });

        await Promise.all([
            expect
                .poll(() => stateRequests.map(request => new URL(request.url())).map(({ host, pathname }) => `${host}${pathname}`))
                .toEqual([`cashout-ui-test.adyen.com/cashout-ui/api/v1/${SESSION_ACCOUNT_HOLDER.accountKey}/cashout/state`]),
            expect
                .poll(() => balanceAccountRequests.map(request => new URL(request.url())).map(({ host, pathname }) => `${host}${pathname}`))
                .toEqual([
                    `platform-components-external-test.adyen.com/platform-components-external/api/v1/${SESSION_ACCOUNT_HOLDER.accountKey}/balanceAccounts`,
                ]),
        ]);
    });

    test('should tell the component is available without restrictions, so the platform shows it', async ({ page }) => {
        await Promise.all([
            expectToldState(page, { isAvailable: true, restrictions: [] }),
            expect(getComponentRoot(page).getByRole('button', { name: 'Start instant CashOut' })).toBeEnabled(),
        ]);
    });
});
