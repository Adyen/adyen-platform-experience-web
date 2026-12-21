import { http, HttpResponse } from 'msw';
import type { ICapitalState, ICreateOfferRequest, IGrant, IMissingActionType, IOffer } from '@integration-components/types';
import { BALANCE_ACCOUNTS, getDate } from '@integration-components/testing/fixtures';
import { createOnboardingMocks } from '../mocks/mock-server/onboarding';
import { LEGAL_ENTITY } from '../mocks/mock-data/onboarding';
import { CAPITAL_ENDPOINTS as endpoints } from '../mocks/endpoints';
import {
    ACTIVE_LOAN,
    CAPITAL_STATE_FIRST_TIME_ELIGIBLE_LOAN,
    DYNAMIC_OFFER_CONFIG_LOAN,
    ONBOARDING_CONFIGURATION,
    REPAYMENT_ACCOUNT_NL,
} from '../mocks/mock-data';
import { calculateOffers, calculateSelectedOffer } from '../mocks/mock-server/utils/offerUtils';

const config = { ...DYNAMIC_OFFER_CONFIG_LOAN, maxAmount: { currency: 'EUR', value: 5000000 } };

function createGrant(offer: IOffer, paid: number, actions: IMissingActionType[]): IGrant {
    const portion = (amount: IOffer['grantAmount'], fraction: number) => ({ ...amount, value: Math.round(amount.value * fraction) });
    const pending = !!actions.length;
    return {
        ...offer,
        balanceAccountCode: BALANCE_ACCOUNTS[0].id,
        balanceAccountDescription: BALANCE_ACCOUNTS[0].description,
        status: pending ? 'Pending' : paid === 1 ? 'Repaid' : 'Active',
        missingActions: actions.map(type => ({ type })),
        offerExpiresAt: getDate(7),
        termEndsAt: getDate(offer.expectedRepaymentPeriodDays),
        repaymentPeriodLeft: paid === 1 ? 0 : offer.expectedRepaymentPeriodDays,
        remainingGrantAmount: portion(offer.grantAmount, 1 - paid),
        remainingFeesAmount: portion(offer.feesAmount, 1 - paid),
        remainingTotalAmount: portion(offer.totalAmount, 1 - paid),
        repaidGrantAmount: portion(offer.grantAmount, paid),
        repaidFeesAmount: portion(offer.feesAmount, paid),
        repaidTotalAmount: portion(offer.totalAmount, paid),
        transferInstruments: ACTIVE_LOAN.transferInstruments,
        unscheduledRepaymentAccounts: pending ? [] : [REPAYMENT_ACCOUNT_NL],
    };
}

export function createCapitalHandlers(paid?: number) {
    const grants: IGrant[] = paid === undefined ? [] : [createGrant(calculateSelectedOffer('Loan', 2000000, 'EUR', 180)!, paid, [])];
    const offers = new Map<string, IOffer>();
    // KYC caches entity data by ID across mounts. Each journey needs its own identity.
    const legalEntityId = `demo-${crypto.randomUUID()}`;
    const complete = (type: IMissingActionType) => {
        const grant = grants.find(item => item.status === 'Pending');
        if (!grant) return;
        grant.missingActions = grant.missingActions?.filter(action => action.type !== type);
        if (!grant.missingActions?.length) {
            grant.status = 'Active';
            grant.unscheduledRepaymentAccounts = [REPAYMENT_ACCOUNT_NL];
        }
    };
    return [
        http.get(endpoints.capitalState, () => {
            const open = grants.filter(grant => grant.status !== 'Repaid');
            return HttpResponse.json({
                ...CAPITAL_STATE_FIRST_TIME_ELIGIBLE_LOAN,
                activeOrPendingGrants: open,
                hasClosedGrants: grants.length > open.length,
                dynamicOffer: open.length ? undefined : config,
            } satisfies ICapitalState);
        }),
        http.get(endpoints.dynamicOffer, ({ request }) => {
            const amount = Number(new URL(request.url).searchParams.get('amount'));
            return HttpResponse.json(calculateOffers('Loan', amount, 'EUR', config.maxAmount.value));
        }),
        http.post(endpoints.createOffer, async ({ request }) => {
            const { amount, currency, selectedEstimatedRepaymentTermDays } = (await request.json()) as ICreateOfferRequest;
            const offer = calculateSelectedOffer('Loan', amount, currency, selectedEstimatedRepaymentTermDays)!;
            offers.set(offer.id, offer);
            return HttpResponse.json(offer);
        }),
        http.post(endpoints.requestFunds, ({ params }) => {
            const offer = offers.get(String(params.id));
            if (!offer) return new HttpResponse(null, { status: 404 });
            offers.delete(offer.id);
            const grant = createGrant(offer, 0, offer.grantAmount.value > 2500000 ? ['signToS', 'AnaCredit'] : ['signToS']);
            grants.unshift(grant);
            return HttpResponse.json(grant);
        }),
        http.get(endpoints.grants, () => HttpResponse.json({ data: grants })),
        // KYC reads the expiry from the first segment. The demo has no credentials or expiry.
        http.get(endpoints.onboardingConfiguration, () => HttpResponse.json({ ...ONBOARDING_CONFIGURATION, legalEntityId, token: 'e30.demo' })),
        ...createOnboardingMocks(complete, {
            signed: false,
            entity: {
                ...LEGAL_ENTITY,
                id: legalEntityId,
                organization: { ...LEGAL_ENTITY.organization, legalName: 'Platform' },
                entityAssociations: LEGAL_ENTITY.entityAssociations.map(item => ({ ...item, associatorId: legalEntityId })),
            },
        }),
    ];
}
