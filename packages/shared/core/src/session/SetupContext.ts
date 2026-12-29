import type { Core } from '../Core';
import { SETUP_API_VERSION, SETUP_ENDPOINT_PATH, SETUP_ENDPOINTS_API_VERSIONS } from './constants';
import { parseSearchParams } from '../Http/utils';
import { SessionContext } from './SessionContext';
import {
    abortSignalForAny,
    asPlainObject,
    createPromisor,
    deepFreeze,
    EMPTY_OBJECT,
    isAbortSignal,
    isPlainObject,
    isUndefined,
    noop,
    struct,
    withFreezeProxyHandlers,
} from '@integration-components/utils';
import type { EndpointHttpCallables, EndpointSuccessResponse, SessionObject, SetupContextObject, SetupResponse } from '../ConfigContext.types';
import type { EndpointName, SetupEndpoint } from '@integration-components/types/api/endpoints';
import type { HttpMethod, HttpOptions } from '../Http/types';
import { encodeAnalyticsEvent } from '../EventDispatcher/eventDispatcher/utils';

const BASE_URL_VERSION_PLACEHOLDER = '{version}';

/**
 * Standalone webapps advertise `baseUrl` with a `{version}` placeholder so the SDK keeps choosing the API version.
 * Splitting at the placeholder lets `http()` insert that version, with anything after it prefixed to the path.
 */
const resolveEndpointBaseUrl = (baseUrl: string, path: string) => {
    const index = baseUrl.indexOf(BASE_URL_VERSION_PLACEHOLDER);
    if (index < 0) return { loadingContext: baseUrl, path };
    const pathPrefix = baseUrl.slice(index + BASE_URL_VERSION_PLACEHOLDER.length);
    return { loadingContext: baseUrl.slice(0, index), path: `${pathPrefix}/${path}` };
};

// Declaration merging is used here to type runtime-defined class members
// without emitting class field initializers (which would conflict with
// constructor-time assignments). This pattern is also compatible with
// Playwright's babel transformer, which cannot parse `declare` class fields.
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging
export interface SetupContext {
    loadingContext?: Core<any>['loadingContext'];
    analyticsPayload?: Array<URLSearchParams> | undefined;
    analyticsEnabled?: boolean;
    refresh: (signal: AbortSignal) => Promise<void>;
    sendAnalyticsEvent: (payload: URLSearchParams) => void;
}

// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging
export class SetupContext {
    private _accounts: SetupContextObject['accounts'];
    private _accountsGeneration = 0;
    private _endpoints: SetupContextObject['endpoints'] = EMPTY_OBJECT;
    private _extraConfig: SetupContextObject['extraConfig'] = EMPTY_OBJECT;
    private _revokeEndpointsProxy = noop;

    private readonly _beforeHttp = async () => {
        // a no-op catch callback is used here (`noop`),
        // to silence unnecessary unhandled promise rejection warnings
        await this._refreshPromisor.promise.catch(noop);
    };

    private readonly _refreshPromisor = createPromisor(async (promisorSignal, signal?: AbortSignal | null | undefined) => {
        const abortSignal = isAbortSignal(signal) ? abortSignalForAny([signal, promisorSignal]) : promisorSignal;
        let setup: SetupResponse;
        try {
            setup = await this._fetchSetupEndpoint(abortSignal);
        } catch (error) {
            // Aborts only mean a newer refresh superseded this one, so they keep the cache.
            if (!abortSignal.aborted) this.invalidateAccounts();
            throw error;
        }
        const accountsGeneration = this._accountsGeneration;
        const accounts = this._accounts ?? (await this._fetchAccounts(setup, abortSignal));
        abortSignal.throwIfAborted();
        return { setup, accounts, accountsGeneration, abortSignal };
    });

