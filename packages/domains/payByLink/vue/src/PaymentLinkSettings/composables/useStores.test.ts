// @vitest-environment jsdom

import { afterEach, expect, test, vi } from 'vitest';
import { createApp, nextTick, reactive, type App } from 'vue';
import { useConfigContext } from '@integration-components/core/vue';
import { SESSION_ACCOUNT_HOLDER } from '@integration-components/testing/fixtures';
import { useStores } from './useStores';

vi.mock('@integration-components/core/vue', () => ({ useConfigContext: vi.fn() }));

let app: App | undefined;
afterEach(() => app?.unmount());

test('clears account-bound stores and selection before loading a replacement account', async () => {
    const getPayByLinkStores = vi.fn().mockResolvedValueOnce({ data: [{ storeId: 'old-store' }] });
    let resolveStores!: (data: { data: { storeId: string }[] }) => void;
    getPayByLinkStores.mockImplementationOnce(
        () =>
            new Promise<{ data: { storeId: string }[] }>(resolve => {
                resolveStores = resolve;
            })
    );
    const config = reactive({ accounts: [SESSION_ACCOUNT_HOLDER], endpoints: { getPayByLinkStores } });
    vi.mocked(useConfigContext).mockReturnValue(config as unknown as ReturnType<typeof useConfigContext>);
    let stores!: ReturnType<typeof useStores>;
    app = createApp({
        setup() {
            stores = useStores();
            return () => null;
        },
    });
    app.mount(document.createElement('div'));
    await vi.waitFor(() => expect(stores.selectedStore.value).toBe('old-store'));

    const accountKey = 'BalanceAccountHolder.replacement';
    config.accounts = [{ ...SESSION_ACCOUNT_HOLDER, accountKey }];
    await nextTick();
    expect(stores.selectedStore.value).toBeUndefined();
    expect(stores.allStores.value).toBeUndefined();
    expect(getPayByLinkStores.mock.lastCall?.[1]).toEqual({ path: { accountKey } });

    resolveStores({ data: [{ storeId: 'new-store' }] });
    await vi.waitFor(() => expect(stores.selectedStore.value).toBe('new-store'));

    config.accounts = [];
    await nextTick();
    expect(stores.selectedStore.value).toBeUndefined();
    expect(stores.allStores.value).toBeUndefined();
    expect(getPayByLinkStores).toHaveBeenCalledTimes(2);
});

test('still refetches when the endpoint changes without resetting the same-account selection', async () => {
    const getPayByLinkStores = vi.fn().mockResolvedValue({ data: [{ storeId: 'store-1' }, { storeId: 'store-2' }] });
    const config = reactive({ accounts: [SESSION_ACCOUNT_HOLDER], endpoints: { getPayByLinkStores } });
    vi.mocked(useConfigContext).mockReturnValue(config as unknown as ReturnType<typeof useConfigContext>);
    let stores!: ReturnType<typeof useStores>;
    app = createApp({
        setup() {
            stores = useStores();
            return () => null;
        },
    });
    app.mount(document.createElement('div'));
    await vi.waitFor(() => expect(stores.selectedStore.value).toBe('store-1'));
    stores.setSelectedStore('store-2');

    const replacementEndpoint = vi.fn().mockResolvedValue({ data: [{ storeId: 'store-1' }, { storeId: 'store-2' }] });
    config.endpoints.getPayByLinkStores = replacementEndpoint;
    await vi.waitFor(() => expect(replacementEndpoint).toHaveBeenCalledTimes(1));
    expect(stores.selectedStore.value).toBe('store-2');
    expect(replacementEndpoint.mock.lastCall?.[1]).toEqual({ path: { accountKey: SESSION_ACCOUNT_HOLDER.accountKey } });
});

test('ignores a late stores response after the account changes', async () => {
    let resolveStores!: (data: { data: { storeId: string }[] }) => void;
    const getPayByLinkStores = vi
        .fn()
        .mockImplementationOnce(
            () =>
                new Promise<{ data: { storeId: string }[] }>(resolve => {
                    resolveStores = resolve;
                })
        )
        .mockResolvedValueOnce({ data: [{ storeId: 'new-store' }] });
    const config = reactive({ accounts: [SESSION_ACCOUNT_HOLDER], endpoints: { getPayByLinkStores } });
    vi.mocked(useConfigContext).mockReturnValue(config as unknown as ReturnType<typeof useConfigContext>);
    let stores!: ReturnType<typeof useStores>;
    app = createApp({
        setup() {
            stores = useStores();
            return () => null;
        },
    });
    app.mount(document.createElement('div'));
    const oldSignal = getPayByLinkStores.mock.calls[0]?.[0]?.signal as AbortSignal;

    config.accounts = [{ ...SESSION_ACCOUNT_HOLDER, accountKey: 'BalanceAccountHolder.replacement' }];
    await vi.waitFor(() => expect(stores.selectedStore.value).toBe('new-store'));
    expect(oldSignal.aborted).toBe(true);

    resolveStores({ data: [{ storeId: 'old-store' }] });
    await nextTick();
    expect(stores.selectedStore.value).toBe('new-store');
    expect(stores.allStores.value?.map(store => store.id)).toEqual(['new-store']);
});
