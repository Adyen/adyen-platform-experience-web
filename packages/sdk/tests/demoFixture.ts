import { httpGet } from '@integration-components/core';
import { demoComponent } from '../src/demoRuntime';

export { updateDemo } from '../src/demoRuntime';

// Private entry: exercise the actual Core HTTP binding, including a deliberately unmatched request.
export const Fixture = demoComponent({
    default: {
        loadHandlers: async () => [],
        create: core => ({
            async mount(target) {
                const loadingContext = core.loadingContext;
                await httpGet({ loadingContext, path: '/balanceAccounts' });
                await httpGet({ loadingContext, path: '/unmatched' }).catch(error => {
                    target.textContent = error.errorCode;
                });
            },
            remove: () => {},
        }),
    },
});
