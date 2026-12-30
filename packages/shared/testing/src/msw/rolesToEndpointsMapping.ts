import { HttpMethod } from '@integration-components/core';
import { CASH_OUT_UI_BASE_URL } from './endpoints';

export const analyticsEndpoints = {
    sendEngageEvent: {
        method: 'POST' as HttpMethod,
        url: 'uxdsclient/engage',
        versions: [1],
    },
    sendTrackEvent: {
        method: 'POST' as HttpMethod,
        url: 'uxdsclient/track',
        versions: [1],
    },
};

export const transactionsOverviewComponentView = {
    getAccounts: {
        method: 'GET' as HttpMethod,
        url: 'accounts',
        versions: [1],
    },
    getBalanceAccounts: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/balanceAccounts',
        versions: [1],
    },
    getBalances: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/balances',
        versions: [1],
    },
    getTransaction: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/transactions/{transactionId}',
        versions: [1, 2],
    },
    getTransactionTotals: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/transactions/totals',
        versions: [1, 2],
    },
    getTransactions: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/transactions',
        versions: [1, 2],
    },
    downloadTransactions: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/transactions/download',
        versions: [1, 2],
    },
    ...analyticsEndpoints,
};

export const transactionsOverviewComponentManageRefunds = {
    ...transactionsOverviewComponentView,
    initiateRefund: {
        method: 'POST' as HttpMethod,
        url: '{accountKey}/transactions/{transactionId}/refundPayment',
        versions: [1],
    },
};

export const reportsOverviewComponentView = {
    getAccounts: {
        method: 'GET' as HttpMethod,
        url: 'accounts',
        versions: [1],
    },
    downloadReport: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/reports/download',
        versions: [1],
    },
    getBalanceAccounts: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/balanceAccounts',
        versions: [1],
    },
    getReports: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/reports',
        versions: [1],
    },
    ...analyticsEndpoints,
};

export const payoutsOverviewComponentView = {
    getAccounts: {
        method: 'GET' as HttpMethod,
        url: 'accounts',
        versions: [1],
    },
    getBalanceAccounts: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/balanceAccounts',
        versions: [1],
    },
    getPayout: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/payouts/breakdown',
        versions: [1],
    },
    getPayouts: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/payouts',
        versions: [1],
    },
    ...analyticsEndpoints,
};

export const cashOutComponentView = {
    getBalanceAccounts: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/balanceAccounts',
        versions: [1],
    },
    getAccounts: {
        method: 'GET' as HttpMethod,
        url: 'accounts',
        versions: [1],
    },
    getCashOutAvailableAmounts: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/cashout/availableAmounts',
        versions: [1],
        baseUrl: CASH_OUT_UI_BASE_URL,
    },
    getCashOutEligibility: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/cashout/eligibility',
        versions: [1],
        baseUrl: CASH_OUT_UI_BASE_URL,
    },
    getCashOutFees: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/cashout/fees',
        versions: [1],
        baseUrl: CASH_OUT_UI_BASE_URL,
    },
    getCashOutState: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/cashout/state',
        versions: [1],
        baseUrl: CASH_OUT_UI_BASE_URL,
    },
    ...analyticsEndpoints,
};

export const cashOutComponentManage = {
    ...cashOutComponentView,
    instructCashOut: {
        method: 'POST' as HttpMethod,
        url: '{accountKey}/cashout',
        versions: [1],
        baseUrl: CASH_OUT_UI_BASE_URL,
    },
};

