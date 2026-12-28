import { getResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { API_ENVIRONMENTS, API_VERSION } from '@integration-components/core';
import { BALANCE_ACCOUNTS } from '@integration-components/testing/fixtures';
import { reportsOverview } from './index';

vi.mock('../publish/src', () => ({}));

it('downloads a CSV for the selected account and report date without a Storybook server', async () => {
    const handlers = await reportsOverview.default.loadHandlers();
    const base = `${API_ENVIRONMENTS.test}${API_VERSION}/reports`;
    const params = new URLSearchParams({ balanceAccountId: BALANCE_ACCOUNTS[0].id });
    const list = await getResponse(handlers, new Request(`${base}?${params}`));
    const [report] = (await list!.json()).data;
    params.set('createdAt', report.createdAt);
    params.set('type', report.type);
    const response = await getResponse(handlers, new Request(`${base}/download?${params}`));
    expect(response?.headers.get('Content-Type')).toBe('text/csv');
    expect(await response?.text()).toContain(`${BALANCE_ACCOUNTS[0].id},${report.createdAt},payout`);
});
