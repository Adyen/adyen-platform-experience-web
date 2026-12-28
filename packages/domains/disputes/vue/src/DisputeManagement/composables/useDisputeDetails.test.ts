// @vitest-environment jsdom

import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createApp, nextTick, shallowReactive, type App } from 'vue';
import { SESSION_ACCOUNT_HOLDER } from '@integration-components/testing/fixtures';
import type { ISessionAccount } from '@integration-components/types';
import { useDisputeDetails } from './useDisputeDetails';

const getDisputeDetail = vi.fn();
const config = shallowReactive({
    accounts: [SESSION_ACCOUNT_HOLDER] as ISessionAccount[] | undefined,
    endpoints: { getDisputeDetail },
});
vi.mock('@integration-components/core/vue', () => ({ useConfigContext: () => config }));

let app: App;
let target: HTMLDivElement;
let details: ReturnType<typeof useDisputeDetails>;
const props = shallowReactive({ disputeId: 'dispute-id', fetchEnabled: true });

beforeEach(() => {
    getDisputeDetail.mockReset().mockResolvedValue({ dispute: { pspReference: props.disputeId } });
    config.accounts = [SESSION_ACCOUNT_HOLDER];
    props.disputeId = 'dispute-id';
    props.fetchEnabled = true;
    target = document.createElement('div');
});
afterEach(() => app.unmount());

function mount() {
    app = createApp({
        setup() {
            details = useDisputeDetails(() => props);
            return () => null;
        },
    });
    app.mount(target);
}

test('fetches and refreshes details with the holder key', async () => {
    mount();
    await vi.waitFor(() => expect(details.data.value).toBeDefined());
    expect(getDisputeDetail).toHaveBeenCalledWith(expect.objectContaining({ signal: expect.any(AbortSignal) }), {
        path: { accountKey: SESSION_ACCOUNT_HOLDER.accountKey, disputePspReference: 'dispute-id' },
    });
    await details.refetch();
    expect(getDisputeDetail).toHaveBeenCalledTimes(2);
    expect(getDisputeDetail.mock.calls[1]![1]).toEqual(getDisputeDetail.mock.calls[0]![1]);
});

test('waits for the session account key before fetching details', async () => {
    config.accounts = undefined;
    mount();
    await nextTick();
    expect(getDisputeDetail).not.toHaveBeenCalled();
    config.accounts = [SESSION_ACCOUNT_HOLDER];
    await vi.waitFor(() => expect(getDisputeDetail).toHaveBeenCalledOnce());
});

test('aborts pending details when the account key is removed', async () => {
    let resolve: (value: unknown) => void = () => {};
    getDisputeDetail.mockImplementation(() => new Promise(result => (resolve = result)));
    mount();
    expect(details.isFetching.value).toBe(true);
    const signal = getDisputeDetail.mock.calls[0]![0].signal as AbortSignal;
    config.accounts = undefined;
    await nextTick();
    expect(signal.aborted).toBe(true);
    resolve({ dispute: { pspReference: 'stale' } });
    await nextTick();
    expect(details.data.value).toBeUndefined();
    expect(details.isFetching.value).toBe(false);
});

test('aborts pending details on unmount', () => {
    getDisputeDetail.mockReturnValue(new Promise(() => {}));
    mount();
    const signal = getDisputeDetail.mock.calls[0]![0].signal as AbortSignal;
    app.unmount();
    expect(signal.aborted).toBe(true);
});
