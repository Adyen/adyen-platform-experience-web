import { Meta } from '@storybook/preact';
import { ElementProps, enabledDisabledCallbackRadioControls } from '@integration-components/testing/storybook-helpers';
import { PayoutDetails } from '../../src';

export const PayoutDetailsMeta: Meta<ElementProps<typeof PayoutDetails>> = {
    title: 'screens/PayoutDetails',
    argTypes: {
        onContactSupport: enabledDisabledCallbackRadioControls('onContactSupport'),
        hideTitle: { type: 'boolean' },
        date: { type: 'string' },
        currencyCode: {
            type: 'string',
            description:
                'Optional payout currency for the details request. Pass currencyCode from PayoutsOverview.onRecordSelection with id and date.',
        },
        id: { type: 'string' },
        balanceAccountId: {
            table: {
                disable: true,
            },
        },
    },
    args: {
        component: PayoutDetails,
    },
    parameters: {
        controls: {
            sort: 'alpha',
        },
    },
    decorators: [Story => <div className="compact-component-wrapper">{Story()}</div>],
};
