import type { ICapitalState, IGrant, IMissingActionType, IOffer } from '@integration-components/types';
import { BALANCE_ACCOUNTS, getDate } from '@integration-components/testing/fixtures';
import { ACTIVE_LOAN, CAPITAL_STATE_FIRST_TIME_ELIGIBLE_LOAN, DYNAMIC_OFFER_CONFIG_LOAN, REPAYMENT_ACCOUNT_NL } from '../mock-data';
import { calculateSelectedOffer } from './utils/offerUtils';

const config = { ...DYNAMIC_OFFER_CONFIG_LOAN, maxAmount: { currency: 'EUR', value: 5000000 } };

function repayment(offer: IOffer, paid: number) {
    const principal = Math.round(offer.grantAmount.value * paid);
    const total = Math.round(offer.totalAmount.value * paid);
    const fees = total - principal;
    return {
        repaymentPeriodLeft: paid === 1 ? 0 : offer.expectedRepaymentPeriodDays,
        remainingGrantAmount: { ...offer.grantAmount, value: offer.grantAmount.value - principal },
        remainingFeesAmount: { ...offer.feesAmount, value: offer.feesAmount.value - fees },
        remainingTotalAmount: { ...offer.totalAmount, value: offer.totalAmount.value - total },
        repaidGrantAmount: { ...offer.grantAmount, value: principal },
        repaidFeesAmount: { ...offer.feesAmount, value: fees },
        repaidTotalAmount: { ...offer.totalAmount, value: total },
    };
}

function createGrant(offer: IOffer, paid: number, actions: IMissingActionType[]): IGrant {
    const pending = !!actions.length;
    return {
        ...offer,
        balanceAccountCode: BALANCE_ACCOUNTS[0].id,
        balanceAccountDescription: BALANCE_ACCOUNTS[0].description,
        status: pending ? 'Pending' : paid === 1 ? 'Repaid' : 'Active',
        missingActions: actions.map(type => ({ type })),
        offerExpiresAt: getDate(7),
        termEndsAt: getDate(offer.expectedRepaymentPeriodDays),
        ...repayment(offer, paid),
        transferInstruments: ACTIVE_LOAN.transferInstruments,
        unscheduledRepaymentAccounts: pending ? [] : [REPAYMENT_ACCOUNT_NL],
    };
}

export type RepaymentPart = 'half' | 'remaining';
export type Repay = (id: string, part: RepaymentPart) => boolean;

export function createLoanState(paid?: number) {
    const grants: IGrant[] = paid === undefined ? [] : [createGrant(calculateSelectedOffer('Loan', 2000000, 'EUR', 180)!, paid, [])];
    const offers = new Map<string, IOffer>();
    const complete = (type: IMissingActionType) => {
        const grant = grants.find(item => item.status === 'Pending');
        if (!grant) return;
        grant.missingActions = grant.missingActions?.filter(action => action.type !== type);
        if (!grant.missingActions?.length) {
            grant.status = 'Active';
            grant.unscheduledRepaymentAccounts = [REPAYMENT_ACCOUNT_NL];
        }
    };
    const repay: Repay = (id, part) => {
        const grant = grants.find(item => item.id === id && item.status === 'Active');
        if (!grant || part !== (grant.repaidTotalAmount.value === 0 ? 'half' : 'remaining')) return false;
        Object.assign(grant, repayment(grant, part === 'half' ? 0.5 : 1));
        if (part === 'remaining') grant.status = 'Repaid';
        return true;
    };
    return {
        grants,
        offers,
        complete,
        repay,
        maxAmount: config.maxAmount.value,
        capitalState(): ICapitalState {
            const open = grants.filter(grant => grant.status !== 'Repaid');
            return {
                ...CAPITAL_STATE_FIRST_TIME_ELIGIBLE_LOAN,
                activeOrPendingGrants: open,
                hasClosedGrants: grants.length > open.length,
                dynamicOffer: open.length ? undefined : config,
            };
        },
        requestFunds(id: string) {
            const offer = offers.get(id);
            if (!offer) return;
            offers.delete(offer.id);
            const grant = createGrant(offer, 0, offer.grantAmount.value > 2500000 ? ['signToS', 'AnaCredit'] : ['signToS']);
            grants.unshift(grant);
            return grant;
        },
    };
}