export const capitalComponentManage = {
    getAccounts: {
        method: 'GET' as HttpMethod,
        url: 'accounts',
        versions: [1],
    },
    anaCreditActionDetails: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/capital/grants/missingActions/anaCredit',
        versions: [1],
    },
    createGrantOffer: {
        method: 'POST' as HttpMethod,
        url: '{accountKey}/capital/grantOffers/create',
        versions: [1, 2],
    },
    getDynamicGrantOffer: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/capital/grantOffers/dynamic',
        versions: [1, 2],
    },
    getDynamicGrantOffersConfiguration: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/capital/grantOffers/dynamic/configuration',
        versions: [1, 2],
    },
    getGrants: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/capital/grants',
        versions: [1],
    },
    getCapitalState: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/capital/capitalState',
        versions: [1],
    },
    getOnboardingConfiguration: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/capital/onboardingConfiguration',
        versions: [1],
    },
    requestFunds: {
        method: 'POST' as HttpMethod,
        url: '{accountKey}/capital/grants/{grantOfferId}',
        versions: [1],
    },
    signToSActionDetails: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/capital/grants/missingActions/signToS',
        versions: [1],
    },
    ...analyticsEndpoints,
};

export const disputesComponentManage = {
    getAccounts: {
        method: 'GET' as HttpMethod,
        url: 'accounts',
        versions: [1],
    },
    acceptDispute: {
        method: 'POST' as HttpMethod,
        url: '{accountKey}/disputes/{disputePspReference}/accept',
        versions: [1],
    },
    defendDispute: {
        method: 'POST' as HttpMethod,
        url: '{accountKey}/disputes/{disputePspReference}/defend',
        versions: [1],
    },
    downloadDefenseDocument: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/disputes/{disputePspReference}/documents/download',
        versions: [1],
    },
    getApplicableDefenseDocuments: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/disputes/{disputePspReference}/documents/required',
        versions: [1],
    },
    getBalanceAccounts: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/balanceAccounts',
        versions: [1],
    },
    getDisputeDetail: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/disputes/{disputePspReference}',
        versions: [1],
    },
    getDisputeList: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/disputes',
        versions: [1],
    },
    ...analyticsEndpoints,
};

export const payByLinkComponentView = {
    getAccounts: {
        method: 'GET' as HttpMethod,
        url: 'accounts',
        versions: [1],
    },
    getPaymentLinks: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/paybylink/paymentLinks',
        versions: [1],
    },
    getPayByLinkStores: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/paybylink/stores',
        versions: [1],
    },
    payByLinkFilters: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/paybylink/filters',
        versions: [1],
    },
    getPayByLinkPaymentLinkById: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/paybylink/paymentLinks/{paymentLinkId}',
        versions: [1],
    },
    ...analyticsEndpoints,
};

export const payByLinkComponentManageLinks = {
    ...payByLinkComponentView,
    countries: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/paybylink/countries',
        versions: [1],
    },
    currencies: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/paybylink/currencies',
        versions: [1],
    },
    expirePayByLinkPaymentLink: {
        method: 'POST' as HttpMethod,
        url: '{accountKey}/paybylink/paymentLinks/{paymentLinkId}/expire',
        versions: [1],
    },
    getPayByLinkSettings: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/paybylink/settings/{storeId}',
        versions: [1],
    },
    createPBLPaymentLink: {
        method: 'POST' as HttpMethod,
        url: '{accountKey}/paybylink/paymentLinks/{storeId}',
        versions: [1],
    },
    getPayByLinkConfiguration: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/paybylink/paymentLinks/{storeId}/configuration',
        versions: [1],
    },
    ...analyticsEndpoints,
};

export const payByLinkComponentManageSettings = {
    getAccounts: {
        method: 'GET' as HttpMethod,
        url: 'accounts',
        versions: [1],
    },
    getPayByLinkStores: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/paybylink/stores',
        versions: [1],
    },
    getPayByLinkSettings: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/paybylink/settings/{storeId}',
        versions: [1],
    },
    savePayByLinkSettings: {
        method: 'POST' as HttpMethod,
        url: '{accountKey}/paybylink/settings/{storeId}',
        versions: [1],
    },
    getPayByLinkTheme: {
        method: 'GET' as HttpMethod,
        url: '{accountKey}/paybylink/themes/{storeId}',
        versions: [1],
    },
    updatePayByLinkTheme: {
        method: 'POST' as HttpMethod,
        url: '{accountKey}/paybylink/themes/{storeId}',
        versions: [1],
    },
    ...analyticsEndpoints,
};
