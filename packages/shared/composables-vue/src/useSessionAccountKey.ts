import { computed } from 'vue';
import { useConfigContext } from '@integration-components/core/vue';
import resolveSessionAccountKey from '@integration-components/core/session/utils/resolveSessionAccountKey';

/** Resolve the session account from the accounts retained after each setup call. */
export function useSessionAccountKey() {
    const config = useConfigContext();
    return computed(() => resolveSessionAccountKey(config.accounts));
}
