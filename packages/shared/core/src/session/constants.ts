import { boolOrFalse } from '@integration-components/utils';
import { EndpointName } from '@integration-components/types/api/endpoints';
import { HttpOptions } from '../Http/types';

export const SETUP_ENDPOINTS_API_VERSIONS: Partial<Record<EndpointName, HttpOptions['apiVersion']>> = {
    createGrantOffer: 2,
    getDynamicGrantOffer: 2,
    getDynamicGrantOffersConfiguration: 2,
    getTransaction: 2,
    getTransactions: 2,
    getTransactionTotals: 2,
} as const;

export const SETUP_ENDPOINT_PATH = '/setup';
export const SETUP_API_VERSION = 2;
export const AUTO_REFRESH = boolOrFalse(process.env.SESSION_AUTO_REFRESH);

export const MAX_AGE_MS = (() => {
    // Value provisioned in `SESSION_MAX_AGE_MS` env variable
    let maxAgeMs = ~~process.env.SESSION_MAX_AGE_MS!;

    if (Number.isFinite(maxAgeMs) && (maxAgeMs = Math.max(0, ~~maxAgeMs))) {
        return maxAgeMs;
    }
})();

export const REAUTH_THROTTLE_MS = (() => {
    // Value provisioned in `SESSION_REAUTH_THROTTLE_MS` env variable (`0` is valid: it disables the throttle)
    const value = process.env.SESSION_REAUTH_THROTTLE_MS;
    if (value == null || String(value).trim() === '') return;

    const throttleMs = Number(value);
    if (Number.isFinite(throttleMs) && throttleMs >= 0) return throttleMs;
})();
