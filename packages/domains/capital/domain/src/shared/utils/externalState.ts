import { AuthSession, CdnFetcher } from '@integration-components/core';
import { EMPTY_OBJECT } from '@integration-components/utils';
import resolveSessionAccountKey from '@integration-components/core/session/utils/resolveSessionAccountKey';
import sessionReady from '@integration-components/core/session/utils/sessionReady';
import { getSupportedRegions } from './regions';
import { getEnhancedCapitalState } from './state';

export type ExternalCapitalState =
    | { isAvailable: false }
    | {
          isAvailable: true;
          isRegionSupported: false;
      }
    | {
          isAvailable: true;
          isRegionSupported: true;
          hasCapital: boolean;
          hasRenewableCapital: boolean;
          dynamicOfferConfig?: {
              minAmount: number;
              maxAmount: number;
              currency: string;
          };
      };

export const getExternalCapitalState = async (session: AuthSession, getCdnConfig?: CdnFetcher): Promise<ExternalCapitalState> => {
    await sessionReady(session);
    const { accounts, endpoints } = session.context;
    const accountKey = resolveSessionAccountKey(accounts);
    if (!accountKey) return { isAvailable: false };
    const { getCapitalState } = endpoints;
    const [capitalStateResponse, supportedRegions] = await Promise.all([
        getCapitalState?.(EMPTY_OBJECT, { path: { accountKey } }).catch(() => undefined),
        getSupportedRegions(getCdnConfig),
    ]);

    const capitalState = getEnhancedCapitalState(capitalStateResponse, supportedRegions);
    const isAvailable = !!capitalState;

    if (!isAvailable) {
        return { isAvailable };
    }

    const { dynamicOfferConfig, isRegionSupported, hasGrants, renewableGrants } = capitalState;

    if (!isRegionSupported) {
        return { isAvailable, isRegionSupported };
    }

    return {
        isAvailable,
        isRegionSupported,
        hasCapital: hasGrants,
        hasRenewableCapital: !!renewableGrants.length,
        dynamicOfferConfig: dynamicOfferConfig && {
            minAmount: dynamicOfferConfig.minAmount.value,
            maxAmount: dynamicOfferConfig.maxAmount.value,
            currency: dynamicOfferConfig.minAmount.currency,
        },
    };
};
