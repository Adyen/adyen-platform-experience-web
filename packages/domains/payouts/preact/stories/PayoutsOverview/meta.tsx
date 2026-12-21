import { Meta } from '@storybook/preact';
import { ElementProps, enabledDisabledCallbackRadioControls } from '@integration-components/testing/storybook-helpers';
import { PayoutsOverview } from '../../src';

export const PayoutsOverviewMeta: Meta<ElementProps<typeof PayoutsOverview>> = {
    title: 'screens/Payouts',
    argTypes: {
        onFiltersChanged: enabledDisabledCallbackRadioControls('onFiltersChanged', ['Passed', 'Not Passed']),
        onRecordSelection: {
            ...enabledDisabledCallbackRadioControls('onRecordSelection'),
            description: 'Receives balanceAccountId, date, currencyCode, and showModal. The built-in details modal forwards the selected currency.',
        },
        onContactSupport: enabledDisabledCallbackRadioControls('onContactSupport'),
        preferredLimit: { type: 'number', min: 1, max: 100 },
        hideTitle: { type: 'boolean' },
        allowLimitSelection: { type: 'boolean' },
    },
    args: {
        allowLimitSelection: true,
        component: PayoutsOverview,
    },
    parameters: {
        controls: {
            sort: 'alpha',
        },
    },
};
