import { computed } from 'vue';
import { useConfigContext } from '@integration-components/core/vue';

/** Resolve the session account from the accounts retained after each setup call. */
export function useSessionAccountKey() {
    const config = useConfigContext();
    return computed(
        () => config.accounts?.find(account => account.accountType === 'BalanceAccountHolder')?.accountKey ?? config.accounts?.[0]?.accountKey
    );
}
