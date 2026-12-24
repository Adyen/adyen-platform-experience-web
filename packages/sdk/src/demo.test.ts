/**
 * @vitest-environment jsdom
 */
import { afterEach, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import type { Core } from '@integration-components/core';
import { demoComponent, updateDemo } from './demoRuntime';
import { demoFetch } from './demoFetch';

const api = 'https://platform-components-external-test.adyen.com/platform-components-external/api/v1';
const mount = vi.fn();
const remove = vi.fn();
const create = vi.fn((_core: Core) => ({ mount, remove }));
const loadHandlers = vi.fn(async () => [http.get(`${api}/sample`, () => HttpResponse.json({ sample: true }))]);
const alternate = vi.fn((_core: Core) => ({ mount, remove }));
const Fixture = demoComponent({
    default: { create, loadHandlers },
    alternate: { label: 'Alternate', create: alternate, loadHandlers: async () => [] },
});

afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
});

it('discovers registered scenarios and rejects unknown IDs and missing targets synchronously', () => {
    expect(Fixture.scenarios).toEqual([{ id: 'default' }, { id: 'alternate', label: 'Alternate' }]);
    expect(() => new Fixture({ scenario: 'missing' })).toThrow(RangeError);
    expect(() => new Fixture({ scenario: 'constructor' })).toThrow(RangeError);
    expect(() => new Fixture().mount('#missing')).toThrow('Mount target');
    expect(create).not.toHaveBeenCalled();
    expect(loadHandlers).not.toHaveBeenCalled();
});

it('shares one Core, orders updates and cancels pending mounts on remount or removal', async () => {
    const target = document.createElement('div');
    target.id = 'fixture';
    document.body.append(target);
    const first = new Fixture();
    new Fixture().mount(target).unmount();
    void updateDemo({ locale: 'de-DE' });
    expect(first.mount(document.body).mount('#fixture')).toBe(first);
    const second = new Fixture({ scenario: 'alternate' }).mount(target);
    await vi.waitFor(() => expect(mount).toHaveBeenCalledTimes(2));
    expect(mount.mock.calls).toEqual([[target], [target]]);
    const core = create.mock.calls[0]![0];
    expect(alternate.mock.calls[0]![0]).toBe(core);
    expect(core.options.locale).toBe('de-DE');
    first.mount(target).unmount();
    expect(remove).toHaveBeenCalledOnce();
    second.unmount();
    await updateDemo({ locale: 'en-US' });
    expect(mount).toHaveBeenCalledTimes(2);
});

it('ignores missing and empty updates without refreshing mounted components', async () => {
    const fixture = new Fixture().mount(document.body);
    await vi.waitFor(() => expect(create).toHaveBeenCalledOnce());
    const core = create.mock.calls[0]![0];
    const component = { _id: 'preview', core, update: vi.fn(), unmount: vi.fn() };
    core.registerComponent(component);
    try {
        await updateDemo();
        await updateDemo(null);
        await updateDemo({});
        expect(component.update).not.toHaveBeenCalled();
    } finally {
        core.remove(component);
        fixture.unmount();
    }
});

it('keeps a shared shadow host themed until the last unmount and recovers from failed updates', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = host.attachShadow({ mode: 'open' });
    const first = root.appendChild(document.createElement('div'));
    const second = root.appendChild(document.createElement('div'));
    await expect(updateDemo({ customTheme: { light: { primary: 'invalid' } } })).rejects.toThrow();
    void updateDemo({ themeMode: 'dark' });
    const a = new Fixture().mount(first);
    const b = new Fixture().mount(second);
    await vi.waitFor(() => expect(host.getAttribute('data-adyen-pe-theme')).toBe('dark'));
    a.unmount().unmount();
    await updateDemo({ themeMode: 'light', customTheme: { light: { primary: '#0f766e' } } });
    expect(host.hasAttribute('data-adyen-pe-theme')).toBe(false);
    expect(getComputedStyle(host).getPropertyValue('--adyen-sdk-color-primary')).toBe('#0f766e');
    b.unmount();
    expect(getComputedStyle(host).getPropertyValue('--adyen-sdk-color-primary')).toBe('');
});

it('serves common handlers, loads only mounted scenarios on demand and never falls back to the network', async () => {
    const network = vi.fn();
    vi.stubGlobal('fetch', network);
    const a = new Fixture().mount(document.body);
    const b = new Fixture({ scenario: 'default' }).mount(document.body);
    await vi.waitFor(() => expect(mount).toHaveBeenCalledTimes(2));
    expect((await demoFetch(`${api}/setup`, { method: 'POST' })).ok).toBe(true);
    expect(loadHandlers).not.toHaveBeenCalled();
    expect(await (await demoFetch(`${api}/sample`)).json()).toEqual({ sample: true });
    expect(loadHandlers).toHaveBeenCalledOnce();
    a.unmount();
    expect((await demoFetch(`${api}/sample`)).ok).toBe(true);
    expect(loadHandlers).toHaveBeenCalledOnce();
    b.unmount();
    expect((await demoFetch(`${api}/sample`)).status).toBe(501);
    a.mount(document.body);
    await vi.waitFor(() => expect(mount).toHaveBeenCalledTimes(3));
    expect((await demoFetch(`${api}/sample`)).ok).toBe(true);
    expect(loadHandlers).toHaveBeenCalledTimes(2);
    a.unmount();
    expect(network).not.toHaveBeenCalled();
});

it('keeps healthy demos working and retries only the failed loader without remounting', async () => {
    const error = new Error('Handler chunk unavailable');
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const retry = vi.fn(async () => [http.get(`${api}/other`, () => HttpResponse.json({ recovered: true }))]).mockRejectedValueOnce(error);
    const Other = demoComponent({ default: { create, loadHandlers: retry } });
    const healthy = new Fixture().mount(document.body);
    const other = new Other().mount(document.body);
    try {
        await vi.waitFor(() => expect(mount).toHaveBeenCalledTimes(2));
        expect(await (await demoFetch(`${api}/sample`)).json()).toEqual({ sample: true });
        expect(log).toHaveBeenCalledWith(expect.any(String), error);
        expect(await (await demoFetch(`${api}/other`)).json()).toEqual({ recovered: true });
        expect(retry).toHaveBeenCalledTimes(2);
        expect(loadHandlers).toHaveBeenCalledOnce();
    } finally {
        healthy.unmount();
        other.unmount();
    }
});

it.each(['initial mount', 'refresh'])('releases a demo when its async %s rejects', async phase => {
    const error = new Error('Mount failed');
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const AsyncDemo = demoComponent({
        default: {
            create,
            loadHandlers: async refresh => [
                http.post(`${api}/refresh`, () => {
                    refresh();
                    return HttpResponse.json({});
                }),
            ],
        },
    });
    if (phase === 'refresh') mount.mockResolvedValueOnce(undefined);
    mount.mockRejectedValueOnce(error);
    const demo = new AsyncDemo().mount(document.body);
    try {
        await vi.waitFor(() => expect(create).toHaveBeenCalledOnce());
        if (phase === 'refresh') expect((await demoFetch(`${api}/refresh`, { method: 'POST' })).ok).toBe(true);
        await vi.waitFor(() => expect(remove).toHaveBeenCalledOnce());
        expect(log).toHaveBeenCalledWith(expect.any(String), error);
        expect((await demoFetch(`${api}/refresh`, { method: 'POST' })).status).toBe(501);
    } finally {
        demo.unmount();
    }
});
