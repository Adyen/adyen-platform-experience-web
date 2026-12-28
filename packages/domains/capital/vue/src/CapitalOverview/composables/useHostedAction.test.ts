import { inspect } from 'node:util';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { IMissingActionType } from '@integration-components/types';
import { useHostedAction } from './useHostedAction';

const HOST_URL = 'https://platform.example.com/capital';
const HOSTED_URL = 'https://www.adyen.com/hosted-action?token=abc';

const endpoints = { anaCreditActionDetails: vi.fn(), signToSActionDetails: vi.fn() };
const addEvent = vi.fn();

vi.mock('@integration-components/core/vue', () => ({
    useConfigContext: () => ({ endpoints }),
    useCoreContext: () => ({ i18n: { locale: 'en-US' } }),
    useEventDispatcherContext: () => ({ addEvent }),
}));

const stubWindow = ({ embedded = true } = {}) => {
    const location = { href: HOST_URL };
    const topLocation = { href: HOST_URL };
    vi.stubGlobal('window', { location, top: embedded ? { location: topLocation } : null });
    return { location, topLocation };
};

describe('useHostedAction', () => {
    beforeEach(() => {
        endpoints.anaCreditActionDetails.mockResolvedValue({ url: HOSTED_URL });
        endpoints.signToSActionDetails.mockResolvedValue({ url: HOSTED_URL });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.resetAllMocks();
    });

    test.each<[IMissingActionType, keyof typeof endpoints]>([
        ['AnaCredit', 'anaCreditActionDetails'],
        ['signToS', 'signToSActionDetails'],
    ])('should redirect the top window to the hosted page of the %s action', async (actionType, endpointName) => {
        const { location, topLocation } = stubWindow();
        const { error, handleActionClick, loadingAction } = useHostedAction('Loan');

        handleActionClick(actionType);
        expect(loadingAction.value).toBe(actionType);

        await vi.waitFor(() => expect(topLocation.href).toBe(HOSTED_URL));
        expect(location.href).toBe(HOST_URL);
        expect(endpoints[endpointName]).toHaveBeenCalledExactlyOnceWith({}, { query: { locale: 'en-US', redirectUrl: HOST_URL } });
        expect(loadingAction.value).toBe(actionType);
        expect(error.value).toBeUndefined();
    });

    test('should redirect the current window when there is no top window', async () => {
        const { location } = stubWindow({ embedded: false });
        const { error, handleActionClick } = useHostedAction('Loan');

        handleActionClick('signToS');

        await vi.waitFor(() => expect(location.href).toBe(HOSTED_URL));
        expect(error.value).toBeUndefined();
    });

    describe.each([
        ['javascript:', 'javascript:alert(document.domain)'],
        ['mixed-case javascript:', 'JaVaScRiPt:alert(document.domain)'],
        ['http:', 'http://www.adyen.com/hosted-action'],
        ['data:', 'data:text/html,<script>alert(1)</script>'],
        ['malformed', 'https://'],
        ['relative', '/hosted/sign-tos'],
        ['protocol-relative', '//www.adyen.com/hosted-action'],
    ])('with a %s URL', (_, url) => {
        test.each([
            ['top', true],
            ['current', false],
        ])('should set an error instead of redirecting the %s window', async (_window, embedded) => {
            endpoints.signToSActionDetails.mockResolvedValue({ url });
            const { location, topLocation } = stubWindow({ embedded });
            const { error, handleActionClick, loadingAction } = useHostedAction('Loan');

            handleActionClick('signToS');

            await vi.waitFor(() => expect(error.value).toBeInstanceOf(Error));
            expect(loadingAction.value).toBeUndefined();
            expect(topLocation.href).toBe(HOST_URL);
            expect(location.href).toBe(HOST_URL);
            expect(inspect(error.value)).not.toContain(url);
        });
    });

    test.each([
        ['empty', { url: '' }],
        ['missing', {}],
    ])('should stop loading without an error when the URL is %s', async (_, response) => {
        endpoints.signToSActionDetails.mockResolvedValue(response);
        const { topLocation } = stubWindow();
        const { error, handleActionClick, loadingAction } = useHostedAction('Loan');

        handleActionClick('signToS');
        expect(loadingAction.value).toBe('signToS');

        await vi.waitFor(() => expect(loadingAction.value).toBeUndefined());
        expect(error.value).toBeUndefined();
        expect(topLocation.href).toBe(HOST_URL);
    });

    test('should expose the error of a failed request', async () => {
        const requestError = new Error('failed');
        endpoints.signToSActionDetails.mockRejectedValue(requestError);
        const { topLocation } = stubWindow();
        const { error, handleActionClick, loadingAction } = useHostedAction('Loan');

        handleActionClick('signToS');

        await vi.waitFor(() => expect(error.value).toBe(requestError));
        expect(loadingAction.value).toBeUndefined();
        expect(topLocation.href).toBe(HOST_URL);
    });

    test.each([
        ['redirects', () => Promise.resolve({ url: HOSTED_URL })],
        ['returns a rejected URL', () => Promise.resolve({ url: 'javascript:alert(1)' })],
        ['fails', () => Promise.reject(new Error('failed'))],
    ])('should send one analytics event per click when the action %s', async (_, getActionDetails) => {
        endpoints.signToSActionDetails.mockImplementation(getActionDetails);
        const { topLocation } = stubWindow();
        const { error, handleActionClick } = useHostedAction(() => 'Loan');

        handleActionClick('signToS');

        await vi.waitFor(() => expect(error.value !== undefined || topLocation.href !== HOST_URL).toBe(true));
        expect(addEvent).toHaveBeenCalledExactlyOnceWith('Clicked link', {
            componentName: 'capitalOverview',
            category: 'Capital overview component',
            subCategory: 'Grant item',
            label: 'Open ToS',
            contractType: 'Loan',
        });
    });
});
