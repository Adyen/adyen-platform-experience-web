import { getResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { BALANCE_ACCOUNTS } from '@integration-components/testing/fixtures';
import { CASH_OUT_UI_BASE_URL } from '@integration-components/testing/msw';
import { cashOutRequest } from './index';

vi.mock('../publish/src', () => ({}));

it('checks the quoted fee and deducts a successful request only in this session', async () => {
    const handlers = await cashOutRequest.default.loadHandlers();
    const base = `${CASH_OUT_UI_BASE_URL.replace('{version}', 'v1')}/BalanceAccount.${BALANCE_ACCOUNTS[0].id}/cashout`;
    const eligibility = new Request(`${base}/eligibility`);
    const initial = await (await getResponse(handlers, eligibility))!.json();
    const quote = await getResponse(handlers, new Request(`${base}/fees?amount=10000&currency=USD`));
    const { fee } = await quote!.json();
    expect(fee).toEqual({ currency: 'USD', value: 200 });
    const instruct = (expectedFee: number) => {
        const counterparty = {
            transferInstrumentId: initial.transferInstruments.find((item: { eligible: boolean }) => item.eligible).transferInstrumentId,
        };
        const body = JSON.stringify({ amount: 10000, currency: 'USD', expectedFee, counterparty });
        return getResponse(handlers, new Request(base, { method: 'POST', body }));
    };
    expect((await instruct(0))?.ok).toBe(false);
    expect((await instruct(fee.value))?.ok).toBe(true);
    const after = await getResponse(handlers, eligibility);
    expect((await after!.json()).availableForCashOutBalance.value).toBe(initial.availableForCashOutBalance.value - 10000);
    const reset = await getResponse(await cashOutRequest.default.loadHandlers(), eligibility);
    expect(await reset!.json()).toEqual(initial);
});
