import {
    ANACREDIT_ACTION_DETAILS,
    CAPITAL_STATE_ACTIONS_LOAN,
    CAPITAL_STATE_ACTIVE,
    CAPITAL_STATE_FIRST_TIME_ELIGIBLE_CASH_ADVANCE,
    CAPITAL_STATE_FIRST_TIME_ELIGIBLE_LOAN,
    CAPITAL_STATE_GRANTS_CASH_ADVANCE,
    CAPITAL_STATE_GRANTS_LOAN,
    CAPITAL_STATE_PENDING_CASH_ADVANCE,
    CAPITAL_STATE_PENDING_LOAN,
    CAPITAL_STATE_RENEWABLE_CASH_ADVANCE,
    CAPITAL_STATE_RENEWABLE_LOAN,
    CAPITAL_STATE_SINGLE_ACTION_CASH_ADVANCE,
    CAPITAL_STATE_SINGLE_ACTION_LOAN,
    GRANTS_CASH_ADVANCE,
    GRANTS_LOAN,
    ACTIONS_LOAN,
    REPAID_CASH_ADVANCE,
    REPAID_LOAN,
    SIGN_TOS_ACTION_DETAILS,
    SINGLE_ACTION_CASH_ADVANCE,
    SINGLE_ACTION_LOAN,
    RENEWABLE_LOAN,
    RENEWABLE_CASH_ADVANCE,
    PENDING_LOAN,
    PENDING_CASH_ADVANCE,
    ACTIVE_REPAYMENT_GB,
    ACTIVE_REPAYMENT_US,
    ACTIVE_WITHOUT_TRANSFER_INSTRUMENTS,
    ACTIVE_WITHOUT_REPAYMENT_ACCOUNT,
} from '../mock-data';
import { http, HttpResponse } from 'msw';
import { AdyenPlatformExperienceError, ErrorTypes } from '@integration-components/core';
import { CAPITAL_ENDPOINTS } from '../endpoints';
import { defaultHandlersCashAdvance, commonHandlers, defaultHandlersLoan, grantsHandler, onboardingConfigurationHandler } from './commonHandlers';
import {
    getAsyncCapitalStateCashAdvanceResponse,
    getAsyncCapitalStateLoanResponse,
    getAsyncGrantsCashAdvanceResponse,
    getAsyncGrantsLoanResponse,
    getErrorResponse,
} from './utils';
import { withDelay } from '@integration-components/testing/msw';