    constructor(private readonly _session: SessionContext<SessionObject, any[]>) {
        // The initial deferred adopts the first refresh, including failures.
        this._refreshPromisor.promise.catch(noop);
        let _refreshPromise: Promise<void> | undefined;
        let _refreshSignal: AbortSignal | undefined;

        this.refresh = signal => {
            if (_refreshPromise && signal === _refreshSignal) return _refreshPromise;
            _refreshSignal = signal;
            this._refreshPromisor(signal).catch(noop);

            return (_refreshPromise ??= this._refreshPromisor.promise
                .finally(() => (_refreshPromise = undefined))
                .then(({ setup: { endpoints, ...rest }, accounts, accountsGeneration, abortSignal }) => {
                    this._resetEndpoints();
                    if (accountsGeneration === this._accountsGeneration && !abortSignal.aborted) {
                        this._accounts = accounts;
                    }
                    ({ proxy: this._endpoints, revoke: this._revokeEndpointsProxy } = this._getEndpointsProxy(endpoints));
                    this._extraConfig = deepFreeze(rest);
                    if (this.analyticsEnabled) {
                        this._setAnalyticsUserProfile()?.then(() => {
                            this.flushAnalyticsPayloads();
                        });
                    }
                }));
        };

        this.sendAnalyticsEvent = payload => {
            if (!this.analyticsEnabled) return;

            this.analyticsPayload = [...(this.analyticsPayload ?? []), payload];
            void this.flushAnalyticsPayloads();
        };
    }

    get endpoints() {
        return this._endpoints;
    }

    get accounts(): SetupContextObject['accounts'] {
        return this._accounts;
    }

    invalidateAccounts() {
        this._accountsGeneration++;
        this._accounts = undefined;
    }

    get extraConfig() {
        return this._extraConfig;
    }

    /**
     * Sends every queued analytics payload through the `sendTrackEvent` endpoint.
     * The queue is detached first, so concurrent flushes (e.g. a setup refresh
     * completing while a runtime event is sent) cannot deliver a payload twice.
     * Failed payloads are re-queued and retried on the next flush.
     */
    private async flushAnalyticsPayloads(): Promise<void> {
        const payloads = this.analyticsPayload;
        if (!payloads || payloads.length === 0) return;

        this.analyticsPayload = undefined;

        if (!this._endpoints?.sendTrackEvent) {
            // The setup endpoint has not resolved yet; keep the payloads queued for the next refresh.
            this.analyticsPayload = [...(this.analyticsPayload ?? []), ...payloads];
            return;
        }

        const retryPayload: URLSearchParams[] = [];
        await Promise.all(
            payloads.map((payload: URLSearchParams) => {
                return this._endpoints.sendTrackEvent!(
                    {
                        body: payload,
                        contentType: 'application/x-www-form-urlencoded',
                        keepalive: true,
                    },
                    EMPTY_OBJECT
                ).catch(() => {
                    retryPayload.push(payload);
                });
            })
        );

        if (retryPayload.length > 0) {
            this.analyticsPayload = [...(this.analyticsPayload ?? []), ...retryPayload];
        }
    }

    private _fetchSetupEndpoint(signal: AbortSignal) {
        return this._session.http(null, {
            method: 'POST',
            path: SETUP_ENDPOINT_PATH,
            apiVersion: SETUP_API_VERSION,
            errorLevel: 'fatal',
            loadingContext: this.loadingContext,
            signal,
        }) as Promise<SetupResponse>;
    }

    private async _fetchAccounts(setup: SetupResponse, signal: AbortSignal): Promise<NonNullable<SetupContextObject['accounts']>> {
        const endpoint = setup.endpoints.getAccounts;
        if (!endpoint?.url) throw new Error('The setup response is missing the accounts endpoint');

        const { baseUrl, method = 'GET', url } = endpoint;
        const httpOptions = {
            ...this._getHttpOptions(method as HttpMethod, url, { signal, errorLevel: 'fatal' }),
            ...(baseUrl && resolveEndpointBaseUrl(baseUrl, url)),
        };

        // Bypass the endpoint's setup-readiness wait: this request is itself part of setup readiness.
        const response = (await this._session.http(null, httpOptions)) as EndpointSuccessResponse<'getAccounts'>;
        if (!response.data.length || response.data.some(account => !account.accountKey)) {
            throw new Error('The accounts response does not contain valid account keys');
        }
        return Object.freeze(response.data.map(account => Object.freeze({ ...account })));
    }

