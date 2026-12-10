import SetupContext from './SetupContext';
import AuthSessionSpecification from './AuthSessionSpecification';
import { ERR_SESSION_REFRESH_ABORTED, EVT_SESSION_EXPIRED, EVT_SESSION_READY, SessionContext } from './SessionContext';
import { boolOrFalse, boolOrTrue, createErrorContainer, createPromisor, createWatchlist, isFunction } from '@integration-components/utils';

import type { OnErrorHandler } from '../types';

export class AuthSession {
    private _canSkipSessionRefresh = false;
    private _refreshPromisorSignal: AbortSignal | undefined;
    private _sessionIsFrozen = false;
    private _sessionSourceChanged = false;

    private readonly _errorContainer = createErrorContainer();
    private readonly _specification = new AuthSessionSpecification();
    private readonly _sessionContext = new SessionContext(this._specification);
    private readonly _setupContext = new SetupContext(this._sessionContext);

    private readonly _refreshPromisor = createPromisor(async (signal, skipSessionRefreshIfPossible = false) => {
        let authStateChanged = !this._refreshPromisorSignal;
        let isLatestRefresh = this._refreshPromisorSignal === (this._refreshPromisorSignal = signal);
        const onlySetupRefresh = boolOrFalse(skipSessionRefreshIfPossible) && this._canSkipSessionRefresh;

        if (authStateChanged) {
            authStateChanged = false;
            this._errorContainer.reset();
            this._onAuthStateChanged();
        }

        try {
            await (onlySetupRefresh ? this._setupContext : this._sessionContext)
                .refresh(signal)
                .finally(() => (isLatestRefresh = this._refreshPromisorSignal === signal));
        } catch (ex) {
            if (!isLatestRefresh) return;
            if (!signal.aborted && (onlySetupRefresh || ex !== ERR_SESSION_REFRESH_ABORTED)) {
                this._errorContainer.set(ex);
            }
            authStateChanged = !onlySetupRefresh;
        } finally {
            if (authStateChanged || (onlySetupRefresh && isLatestRefresh)) {
                this._refreshPromisorSignal = undefined;
                this._onAuthStateChanged();
            }
        }
    });

    private readonly _watchlist = createWatchlist({
        accounts: () => this._setupContext.accounts,
        endpoints: () => this._setupContext.endpoints,
        extraConfig: () => this._setupContext.extraConfig,
        hasError: () => this._errorContainer.hasError,
        isExpired: () => this._sessionContext.isExpired,
        isFrozen: () => this._sessionIsFrozen,
        refreshing: () => !!this._refreshPromisorSignal,
    });

    public readonly freeze = () => {
        this._sessionIsFrozen = true;
        this._watchlist.on.resume = undefined;
        this._watchlist.cancelSubscriptions();
    };

    public readonly http = this._sessionContext.http.bind(this._sessionContext, null);
    public readonly refresh = this._refresh.bind(this);
    public readonly subscribe = this._watchlist.subscribe;

    constructor() {
        this._watchlist.on.resume = () => {
            const unlisteners = [
                this._sessionContext.on(EVT_SESSION_EXPIRED, () => {
                    this._canSkipSessionRefresh = false;
                    this._onAuthStateChanged();
                }),

                this._sessionContext.on(EVT_SESSION_READY, () => {
                    this._sessionSourceChanged = false;
                    void this._refresh((this._canSkipSessionRefresh = true));
                }),
            ];

            this._watchlist.on.idle = () => {
                this._watchlist.on.idle = undefined;
                unlisteners.forEach(unlisten => unlisten());
                unlisteners.length = 0;
            };

            if (!this.context.refreshing && (this._sessionSourceChanged || boolOrTrue(this.context.isExpired))) {
                this._refresh();
            }
        };
    }

    get context() {
        return this._watchlist.snapshot;
    }

    set loadingContext(loadingContext: typeof this._setupContext.loadingContext) {
        if (this._setupContext.loadingContext === loadingContext) return;
        this._setupContext.loadingContext = loadingContext;
        this._invalidateAccounts();
    }

    set analyticsPayload(payload: Array<URLSearchParams>) {
        this._setupContext.analyticsPayload = payload;
    }

    set analyticsEnabled(analyticsEnabled: boolean) {
        this._setupContext.analyticsEnabled = analyticsEnabled;
    }

    /**
     * Sends a core analytics event through the setup session: immediately when the
     * setup endpoints are live, otherwise queued until the setup endpoint resolves.
     */
    public readonly sendAnalyticsEvent = (payload: URLSearchParams) => this._setupContext.sendAnalyticsEvent(payload);

    set errorHandler(errorHandler: OnErrorHandler | null) {
        this._specification.errorHandler = errorHandler;
    }

    set onSessionCreate(onSessionCreate: typeof this._specification.onSessionCreate) {
        if (this._specification.onSessionCreate === onSessionCreate) return;

        this._specification.onSessionCreate = onSessionCreate;
        this._invalidateAccounts();
    }

    private _invalidateAccounts() {
        this._setupContext.invalidateAccounts();
        this._sessionSourceChanged = true;
        this._canSkipSessionRefresh = false;
        this._onAuthStateChanged();
        if (!this._watchlist.idle && isFunction(this._specification.onSessionCreate)) this._refresh();
    }

    private _onAuthStateChanged() {
        this._watchlist.requestNotification();
    }

    private _refresh(skipSessionRefreshIfPossible = false) {
        void this._refreshPromisor(skipSessionRefreshIfPossible);
    }
}

export default AuthSession;
