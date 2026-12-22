/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/preact';
import type { IPayoutDetails } from '@integration-components/types';
import DataOverviewDetails from './DataOverviewDetails';

const getPayout = vi.fn();

vi.mock('@integration-components/core/preact', () => ({
    useConfigContext: () => ({ endpoints: { getPayout } }),
}));
vi.mock('@integration-components/hooks-preact', async importOriginal => ({
    ...(await importOriginal<typeof import('@integration-components/hooks-preact')>()),
    useBalanceAccounts: () => ({ balanceAccounts: [] }),
}));
vi.mock('@integration-components/ui-components-preact/Modal/Modal', () => ({ useModalContext: () => ({ withinModal: false }) }));
vi.mock('@integration-components/ui-components-preact/Header', () => ({ Header: () => null }));
const renderedCurrencies: (string | undefined)[] = [];

vi.mock('../../PayoutDetails/components/PayoutData', () => ({
    PayoutData: ({ payout }: { payout: IPayoutDetails }) => {
        renderedCurrencies.push(payout.payout?.payoutAmount.currency);
        return <output>{payout.payout?.payoutAmount.currency}</output>;
    },
}));

const props = { type: 'payout', id: 'BA123', date: '2026-11-01T00:00:00Z' } as const;
const payoutDetails = (currency: string): IPayoutDetails => ({
    payout: {
        createdAt: props.date,
        adjustmentAmount: { value: 0, currency },
        fundsCapturedAmount: { value: 1000, currency },
        payoutAmount: { value: 1000, currency },
        unpaidAmount: { value: 0, currency },
    },
});

describe('payout details currency selection', () => {
    beforeEach(() => getPayout.mockReset().mockResolvedValue(payoutDetails('EUR')));

    test('sends the selected currency to the endpoint', async () => {
        render(<DataOverviewDetails {...props} {...{ currencyCode: 'EUR' }} />);
        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('EUR'));
        expect(getPayout).toHaveBeenCalledExactlyOnceWith(
            { signal: expect.any(AbortSignal) },
            { query: { balanceAccountId: props.id, createdAt: props.date, currencyCode: 'EUR' } }
        );
    });

    [undefined, ''].forEach(currencyCode => {
        test(`omits currencyCode when it is ${String(currencyCode)}`, async () => {
            render(<DataOverviewDetails {...props} {...{ currencyCode }} />);
            await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('EUR'));
            expect(getPayout.mock.calls[0]?.[1]).toEqual({ query: { balanceAccountId: props.id, createdAt: props.date } });
        });
    });

    test('aborts the previous request and ignores its response when only currency changes', async () => {
        let resolvePrevious!: (value: IPayoutDetails) => void;
        getPayout.mockImplementationOnce(() => new Promise<IPayoutDetails>(resolve => (resolvePrevious = resolve)));
        const { rerender } = render(<DataOverviewDetails {...props} {...{ currencyCode: 'EUR' }} />);
        await waitFor(() => expect(getPayout).toHaveBeenCalledTimes(1));
        const previousSignal = getPayout.mock.calls[0]![0].signal as AbortSignal;
        getPayout.mockResolvedValueOnce(payoutDetails('USD'));
        rerender(<DataOverviewDetails {...props} {...{ currencyCode: 'USD' }} />);
        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('USD'));
        expect(previousSignal?.aborted).toBe(true);
        expect(getPayout.mock.calls[1]?.[1]).toEqual({ query: { balanceAccountId: props.id, createdAt: props.date, currencyCode: 'USD' } });
        await act(async () => resolvePrevious(payoutDetails('EUR')));
        expect(screen.getByRole('status')).toHaveTextContent('USD');
    });

    test('clears loaded details and refetches when currency is removed', async () => {
        const { rerender } = render(<DataOverviewDetails {...props} {...{ currencyCode: 'EUR' }} />);
        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('EUR'));
        getPayout.mockImplementationOnce(() => new Promise(() => {}));
        rerender(<DataOverviewDetails {...props} />);
        await waitFor(() => expect(getPayout).toHaveBeenCalledTimes(2));
        expect(screen.queryByRole('status')).toBeNull();
        expect(getPayout.mock.calls[1]?.[1]).toEqual({ query: { balanceAccountId: props.id, createdAt: props.date } });
    });

    test('never renders the previous details after props change', async () => {
        const { rerender } = render(<DataOverviewDetails {...props} {...{ currencyCode: 'EUR' }} />);
        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('EUR'));
        renderedCurrencies.length = 0;
        getPayout.mockImplementationOnce(() => new Promise(() => {}));
        rerender(<DataOverviewDetails {...props} {...{ currencyCode: 'USD' }} />);
        await waitFor(() => expect(getPayout).toHaveBeenCalledTimes(2));
        expect(renderedCurrencies).toEqual([]);
    });
});