    private async _setAnalyticsUserProfile() {
        const data = encodeAnalyticsEvent([{}]);
        if (this._endpoints.sendEngageEvent && data) {
            return this._endpoints.sendEngageEvent(
                {
                    body: data,
                    contentType: 'application/x-www-form-urlencoded',
                    keepalive: true,
                },
                EMPTY_OBJECT
            );
        }
        return;
    }

    private _getEndpointsProxy(endpoints: SetupEndpoint) {
        const availableEndpoints: Set<EndpointName> = new Set(Object.keys(endpoints) as (keyof typeof endpoints)[]);
        const sessionAwareEndpoints: SetupContextObject['endpoints'] = struct();
        let isActive = true;

        const revoke = () => {
            isActive = false;
            availableEndpoints.clear();
        };

        const proxy = new Proxy(
            EMPTY_OBJECT as typeof sessionAwareEndpoints,
            withFreezeProxyHandlers({
                get: <Endpoint extends EndpointName>(target: typeof sessionAwareEndpoints, endpoint: Endpoint, receiver: any) => {
                    if (!isActive || !availableEndpoints.has(endpoint)) {
                        return Reflect.get(target, endpoint, receiver);
                    }

                    const apiVersion = SETUP_ENDPOINTS_API_VERSIONS[endpoint];
                    const overrideHttpOptions: Partial<HttpOptions> = apiVersion ? { apiVersion } : EMPTY_OBJECT;

                    sessionAwareEndpoints[endpoint] ??= (() => {
                        const { baseUrl, method = 'GET', url } = endpoints[endpoint];
                        if (isUndefined(url || undefined)) return;

                        return (async (...args: Parameters<EndpointHttpCallables>) => {
                            const baseHttpOptions = this._getHttpOptions(method as HttpMethod, url!, ...args);
                            const httpOptions = {
                                ...baseHttpOptions,
                                ...overrideHttpOptions,
                                ...(baseUrl && resolveEndpointBaseUrl(baseUrl, baseHttpOptions.path)),
                            };
                            return this._session.http(this._beforeHttp, httpOptions) as Promise<EndpointSuccessResponse<Endpoint>>;
                        }) as EndpointHttpCallables<Endpoint>;
                    })()!;

                    return sessionAwareEndpoints[endpoint];
                },
            })
        );

        return { proxy, revoke };
    }

    private _getHttpOptions(method: HttpMethod, path: string, ...args: Parameters<EndpointHttpCallables>) {
        const { loadingContext } = this;
        const [request, requestParams] = args;
        const { path: pathParams, query: searchParams } = asPlainObject(requestParams as any);
        const params = searchParams && parseSearchParams(searchParams);
        const accountKey = isPlainObject(pathParams) ? pathParams.accountKey : undefined;

        if (path.includes('{accountKey}') && (typeof accountKey !== 'string' || !accountKey.trim())) {
            throw new Error('Missing required path parameter: accountKey');
        }

        if (isPlainObject(pathParams)) {
            for (const pathParamKey of Object.keys(pathParams)) {
                path = path.replace(`{${pathParamKey}}`, pathParams[pathParamKey]);
            }
        }

        return { loadingContext, ...request, method, params, path } as const;
    }

    private _resetEndpoints() {
        this._revokeEndpointsProxy();
        this._revokeEndpointsProxy = noop;
        this._endpoints = EMPTY_OBJECT;
    }
}

export default SetupContext;
