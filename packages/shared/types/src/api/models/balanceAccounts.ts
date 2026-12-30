import { Schema } from '../utils';
import { components } from '../resources/BalanceAccountsResourceV1';
import { components as balanceComponents } from '../resources/BalancesResourceV1';

export type IBalanceAccountBase = Schema<components, 'BalanceAccountBase'>;
export type IBalance = Schema<balanceComponents, 'Balance'>;
