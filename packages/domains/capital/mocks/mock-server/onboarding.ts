import { http, HttpResponse } from 'msw';
import type { IMissingActionType } from '@integration-components/types';
import {
    ANALYTICS,
    LEGAL_ENTITY,
    TERMS_OF_SERVICE,
    TERMS_OF_SERVICE_ACCEPTANCE_INFOS,
    TERMS_OF_SERVICE_STATUS,
    VERSION,
    LEGAL_FORMS,
    NACE_CODES,
    TERMS_OF_SERVICE_ACCEPTANCE,
    TERMS_OF_SERVICE_DOCUMENT_ACCEPTED,
    TERMS_OF_SERVICE_STATUS_EMPTY,
    TERMS_OF_SERVICE_ACCEPTANCE_INFOS_EMPTY,
} from '../mock-data/onboarding';
import { withDelay } from '@integration-components/testing/msw';

const baseUrl = 'https://test.adyen.com/onboardingcomponents/api/v1';

export const createOnboardingMocks = (complete?: (type: IMissingActionType) => void, state = { signed: false, entity: LEGAL_ENTITY }) => [
    http.get(`${baseUrl}/legalEntities/:id/flags`, () => HttpResponse.json({ features: {}, experiments: {} })),
    http.post(
        `${baseUrl}/analytics/ui`,
        withDelay(() => {
            return HttpResponse.json(ANALYTICS);
        })
    ),
    http.post(
        `${baseUrl}/analytics/ui/:id`,
        withDelay(() => {
            return new HttpResponse(null, { status: 204 });
        })
    ),
    http.get(
        `${baseUrl}/datasets/legalForms/NL`,
        withDelay(() => {
            return HttpResponse.json(LEGAL_FORMS);
        })
    ),
    http.get(
        `${baseUrl}/datasets/naceCodes`,
        withDelay(() => {
            return HttpResponse.json(NACE_CODES);
        })
    ),
    http.get(
        `${baseUrl}/legalEntities/:id`,
        withDelay(() => HttpResponse.json(state.entity))
    ),
    http.post(
        `${baseUrl}/legalEntities/:id`,
        withDelay(async ({ request }) => {
            const { organization } = (await request.json()) as Partial<typeof LEGAL_ENTITY>;
            if (organization && complete) {
                state.entity = { ...state.entity, organization: { ...state.entity.organization, ...organization } };
                complete('AnaCredit');
            }
            return HttpResponse.json(state.entity);
        })
    ),
    http.get(
        `${baseUrl}/legalEntities/:id/configurations/version`,
        withDelay(() => {
            return HttpResponse.json(VERSION);
        })
    ),
    http.get(
        `${baseUrl}/legalEntities/:id/configurations/supportedCountries`,
        withDelay(() => {
            return HttpResponse.json({
                countries: [
                    'DE',
                    'NO',
                    'PR',
                    'BE',
                    'FI',
                    'HK',
                    'PT',
                    'BG',
                    'DK',
                    'LT',
                    'LU',
                    'HR',
                    'LV',
                    'FR',
                    'NZ',
                    'HU',
                    'SE',
                    'SG',
                    'MC',
                    'SI',
                    'SK',
                    'GB',
                    'IE',
                    'CA',
                    'US',
                    'EE',
                    'GG',
                    'GI',
                    'IM',
                    'CH',
                    'MT',
                    'GR',
                    'IT',
                    'ES',
                    'AT',
                    'AU',
                    'CY',
                    'CZ',
                    'JE',
                    'PL',
                    'LI',
                    'RO',
                    'NL',
                ],
            });
        })
    ),
    http.post(
        `${baseUrl}/legalEntities/:id/termsOfService`,
        withDelay(() => {
            return HttpResponse.json(TERMS_OF_SERVICE);
        })
    ),
    http.post(
        `${baseUrl}/legalEntities/:id/termsOfService/accept`,
        withDelay(() => {
            state.signed = true;
            complete?.('signToS');
            return HttpResponse.json(TERMS_OF_SERVICE_ACCEPTANCE);
        })
    ),
    http.get(
        `${baseUrl}/legalEntities/:id/termsOfService/acceptedTermsOfServiceDocument/:id`,
        withDelay(() => {
            return HttpResponse.json({ ...TERMS_OF_SERVICE, ...TERMS_OF_SERVICE_DOCUMENT_ACCEPTED });
        })
    ),
    http.get(
        `${baseUrl}/legalEntities/:id/termsOfService/termsOfServiceStatus`,
        withDelay(() => {
            return HttpResponse.json(state.signed ? TERMS_OF_SERVICE_STATUS_EMPTY : TERMS_OF_SERVICE_STATUS);
        })
    ),
    http.get(
        `${baseUrl}/legalEntities/:id/termsOfService/termsOfServiceAcceptanceInfos`,
        withDelay(() => {
            return HttpResponse.json(state.signed ? TERMS_OF_SERVICE_ACCEPTANCE_INFOS : TERMS_OF_SERVICE_ACCEPTANCE_INFOS_EMPTY);
        })
    ),
];

export const onboardingMocks = createOnboardingMocks();
