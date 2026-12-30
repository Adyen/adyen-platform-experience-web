import { operations as accountsOps } from './resources/AccountsResourceV1';
import { operations as balanceAccountsOps } from './resources/BalanceAccountsResourceV1';
import { operations as balancesOps } from './resources/BalancesResourceV1';
import { operations as payoutsOps } from './resources/PayoutsResourceV1';
import { operations as transactionsV1Ops } from './resources/TransactionsResourceV1';
import { operations as transactionsV2Ops, components as transactionsV2Components } from './resources/TransactionsResourceV2';
import { operations as reportsOps } from './resources/ReportsResourceV1';
import { operations as disputesOps } from './resources/DisputesResourceV1';
import { operations as capitalGrantOfferOps } from './resources/CapitalGrantOffersResourceV2';
import { operations as capitalGrantsOps } from './resources/CapitalGrantsResourceV1';
import { operations as capitalMissingActionsOps } from './resources/CapitalMissingActionsResourceV1';
import { operations as capitalStateOps } from './resources/CapitalStateResourceV1';
import { operations as cashOutOps } from './resources/CashOutResourceV1';
import { operations as analyticsOps } from './resources/PlatformComponentsUxdsResourceV1';
import { operations as payByLinkOps } from './resources/PayByLinkResourceV1';
import { operations as onboardingConfigurationOps } from './resources/OnboardingConfigurationResourceV1';
import { components as setupComponents } from './resources/SetupResourceV2';

// Keep accountKey optional during the migration without changing generated contracts.
type WithOptionalAccountKey<Operation> = Operation extends { parameters: { path: infer Path } }
    ? 'accountKey' extends keyof Path
        ? Omit<Operation, 'parameters'> & {
              parameters: Omit<Operation['parameters'], 'path'> & {
                  path: Omit<Path, 'accountKey'> & Partial<Pick<Path, 'accountKey'>>;
              };
          }
        : Operation
    : Operation;

// The backend temporarily omits statuses from its OpenAPI query schemas.
type WithTransactionStatuses<Operation> = Operation extends { parameters: infer Parameters }
    ? Omit<Operation, 'parameters'> & {
          parameters: {
              [Parameter in keyof Parameters]: Parameter extends 'query'
                  ? Exclude<Parameters[Parameter], undefined> & { statuses?: transactionsV2Components['schemas']['Status'][] }
                  : Parameters[Parameter];
          };
      }
    : Operation;

type GeneratedEndpointsOperations = accountsOps &
    analyticsOps &
    balanceAccountsOps &
    balancesOps &
    capitalGrantOfferOps &
    capitalGrantsOps &
    capitalMissingActionsOps &
    capitalStateOps &
    cashOutOps &
    onboardingConfigurationOps &
    payoutsOps &
    reportsOps &
    Omit<transactionsV1Ops, keyof transactionsV2Ops> &
    transactionsV2Ops &
    disputesOps &
    payByLinkOps & {};

export type EndpointsOperations = {
    [Endpoint in keyof GeneratedEndpointsOperations]: WithOptionalAccountKey<
        Endpoint extends 'downloadTransactions' | 'getTransactions' | 'getTransactionTotals'
            ? WithTransactionStatuses<GeneratedEndpointsOperations[Endpoint]>
            : GeneratedEndpointsOperations[Endpoint]
    >;
};

export type EndpointName = Extract<keyof EndpointsOperations, setupComponents['schemas']['EndpointName']>;

type CSVEndpoints = 'downloadReport' | 'downloadTransactions';
// TODO: Remove exception for expirePayByLinkPaymentLink after BE changes the response from 200 to 204
type JSONEndpoints = Exclude<EndpointName, DownloadStreamEndpoint | 'expirePayByLinkPaymentLink'>;

export type DownloadStreamEndpoint = CSVEndpoints | 'downloadDefenseDocument';
export type EndpointDownloadStreamData = { blob: Blob; filename?: string };
export type EndpointJSONData<T extends JSONEndpoints> = EndpointsOperations[T]['responses'][200]['content']['application/json'];

export type EndpointData<T extends EndpointName> = T extends DownloadStreamEndpoint
    ? EndpointDownloadStreamData
    : T extends JSONEndpoints
      ? EndpointJSONData<T>
      : never;

export type SetupEndpointResponse = setupComponents['schemas']['SetupEndpointResponse'];

export type SetupEndpoint = Record<EndpointName, SetupEndpointResponse>;

export type OperationParameters<Operation extends keyof EndpointsOperations> = EndpointsOperations[Operation] extends { parameters: infer P }
    ? P
    : never;

export type ExtractResponseType<T> = T extends {
    responses: {
        200: {
            content: {
                [key: string]: infer R;
            };
        };
    };
}
    ? R
    : never;

export type SuccessResponse<Op extends keyof EndpointsOperations> = ExtractResponseType<EndpointsOperations[Op]>;
