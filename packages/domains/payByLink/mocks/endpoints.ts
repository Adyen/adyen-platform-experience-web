import { CROSS_DOMAIN_ENDPOINTS, MSW_BASE_URL } from '@integration-components/testing/msw';

export const PAY_BY_LINK_ENDPOINTS = {
    configuration: `${MSW_BASE_URL}/:accountKey/paybylink/paymentLinks/:storeId/configuration`,
    countries: `${MSW_BASE_URL}/:accountKey/paybylink/countries`,
    create: `${MSW_BASE_URL}/:accountKey/paybylink/paymentLinks/:storeId`,
    currencies: `${MSW_BASE_URL}/:accountKey/paybylink/currencies`,
    details: `${MSW_BASE_URL}/:accountKey/paybylink/paymentLinks/:id`,
    expire: `${MSW_BASE_URL}/:accountKey/paybylink/paymentLinks/:id/expire`,
    filters: `${MSW_BASE_URL}/:accountKey/paybylink/filters`,
    installments: `${MSW_BASE_URL}/paybylink/installments`,
    list: `${MSW_BASE_URL}/:accountKey/paybylink/paymentLinks`,
    settings: `${MSW_BASE_URL}/:accountKey/paybylink/settings/:storeId`,
    stores: CROSS_DOMAIN_ENDPOINTS.stores,
    themes: `${MSW_BASE_URL}/:accountKey/paybylink/themes/:id`,
} as const;
