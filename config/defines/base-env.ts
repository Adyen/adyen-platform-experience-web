import { getEnvironment } from '../../envs/getEnvs.ts';
import { SDK_VERSION } from '../version.ts';

/**
 * How integrators load the SDK, reported in analytics. Describes the delivery channel rather than
 * the bundle format, so the value stays stable if the script build moves away from UMD.
 */
export const getBundleType = (mode: string) => {
    if (mode === 'cdn') return 'script-tag';
    if (mode === 'production') return 'npm';
    return mode;
};

export const getBaseEnvDefines = (mode: string) => {
    const { api, app } = getEnvironment(mode);
    const { session } = api;

    const isDevelopment = mode === 'development';
    // The local-env mode runs against a local backend, so it needs the configured loading context too.
    const usesLoadingContext = isDevelopment || mode === 'local-env';
    const isTestEnv = process.env.TEST_ENV === '1';
    const localAssets = app.useCdn === 'true' ? null : isDevelopment || isTestEnv;
    const testCdnAssets = isDevelopment || app.useTestCdn === 'true' ? true : null;

    return {
        'process.env.BUNDLE_TYPE': JSON.stringify(getBundleType(mode)),
        'process.env.SDK_VERSION': JSON.stringify(SDK_VERSION),
        'process.env.SESSION_ACCOUNT_HOLDER': JSON.stringify(session.accountHolder || null),
        'process.env.SESSION_AUTO_REFRESH': JSON.stringify(isDevelopment ? session.autoRefresh === 'true' || null : undefined),
        'process.env.SESSION_MAX_AGE_MS': JSON.stringify(isDevelopment ? session.maxAgeMs || null : undefined),
        'process.env.SESSION_PERMISSIONS': JSON.stringify(session.permissions || null),
        'process.env.SESSION_REAUTH_THROTTLE_MS': JSON.stringify(isDevelopment ? session.reauthThrottleMs || null : undefined),
        'process.env.TEST_ENV': JSON.stringify(process.env.TEST_ENV),
        'process.env.USE_CDN': JSON.stringify(app.useCdn ?? null),
        'process.env.VITE_APP_LOADING_CONTEXT': JSON.stringify(usesLoadingContext ? app.loadingContext || null : null),
        'process.env.VITE_APP_PORT': JSON.stringify(app.port || null),
        'process.env.VITE_APP_URL': JSON.stringify(process.env.DEPLOY_PRIME_URL?.replace('main--', '') || app.url || null),
        'process.env.VITE_LOCAL_ASSETS': JSON.stringify(localAssets),
        'process.env.VITE_MODE': JSON.stringify(process.env.VITE_MODE ?? mode),
        'process.env.VITE_TEST_CDN_ASSETS': JSON.stringify(testCdnAssets),
    };
};
