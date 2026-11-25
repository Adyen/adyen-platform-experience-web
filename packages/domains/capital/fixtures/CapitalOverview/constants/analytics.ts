export {
    sharedCapitalOfferAnalyticsEventProperties,
    sharedCapitalOfferSelectionAnalyticsEventProperties,
    sharedCapitalOfferSummaryAnalyticsEventProperties,
} from '../../../fixtures/CapitalOffer/constants/analytics';

export const sharedCapitalOverviewAnalyticsEventProperties = {
    componentName: 'capitalOverview',
    category: 'Capital overview component',
    subCategory: 'Grants overview',
} as const;

export const sharedGrantItemAnalyticsEventProperties = {
    ...sharedCapitalOverviewAnalyticsEventProperties,
    subCategory: 'Grant item',
} as const;

export const openRepaymentButtonAnalyticsEventProperties = {
    ...sharedGrantItemAnalyticsEventProperties,
    label: 'Open repayment',
} as const;

export const dismissRepaymentAnalyticsEventProperties = {
    ...sharedCapitalOverviewAnalyticsEventProperties,
    subCategory: 'Repayment',
    label: 'Dismiss repayment',
} as const;

export const openAnaCreditInformationAnalyticsEventProperties = {
    ...sharedGrantItemAnalyticsEventProperties,
    label: 'Open AnaCredit information',
} as const;

export const dismissAnaCreditInformationAnalyticsEventProperties = {
    ...sharedCapitalOverviewAnalyticsEventProperties,
    subCategory: 'AnaCredit information',
    label: 'Dismiss AnaCredit information',
} as const;

export const finishAnaCreditInformationAnalyticsEventProperties = {
    ...sharedCapitalOverviewAnalyticsEventProperties,
    subCategory: 'AnaCredit information',
    label: 'Finish AnaCredit information',
} as const;

export const openTosAnalyticsEventProperties = {
    ...sharedGrantItemAnalyticsEventProperties,
    label: 'Open ToS',
} as const;

export const dismissTosAnalyticsEventProperties = {
    ...sharedCapitalOverviewAnalyticsEventProperties,
    subCategory: 'ToS',
    label: 'Dismiss ToS',
} as const;

export const signTosAnalyticsEventProperties = {
    ...sharedCapitalOverviewAnalyticsEventProperties,
    subCategory: 'ToS',
    label: 'Sign ToS',
} as const;

export const finishTosAnalyticsEventProperties = {
    ...sharedCapitalOverviewAnalyticsEventProperties,
    subCategory: 'ToS',
    label: 'Finish ToS',
} as const;
