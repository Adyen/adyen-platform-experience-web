import { describe, expect, test, vi } from 'vitest';
import { AuthSession } from '@integration-components/core';
import { EMPTY_OBJECT } from '@integration-components/utils';
import { ICapitalState } from '@integration-components/types';
import { SESSION_ACCOUNT_HOLDER } from '@integration-components/testing/fixtures';
import localSupportedRegions from '../../config/supportedRegions.json';
import {
    CAPITAL_STATE_ACTIVE,
    CAPITAL_STATE_FIRST_TIME_ELIGIBLE_LOAN,
    CAPITAL_STATE_GRANTS_LOAN,
    CAPITAL_STATE_INELIGIBLE,
    CAPITAL_STATE_RENEWABLE_LOAN,
    CAPITAL_STATE_UNSUPPORTED_REGION,
} from '../../../../mocks/mock-data';
import { ExternalCapitalState, getExternalCapitalState } from './externalState';

const createSession = (response: ICapitalState | undefined, shouldReject = false) => {
    const endpoint = shouldReject ? vi.fn().mockRejectedValue(new Error('Request failed')) : vi.fn().mockResolvedValue(response);
    return {
        endpoint,
        session: {
            context: {
                accounts: [{ accountType: 'BalanceAccount', accountKey: 'unselected-balance-key' }, SESSION_ACCOUNT_HOLDER],
                endpoints: { getCapitalState: endpoint },
                isExpired: false,
                refreshing: false,
            },
            refresh: vi.fn(),
            subscribe: vi.fn((callback: (value: unknown) => void) => {
                callback({});
                return vi.fn();
            }),
        } as unknown as AuthSession,
    };
};

describe('getExternalCapitalState', () => {
    const expectCapitalState = async (response: ICapitalState, expectedState: Awaited<Partial<ExternalCapitalState>>) => {
        const { endpoint, session } = createSession(response);
        const getCdnConfig = vi.fn().mockResolvedValue(localSupportedRegions);

        await expect(getExternalCapitalState(session, getCdnConfig)).resolves.toMatchObject(expectedState);
        expect(endpoint).toHaveBeenCalledWith(EMPTY_OBJECT, { path: { accountKey: SESSION_ACCOUNT_HOLDER.accountKey } });
        expect(getCdnConfig).toHaveBeenCalledWith({
            subFolder: 'capital',
            name: 'supportedRegions',
            fallback: localSupportedRegions,
        });
    };

    test('indicates is the state is available', async () => {
        const { session } = createSession(undefined, true);
        await expect(getExternalCapitalState(session)).resolves.toEqual({ isAvailable: false });
        await expectCapitalState(CAPITAL_STATE_GRANTS_LOAN, {
            isRegionSupported: true,
        });
    });

    test('does not fetch without a session account key', async () => {
        const { endpoint, session } = createSession(CAPITAL_STATE_ACTIVE);
        Object.assign(session.context, { accounts: undefined });
        await expect(getExternalCapitalState(session)).resolves.toEqual({ isAvailable: false });
        expect(endpoint).not.toHaveBeenCalled();
    });

    test('uses the balance account key for a balance-account session', async () => {
        const { endpoint, session } = createSession(CAPITAL_STATE_ACTIVE);
        Object.assign(session.context, { accounts: [{ accountType: 'BalanceAccount', accountKey: 'session-balance-key' }] });
        await getExternalCapitalState(session);
        expect(endpoint).toHaveBeenCalledWith(EMPTY_OBJECT, { path: { accountKey: 'session-balance-key' } });
    });

    test('indicates if the region is supported', async () => {
        await expectCapitalState(CAPITAL_STATE_UNSUPPORTED_REGION, {
            isRegionSupported: false,
        });
        await expectCapitalState(CAPITAL_STATE_GRANTS_LOAN, {
            isRegionSupported: true,
        });
    });

    test('indicates if there is an available offer and if so returns the currency, min and max offer amount', async () => {
        await expectCapitalState(CAPITAL_STATE_INELIGIBLE, {
            dynamicOfferConfig: undefined,
        });
        await expectCapitalState(CAPITAL_STATE_FIRST_TIME_ELIGIBLE_LOAN, {
            dynamicOfferConfig: { minAmount: 100000, maxAmount: 2500000, currency: 'EUR' },
        });
    });

    test('indicates if there are grants', async () => {
        await expectCapitalState(CAPITAL_STATE_FIRST_TIME_ELIGIBLE_LOAN, {
            hasCapital: false,
        });
        await expectCapitalState(CAPITAL_STATE_ACTIVE, {
            hasCapital: true,
        });
    });

    test('indicates if early renewal is available', async () => {
        await expectCapitalState(CAPITAL_STATE_ACTIVE, {
            hasRenewableCapital: false,
        });
        await expectCapitalState(CAPITAL_STATE_RENEWABLE_LOAN, {
            hasRenewableCapital: true,
        });
    });
});
