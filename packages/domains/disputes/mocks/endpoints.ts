import { BALANCE_ACCOUNTS_ENDPOINT, MSW_BASE_URL } from '@integration-components/testing/msw';

export const DISPUTES_ENDPOINTS = {
    balanceAccounts: BALANCE_ACCOUNTS_ENDPOINT,
    accept: `${MSW_BASE_URL}/:accountKey/disputes/:id/accept`,
    defend: `${MSW_BASE_URL}/:accountKey/disputes/:id/defend`,
    details: `${MSW_BASE_URL}/:accountKey/disputes/:id`,
    documents: `${MSW_BASE_URL}/:accountKey/disputes/:id/documents/required`,
    download: `${MSW_BASE_URL}/:accountKey/disputes/:id/documents/download`,
    list: `${MSW_BASE_URL}/:accountKey/disputes`,
} as const;
