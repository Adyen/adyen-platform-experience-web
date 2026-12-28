import { http, HttpResponse } from 'msw';
import { AdyenPlatformExperienceError, ErrorTypes } from '@integration-components/core';
import { CAPITAL_ENDPOINTS } from '../endpoints';
import { getCreateOfferResponse, getDynamicOfferResponse, getErrorResponse } from './utils';
import { withDelay } from '@integration-components/testing/msw';
import type { IContractType, IGrant } from '@integration-components/types';
import { uuid } from '@integration-components/utils';
import { createLoanState } from './loanState';
import { createOnboardingMocks } from './onboarding';
import { LEGAL_ENTITY } from '../mock-data/onboarding';
import {
    CAPITAL_STATE_ELIGIBLE_CASH_ADVANCE,
    CAPITAL_STATE_ELIGIBLE_LOAN,
    CAPITAL_STATE_INELIGIBLE,
    CAPITAL_STATE_UNSUPPORTED_REGION,
    ONBOARDING_CONFIGURATION,
    SIGNED_OFFER_CASH_ADVANCE,
    SIGNED_OFFER_LOAN,
} from '../mock-data';

// Handlers for stories that appear on both Capital Offer and Capital Overview components
export const commonHandlers = {
    unsupportedRegion: [
        http.get(
            CAPITAL_ENDPOINTS.capitalState,
            withDelay(() => {
                return HttpResponse.json(CAPITAL_STATE_UNSUPPORTED_REGION);
            })
        ),
    ],
    ineligible: [
        http.get(
            CAPITAL_ENDPOINTS.capitalState,
            withDelay(() => {
                return HttpResponse.json(CAPITAL_STATE_INELIGIBLE);
            })
        ),
    ],
    errorOfferConfig: [
        http.get(
            CAPITAL_ENDPOINTS.capitalState,
            withDelay(() => {
                const error = new AdyenPlatformExperienceError(ErrorTypes.ERROR, '825ac4ce59f0f159ad672d38d3291i55', 'Message', '30_016');
                return getErrorResponse(error, 422);
            })
        ),
    ],
    errorAccountHolder: [
        http.get(
            CAPITAL_ENDPOINTS.capitalState,
            withDelay(() => {
                const error = new AdyenPlatformExperienceError(ErrorTypes.ERROR, '769ac4ce59f0f159ad672d38d3291e92', 'Message', '30_011');
                return getErrorResponse(error, 422);
            })
        ),
    ],
};

const offerHandlers = (contractType: IContractType, loan?: ReturnType<typeof createLoanState>) => [
    http.get(
        CAPITAL_ENDPOINTS.capitalState,
        withDelay(() => {
            const preset = contractType === 'Loan' ? CAPITAL_STATE_ELIGIBLE_LOAN : CAPITAL_STATE_ELIGIBLE_CASH_ADVANCE;
            return HttpResponse.json(loan?.capitalState() ?? preset);
        })
    ),
    http.get(
        CAPITAL_ENDPOINTS.dynamicOffer,
        withDelay(({ request }) => {
            return getDynamicOfferResponse(request, contractType, { maxAmount: loan?.maxAmount });
        })
    ),
    http.post(
        CAPITAL_ENDPOINTS.createOffer,
        withDelay(({ request }) => {
            return getCreateOfferResponse(request, contractType, loan?.offers);
        })
    ),
    http.post(
        CAPITAL_ENDPOINTS.requestFunds,
        withDelay(({ params }) => {
            if (!loan) return HttpResponse.json(contractType === 'Loan' ? SIGNED_OFFER_LOAN : SIGNED_OFFER_CASH_ADVANCE);
            const grant = loan.requestFunds(String(params.id));
            return grant ? HttpResponse.json(grant) : new HttpResponse(null, { status: 404 });
        })
    ),
];

export const defaultHandlersLoan = offerHandlers('Loan');
export const defaultHandlersCashAdvance = offerHandlers('CashAdvance');

export const grantsHandler = (grants: IGrant[]) =>
    http.get(
        CAPITAL_ENDPOINTS.grants,
        withDelay(() => HttpResponse.json({ data: grants }))
    );
export const onboardingConfigurationHandler = (config = ONBOARDING_CONFIGURATION) =>
    http.get(
        CAPITAL_ENDPOINTS.onboardingConfiguration,
        withDelay(() => HttpResponse.json(config))
    );

export function createCapitalMocks(paid?: number) {
    const loan = createLoanState(paid);
    // KYC caches entity data by ID across mounts. Each journey needs its own identity.
    const legalEntityId = `demo-${uuid()}`;
    const handlers = [
        ...offerHandlers('Loan', loan),
        grantsHandler(loan.grants),
        // KYC reads the expiry from the first segment. The demo has no credentials or expiry.
        onboardingConfigurationHandler({ ...ONBOARDING_CONFIGURATION, legalEntityId, token: 'e30.demo' }),
        ...createOnboardingMocks(loan.complete, {
            signed: false,
            entity: {
                ...LEGAL_ENTITY,
                id: legalEntityId,
                organization: { ...LEGAL_ENTITY.organization, legalName: 'Platform' },
                entityAssociations: LEGAL_ENTITY.entityAssociations.map(item => ({ ...item, associatorId: legalEntityId })),
            },
        }),
    ];
    return { handlers, repay: loan.repay };
}