export const capitalOverviewHandlers = {
    ...commonHandlers,
    firstTimeEligibleLoan: [
        http.get(
            CAPITAL_ENDPOINTS.capitalState,
            withDelay(() => {
                return HttpResponse.json(CAPITAL_STATE_FIRST_TIME_ELIGIBLE_LOAN);
            })
        ),
        grantsHandler([]),
        ...defaultHandlersLoan,
    ],
    firstTimeEligibleCashAdvance: [
        http.get(
            CAPITAL_ENDPOINTS.capitalState,
            withDelay(() => {
                return HttpResponse.json(CAPITAL_STATE_FIRST_TIME_ELIGIBLE_CASH_ADVANCE);
            })
        ),
        grantsHandler([]),
        ...defaultHandlersCashAdvance,
    ],
    earlyRenewalLoan: [
        http.get(
            CAPITAL_ENDPOINTS.capitalState,
            withDelay(() => {
                return HttpResponse.json(CAPITAL_STATE_RENEWABLE_LOAN);
            })
        ),
        grantsHandler([RENEWABLE_LOAN]),
        ...defaultHandlersLoan,
    ],
    earlyRenewalCashAdvance: [
        http.get(
            CAPITAL_ENDPOINTS.capitalState,
            withDelay(() => {
                return HttpResponse.json(CAPITAL_STATE_RENEWABLE_CASH_ADVANCE);
            })
        ),
        grantsHandler([RENEWABLE_CASH_ADVANCE]),
        ...defaultHandlersCashAdvance,
    ],
    eligibleLoan: [grantsHandler([REPAID_LOAN]), ...defaultHandlersLoan],
    eligibleCashAdvance: [grantsHandler([REPAID_CASH_ADVANCE]), ...defaultHandlersCashAdvance],
    grantsLoan: [
        http.get(
            CAPITAL_ENDPOINTS.capitalState,
            withDelay(() => {
                return HttpResponse.json(CAPITAL_STATE_GRANTS_LOAN);
            })
        ),
        grantsHandler(GRANTS_LOAN),
    ],
    grantsCashAdvance: [
        http.get(
            CAPITAL_ENDPOINTS.capitalState,
            withDelay(() => {
                return HttpResponse.json(CAPITAL_STATE_GRANTS_CASH_ADVANCE);
            })
        ),
        grantsHandler(GRANTS_CASH_ADVANCE),
    ],
    pendingLoan: [
        http.get(
            CAPITAL_ENDPOINTS.capitalState,
            withDelay(() => {
                return HttpResponse.json(CAPITAL_STATE_PENDING_LOAN);
            })
        ),
        grantsHandler([PENDING_LOAN]),
    ],
    pendingCashAdvance: [
        http.get(
            CAPITAL_ENDPOINTS.capitalState,
            withDelay(() => {
                return HttpResponse.json(CAPITAL_STATE_PENDING_CASH_ADVANCE);
            })
        ),
        grantsHandler([PENDING_CASH_ADVANCE]),
    ],
    actionsLoan: [
        http.get(
            CAPITAL_ENDPOINTS.capitalState,
            withDelay(({ request }) => {
                return getAsyncCapitalStateLoanResponse(request.url);
            })
        ),
        http.get(
            CAPITAL_ENDPOINTS.grants,
            withDelay(({ request }) => {
                return getAsyncGrantsLoanResponse(request.url);
            })
        ),
        onboardingConfigurationHandler(),
    ],
    actionsCashAdvance: [
        http.get(
            CAPITAL_ENDPOINTS.capitalState,
            withDelay(({ request }) => {
                return getAsyncCapitalStateCashAdvanceResponse(request.url);
            })
        ),
        http.get(
            CAPITAL_ENDPOINTS.grants,
            withDelay(({ request }) => {
                return getAsyncGrantsCashAdvanceResponse(request.url);
            })
        ),
        onboardingConfigurationHandler(),
    ],
    singleActionLoan: [
        http.get(
            CAPITAL_ENDPOINTS.capitalState,
            withDelay(() => {
                return HttpResponse.json(CAPITAL_STATE_SINGLE_ACTION_LOAN);
            })
        ),
        grantsHandler([SINGLE_ACTION_LOAN]),
        onboardingConfigurationHandler(),
    ],
    singleActionCashAdvance: [
        http.get(
            CAPITAL_ENDPOINTS.capitalState,
            withDelay(() => {
                return HttpResponse.json(CAPITAL_STATE_SINGLE_ACTION_CASH_ADVANCE);
            })
        ),
        grantsHandler([SINGLE_ACTION_CASH_ADVANCE]),
        onboardingConfigurationHandler(),
    ],
    hostedActions: [
        http.get(
            CAPITAL_ENDPOINTS.capitalState,
            withDelay(({ request }) => {
                return getAsyncCapitalStateLoanResponse(request.url);
            })
        ),
        http.get(
            CAPITAL_ENDPOINTS.grants,
            withDelay(({ request }) => {
                return getAsyncGrantsLoanResponse(request.url);
            })
        ),
        http.get(
            CAPITAL_ENDPOINTS.onboardingConfiguration,
            withDelay(() => {
                return new HttpResponse(null, { status: 204 });
            })
        ),
        http.get(
            CAPITAL_ENDPOINTS.signToS,
            withDelay(() => {
                return HttpResponse.json(SIGN_TOS_ACTION_DETAILS);
            })
        ),
        http.get(
            CAPITAL_ENDPOINTS.anaCredit,
            withDelay(() => {
                return HttpResponse.json(ANACREDIT_ACTION_DETAILS);
            })
        ),
    ],
    singleHostedAction: [
        http.get(
            CAPITAL_ENDPOINTS.capitalState,
            withDelay(() => {
                return HttpResponse.json(CAPITAL_STATE_SINGLE_ACTION_LOAN);
            })
        ),
        grantsHandler([SINGLE_ACTION_LOAN]),
        http.get(
            CAPITAL_ENDPOINTS.onboardingConfiguration,
            withDelay(() => {
                return new HttpResponse(null, { status: 204 });
            })
        ),
        http.get(
            CAPITAL_ENDPOINTS.signToS,
            withDelay(() => {
                return HttpResponse.json(SIGN_TOS_ACTION_DETAILS);
            })
        ),
    ],
    repaymentGB: [
        http.get(
            CAPITAL_ENDPOINTS.capitalState,
            withDelay(() => {
                return HttpResponse.json(CAPITAL_STATE_ACTIVE);
            })
        ),
        grantsHandler([ACTIVE_REPAYMENT_GB]),
    ],
    repaymentUS: [
        http.get(
            CAPITAL_ENDPOINTS.capitalState,
            withDelay(() => {
                return HttpResponse.json(CAPITAL_STATE_ACTIVE);
            })
        ),
        grantsHandler([ACTIVE_REPAYMENT_US]),
    ],
    repaymentWithoutTransferInstruments: [
        http.get(
            CAPITAL_ENDPOINTS.capitalState,
            withDelay(() => {
                return HttpResponse.json(CAPITAL_STATE_ACTIVE);
            })
        ),
        grantsHandler([ACTIVE_WITHOUT_TRANSFER_INSTRUMENTS]),
    ],
    withoutRepayment: [
        http.get(
            CAPITAL_ENDPOINTS.capitalState,
            withDelay(() => {
                return HttpResponse.json(CAPITAL_STATE_ACTIVE);
            })
        ),
        grantsHandler([ACTIVE_WITHOUT_REPAYMENT_ACCOUNT]),
    ],
    errorOnboardingConfig: [
        http.get(
            CAPITAL_ENDPOINTS.capitalState,
            withDelay(() => {
                return HttpResponse.json(CAPITAL_STATE_ACTIONS_LOAN);
            })
        ),
        grantsHandler([ACTIONS_LOAN]),
        http.get(
            CAPITAL_ENDPOINTS.onboardingConfiguration,
            withDelay(() => {
                const error = new AdyenPlatformExperienceError(ErrorTypes.ERROR, 'Something went wrong', 'Message');
                return getErrorResponse(error, 500);
            })
        ),
        http.get(
            CAPITAL_ENDPOINTS.signToS,
            withDelay(() => {
                return HttpResponse.json(SIGN_TOS_ACTION_DETAILS);
            })
        ),
        http.get(
            CAPITAL_ENDPOINTS.anaCredit,
            withDelay(() => {
                return HttpResponse.json(ANACREDIT_ACTION_DETAILS);
            })
        ),
    ],
    errorHostedAction: [
        http.get(
            CAPITAL_ENDPOINTS.capitalState,
            withDelay(() => {
                return HttpResponse.json(CAPITAL_STATE_ACTIONS_LOAN);
            })
        ),
        grantsHandler([ACTIONS_LOAN]),
        http.get(
            CAPITAL_ENDPOINTS.onboardingConfiguration,
            withDelay(() => {
                return new HttpResponse(null, { status: 204 });
            })
        ),
        http.get(
            CAPITAL_ENDPOINTS.signToS,
            withDelay(() => {
                const error = new AdyenPlatformExperienceError(ErrorTypes.ERROR, 'Something went wrong', 'Message');
                return getErrorResponse(error, 500);
            })
        ),
    ],
};
