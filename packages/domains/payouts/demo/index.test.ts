import { getResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { API_ENVIRONMENTS, API_VERSION } from '@integration-components/core';
import { samplePayout } from './scenarios/default';
import { payoutDetails, payoutsOverview } from './index';

vi.mock('../publish/src', () => ({}));

it('matches the listed payout to its breakdown by account and timestamp', async () => {
    const base = `${API_ENVIRONMENTS.test}${API_VERSION}/payouts`;
    const params = new URLSearchParams({ balanceAccountId: samplePayout.id });
    const list = await getResponse(await payoutsOverview.default.loadHandlers(), new Request(`${base}?${params}`));
    params.set('createdAt', samplePayout.date);
    const details = await getResponse(await payoutDetails.default.loadHandlers(), new Request(`${base}/breakdown?${params}`));
    const { payout, amountBreakdowns } = await details!.json();
    expect(amountBreakdowns.fundsCapturedBreakdown.length).toBeGreaterThan(0);
    expect(await list?.json()).toMatchObject({ data: expect.arrayContaining([payout]) });
});
