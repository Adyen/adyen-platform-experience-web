import { BALANCE_ACCOUNTS_ENDPOINT, MSW_BASE_URL, SETUP_ENDPOINT } from '@integration-components/testing/msw';

export const TRANSACTIONS_ENDPOINTS = {
    balanceAccounts: BALANCE_ACCOUNTS_ENDPOINT,
    balances: `${MSW_BASE_URL}/:accountKey/balances`,
    transactions: `${MSW_BASE_URL}/:accountKey/transactions`,
    transaction: `${MSW_BASE_URL}/:accountKey/transactions/:id`,
    initiateRefund: `${MSW_BASE_URL}/:accountKey/transactions/:id/refundPayment`,
    transactionsTotals: `${MSW_BASE_URL}/:accountKey/transactions/totals`,
    downloadTransactions: `${MSW_BASE_URL}/:accountKey/transactions/download`,
    setup: SETUP_ENDPOINT,
} as const;
