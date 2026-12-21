/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { decodeAnalyticsEvent as decodeEvent } from '@integration-components/testing';
import Core from './Core';
import { CDN_ENVIRONMENTS } from './constants';
import { SERVER_SIDE_INITIALIZATION_WARNING } from './runtime';
import { invalidateTranslationsCache } from './Localization/translationCache';

describe('Core', () => {
    const originalNodeEnv = process.env.NODE_ENV;

    beforeEach(() => {
        process.env.NODE_ENV = 'development';
        // The translations cache is shared module-wide, so every test starts with a clean cache.
        invalidateTranslationsCache();
    });

    afterEach(() => {
        process.env.NODE_ENV = originalNodeEnv;
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('owns the SDK localization instance', async () => {
        const core = new Core({
            locale: 'en-US',
            onSessionCreate: vi.fn(),
        });

        await core.initialize();

        expect(core.i18n.get('transactions.common.errors.updateFilters')).toBe('Try a different search or reset your filters, and we’ll try again.');
        expect(core.bentoLocalization.getTemplate('bento.alert.close')).toBe('Close');
    });

    it('should warn once when initialized server-side in development mode', async () => {
        vi.stubGlobal('window', undefined);

        const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const core = new Core({
            locale: 'en-US',
            onSessionCreate: vi.fn(),
        });

        await core.initialize();
        await core.initialize();

        const warningCalls = consoleWarnSpy.mock.calls.filter(([message]) => message === SERVER_SIDE_INITIALIZATION_WARNING);

        expect(warningCalls).toHaveLength(1);
    });

    it('should update every registered component', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        vi.stubGlobal('window', {});

        const core = new Core({
            locale: 'en-US',
            onSessionCreate: vi.fn(),
        });

        const components = ['first', 'second'].map(_id => ({
            _id,
            core,
            unmount: vi.fn(),
            update: vi.fn(),
        }));

        components.forEach(component => {
            core.registerComponent(component);
        });

        await core.update({ locale: 'de-DE' });

        components.forEach(component => {
            expect(component.update).toHaveBeenCalledOnce();
            expect(component.update).toHaveBeenCalledWith(expect.objectContaining({ locale: 'de-DE' }));
        });
    });

    it('applies its theme to a component root without changing the document theme', () => {
        const core = new Core({
            locale: 'en-US',
            onSessionCreate: vi.fn(),
            themeMode: 'dark',
        });
        const root = document.createElement('div');

        core.registerThemeRoot(root);

        expect(root.getAttribute('data-adyen-pe-theme')).toBe('dark');
        expect(document.documentElement.hasAttribute('data-adyen-pe-theme')).toBe(false);
    });

    it('keeps custom themes isolated between Core instances', async () => {
        const firstCore = new Core({
            locale: 'en-US',
            onSessionCreate: vi.fn(),
            themeMode: 'light',
            customTheme: { light: { primary: '#0050b3' } },
        });
        const secondCore = new Core({
            locale: 'en-US',
            onSessionCreate: vi.fn(),
            themeMode: 'dark',
            customTheme: { dark: { primary: '#84adff' } },
        });
        await Promise.all([firstCore.initialize(), secondCore.initialize()]);
        const firstRoot = document.createElement('div');
        const secondRoot = document.createElement('div');
        document.body.append(firstRoot, secondRoot);

        firstCore.registerThemeRoot(firstRoot);
        secondCore.registerThemeRoot(secondRoot);

        expect(getComputedStyle(firstRoot).getPropertyValue('--adyen-sdk-color-primary')).toBe('#0050b3');
        expect(firstRoot.hasAttribute('data-adyen-pe-theme')).toBe(false);
        expect(getComputedStyle(secondRoot).getPropertyValue('--adyen-sdk-color-primary')).toBe('#84adff');
        expect(secondRoot.getAttribute('data-adyen-pe-theme')).toBe('dark');
    });

    it('rejects a theme root already owned by another Core instance', async () => {
        const firstCore = new Core({
            locale: 'en-US',
            onSessionCreate: vi.fn(),
            customTheme: { light: { primary: '#0050b3' } },
        });
        const secondCore = new Core({
            locale: 'en-US',
            onSessionCreate: vi.fn(),
            themeMode: 'dark',
            customTheme: { dark: { primary: '#84adff' } },
        });
        await Promise.all([firstCore.initialize(), secondCore.initialize()]);
        const root = document.createElement('div');
        document.body.append(root);

        firstCore.registerThemeRoot(root);

        expect(() => secondCore.registerThemeRoot(root)).toThrow('already themed by another Core instance');
        secondCore.unregisterThemeRoot(root);
        expect(getComputedStyle(root).getPropertyValue('--adyen-sdk-color-primary')).toBe('#0050b3');
        expect(root.hasAttribute('data-adyen-pe-theme')).toBe(false);
    });

    it('updates the theme on every root registered to the Core instance', async () => {
        const core = new Core({
            locale: 'en-US',
            onSessionCreate: vi.fn(),
            themeMode: 'dark',
        });
        const firstRoot = document.createElement('div');
        const secondRoot = document.createElement('div');
        document.body.append(firstRoot, secondRoot);
        core.registerThemeRoot(firstRoot);
        core.registerThemeRoot(secondRoot);

        await core.update({
            themeMode: 'light',
            customTheme: { light: { background: '#f0f0f0' } },
        });

        expect(firstRoot.hasAttribute('data-adyen-pe-theme')).toBe(false);
        expect(secondRoot.hasAttribute('data-adyen-pe-theme')).toBe(false);
        expect(getComputedStyle(firstRoot).getPropertyValue('--adyen-sdk-color-background-primary')).toBe('#f0f0f0');
        expect(getComputedStyle(secondRoot).getPropertyValue('--adyen-sdk-color-background-primary')).toBe('#f0f0f0');
    });

    it('reports only applied theme modes to a mounted root until it unregisters', async () => {
        const core = new Core({ locale: 'en-US', onSessionCreate: vi.fn(), themeMode: 'dark' });
        const root = document.createElement('div');
        const onThemeMode = vi.fn();

        core.registerThemeRoot(root, onThemeMode);
        expect(onThemeMode).toHaveBeenLastCalledWith('dark');

        await expect(core.update({ themeMode: 'light', customTheme: { light: { primary: 'invalid' } } })).rejects.toThrow();
        expect(onThemeMode).toHaveBeenCalledOnce();

        await core.update({ themeMode: undefined });
        expect(onThemeMode).toHaveBeenLastCalledWith('light');

        core.unregisterThemeRoot(root);
        await core.update({ themeMode: 'dark' });
        expect(onThemeMode).toHaveBeenCalledTimes(2);
    });

    it.each([
        { theme: 'default', customTheme: undefined, firstError: new Error('First renderer failed') },
        { theme: 'custom', customTheme: { dark: { primary: '#84adff' } }, firstError: undefined },
    ])('applies the $theme theme to every root before rejecting with the first callback error', async ({ customTheme, firstError }) => {
        const core = new Core({ locale: 'en-US', onSessionCreate: vi.fn(), themeMode: 'light' });
        const lastRoot = document.createElement('div');
        const onThemeMode = vi.fn();
        core.registerThemeRoot(document.createElement('div'), mode => {
            if (mode === 'dark') throw firstError;
        });
        core.registerThemeRoot(document.createElement('div'), mode => {
            if (mode === 'dark') throw new Error('Second renderer failed');
        });
        core.registerThemeRoot(lastRoot, onThemeMode);

        await expect(core.update({ themeMode: 'dark', customTheme })).rejects.toBe(firstError);
        expect(onThemeMode).toHaveBeenLastCalledWith('dark');
        expect(lastRoot.getAttribute('data-adyen-pe-theme')).toBe('dark');
        expect(core.options.themeMode).toBe('dark');
        expect(core.options.customTheme).toBe(customTheme);

        await core.update({ themeMode: 'light' });
        expect(onThemeMode).toHaveBeenLastCalledWith('light');
        expect(lastRoot.hasAttribute('data-adyen-pe-theme')).toBe(false);
    });

    it('releases a theme root if its initial callback throws', () => {
        const core = new Core({ locale: 'en-US', onSessionCreate: vi.fn() });
        const root = document.createElement('div');
        const onThemeMode = () => {
            throw new Error('Cannot mount renderer');
        };

        expect(() => core.registerThemeRoot(root, onThemeMode)).toThrow('Cannot mount renderer');
        expect(root.hasAttribute('data-adyen-pe-theme-root')).toBe(false);
    });

    it('only skips component updates for non-empty theme-only patches', async () => {
        const core = new Core({
            locale: 'en-US',
            onSessionCreate: vi.fn(),
        });
        const component = {
            _id: 'component',
            core,
            update: vi.fn(),
            unmount: vi.fn(),
        };
        core.registerComponent(component);

        await core.update();
        expect(component.update).toHaveBeenCalledOnce();

        component.update.mockClear();
        await core.update({ themeMode: 'dark' });
        expect(component.update).not.toHaveBeenCalled();
    });

    it('preserves the current theme and options when theme generation fails', async () => {
        const customTheme = { dark: { primary: '#84adff' } };
        const core = new Core({
            locale: 'en-US',
            onSessionCreate: vi.fn(),
            themeMode: 'dark',
            customTheme,
        });
        await core.initialize();
        const root = document.createElement('div');
        document.body.append(root);
        core.registerThemeRoot(root);

        await expect(core.update({ themeMode: 'light', customTheme: { light: { primary: 'invalid' } } })).rejects.toThrow();

        expect(core.options.themeMode).toBe('dark');
        expect(core.options.customTheme).toBe(customTheme);
        expect(root.getAttribute('data-adyen-pe-theme')).toBe('dark');
        expect(getComputedStyle(root).getPropertyValue('--adyen-sdk-color-primary')).toBe('#84adff');
    });

    it('rejects invalid custom theme colors on initialize, before sending core events', async () => {
        const core = new Core({
            locale: 'en-US',
            onSessionCreate: vi.fn(),
            customTheme: { light: { primary: 'invalid' } },
        });
        const sendAnalyticsEvent = vi.spyOn(core.session, 'sendAnalyticsEvent');

        await expect(core.initialize()).rejects.toThrow('Invalid hex color');
        expect(sendAnalyticsEvent).not.toHaveBeenCalled();
    });

    it('recovers from an invalid construction theme once a valid theme is applied', async () => {
        const core = new Core({
            locale: 'en-US',
            onSessionCreate: vi.fn(),
            customTheme: { light: { primary: 'invalid' } },
        });

        await expect(core.initialize()).rejects.toThrow('Invalid hex color');
        await core.update({ customTheme: { light: { primary: '#0050b3' } } });
        await expect(core.initialize()).resolves.toBe(core);
    });

    it('waits for a custom theme before initialize resolves', async () => {
        const core = new Core({
            locale: 'en-US',
            onSessionCreate: vi.fn(),
            customTheme: { light: { primary: '#0050b3' } },
        });

        await core.initialize();

        const root = document.createElement('div');
        document.body.append(root);
        core.registerThemeRoot(root);

        expect(getComputedStyle(root).getPropertyValue('--adyen-sdk-color-primary')).toBe('#0050b3');
    });

    // Each catalog is served as one self-describing file per locale, under `locales/`.
    const createTranslationsFetchMock = () =>
        vi.fn().mockImplementation(async () => new Response(JSON.stringify({}), { headers: { 'Content-Type': 'application/json' } }));

    const requestedUrls = (fetchMock: ReturnType<typeof vi.fn>) => fetchMock.mock.calls.map(([url]) => String(url));

    it('requests each CDN translation catalog once per locale', async () => {
        vi.stubEnv('VITE_LOCAL_ASSETS', '');

        const fetchMock = createTranslationsFetchMock();
        vi.stubGlobal('fetch', fetchMock);

        const cdnTranslationsUrl = `${CDN_ENVIRONMENTS.test}/assets/translations`;
        const core = new Core({ locale: 'de-DE', onSessionCreate: vi.fn() });
        await core.initialize();

        // One SDK catalog + one Bento catalog, despite the constructor and setOptions
        // both re-assigning the same locale and customTranslations.
        expect(fetchMock).toHaveBeenCalledTimes(2);

        expect(requestedUrls(fetchMock).sort()).toEqual([
            `${cdnTranslationsUrl}/bento/locales/de-DE.json`,
            `${cdnTranslationsUrl}/locales/de-DE.json`,
        ]);

        // No-op updates do not re-request the catalogs.
        await core.update({});

        expect(fetchMock).toHaveBeenCalledTimes(2);

        // A locale change requests the new catalogs exactly once per localization.
        await core.update({ locale: 'fr-FR' });

        expect(fetchMock).toHaveBeenCalledTimes(4);
        expect(requestedUrls(fetchMock).slice(2).sort()).toEqual([
            `${cdnTranslationsUrl}/bento/locales/fr-FR.json`,
            `${cdnTranslationsUrl}/locales/fr-FR.json`,
        ]);

        // Switching back to a locale whose catalogs are still cached reuses the cached responses.
        await core.update({ locale: 'de-DE' });

        expect(fetchMock).toHaveBeenCalledTimes(4);
    });

    it('shares cached translation catalogs across Core instances and re-requests them after invalidation', async () => {
        vi.stubEnv('VITE_LOCAL_ASSETS', '');

        const fetchMock = createTranslationsFetchMock();
        vi.stubGlobal('fetch', fetchMock);

        const cdnTranslationsUrl = `${CDN_ENVIRONMENTS.test}/assets/translations`;
        const createCore = () => new Core({ locale: 'de-DE', onSessionCreate: vi.fn() });

        const firstCore = createCore();
        await firstCore.initialize();

        expect(fetchMock).toHaveBeenCalledTimes(2);

        // A second Core reuses the cached SDK and Bento catalogs for the same locale.
        const secondCore = createCore();
        await secondCore.initialize();

        expect(fetchMock).toHaveBeenCalledTimes(2);

        // After invalidation the next Core requests both catalogs again.
        invalidateTranslationsCache();

        const thirdCore = createCore();
        await thirdCore.initialize();

        expect(fetchMock).toHaveBeenCalledTimes(4);
        expect(requestedUrls(fetchMock).slice(2).sort()).toEqual([
            `${cdnTranslationsUrl}/bento/locales/de-DE.json`,
            `${cdnTranslationsUrl}/locales/de-DE.json`,
        ]);
    });

    describe('core event analytics', () => {
        it('sends "Initiated core" once on the first initialize and never on update', async () => {
            const core = new Core({ locale: 'en-US', onSessionCreate: vi.fn() });
            const sendAnalyticsEvent = vi.spyOn(core.session, 'sendAnalyticsEvent');

            expect(sendAnalyticsEvent).not.toHaveBeenCalled();

            await core.initialize();

            expect(sendAnalyticsEvent).toHaveBeenCalledOnce();

            const { event, properties } = decodeEvent(sendAnalyticsEvent.mock.calls[0]![0]);
            expect(event).toBe('Initiated core');
            expect(properties).toMatchObject({
                category: 'PIE',
                subCategory: 'Core',
                label: 'core',
                locale: 'en-US',
                buildType: 'test',
                hasCustomTheme: false,
            });
            expect(properties).not.toHaveProperty('themeMode');

            await core.initialize();
            await core.update({ locale: 'de-DE' });

            expect(sendAnalyticsEvent).toHaveBeenCalledOnce();
        });

        it('queues "Initiated core" ahead of the "Customized translation" event without dropping either', async () => {
            const core = new Core({
                locale: 'en-US',
                onSessionCreate: vi.fn(),
                translations: { 'en-US': { 'transactions.common.errors.updateFilters': 'Custom message.' } },
            });
            const sendAnalyticsEvent = vi.spyOn(core.session, 'sendAnalyticsEvent');

            await core.initialize();

            expect(sendAnalyticsEvent.mock.calls.map(([payload]) => decodeEvent(payload).event)).toEqual([
                'Initiated core',
                'Customized translation',
            ]);
        });

        it('snapshots the theme configuration in "Initiated core"', async () => {
            const core = new Core({
                locale: 'en-US',
                onSessionCreate: vi.fn(),
                themeMode: 'dark',
                customTheme: { dark: { primary: '#84adff' } },
                appearance: { titles: 'hidden' },
            });
            const sendAnalyticsEvent = vi.spyOn(core.session, 'sendAnalyticsEvent');

            await core.initialize();

            const { properties } = decodeEvent(sendAnalyticsEvent.mock.calls[0]![0]);
            expect(properties).toMatchObject({
                themeMode: 'dark',
                hasCustomTheme: true,
                customThemeVariables: ['primary'],
                appearance: ['titles'],
                appearanceTitles: 'hidden',
            });
        });

        it('does not send core events when analytics is disabled', async () => {
            const core = new Core({ locale: 'en-US', onSessionCreate: vi.fn(), analytics: { enabled: false } });
            const sendAnalyticsEvent = vi.spyOn(core.session, 'sendAnalyticsEvent');

            await core.initialize();
            await core.update({ themeMode: 'dark' });

            expect(sendAnalyticsEvent).not.toHaveBeenCalled();
        });

        it('sends "Updated theme (runtime)" on each runtime theme change, never on construction', async () => {
            const core = new Core({ locale: 'en-US', onSessionCreate: vi.fn(), themeMode: 'dark' });
            const sendAnalyticsEvent = vi.spyOn(core.session, 'sendAnalyticsEvent');

            await core.initialize();

            // The construction theme is the initial theme, so only Initiated core has fired.
            expect(sendAnalyticsEvent.mock.calls.map(([payload]) => decodeEvent(payload).event)).toEqual(['Initiated core']);

            await core.update({ themeMode: 'dark' });
            // An identical mode is not a change.
            expect(sendAnalyticsEvent).toHaveBeenCalledOnce();

            await core.update({ themeMode: 'light' });

            expect(sendAnalyticsEvent).toHaveBeenCalledTimes(2);
            const { event, properties } = decodeEvent(sendAnalyticsEvent.mock.calls[1]![0]);
            expect(event).toBe('Updated theme (runtime)');
            expect(properties).toMatchObject({
                category: 'PIE',
                subCategory: 'Core',
                theme: 'light',
                previousTheme: 'dark',
                components: [],
            });
        });

        it('compares custom themes by value, not by reference', async () => {
            const core = new Core({
                locale: 'en-US',
                onSessionCreate: vi.fn(),
                themeMode: 'dark',
                customTheme: { dark: { primary: '#84adff' } },
            });
            const sendAnalyticsEvent = vi.spyOn(core.session, 'sendAnalyticsEvent');
            const sentEvents = () => sendAnalyticsEvent.mock.calls.map(([payload]) => decodeEvent(payload).event);

            await core.initialize();
            await core.update({ customTheme: { dark: { primary: '#84adff' } } });

            expect(sentEvents()).toEqual(['Initiated core']);

            await core.update({ customTheme: { dark: { primary: '#0050b3' } } });

            expect(sentEvents()).toEqual(['Initiated core', 'Updated theme (runtime)']);
        });

        it('treats a theme change before initialize as a runtime update of the construction theme', async () => {
            const core = new Core({ locale: 'en-US', onSessionCreate: vi.fn(), themeMode: 'dark' });
            const sendAnalyticsEvent = vi.spyOn(core.session, 'sendAnalyticsEvent');

            await core.update({ themeMode: 'light' });

            expect(sendAnalyticsEvent).toHaveBeenCalledOnce();
            expect(decodeEvent(sendAnalyticsEvent.mock.calls[0]![0]).properties).toMatchObject({ theme: 'light', previousTheme: 'dark' });
        });

        it('records the registered components in "Updated theme (runtime)"', async () => {
            const core = new Core({ locale: 'en-US', onSessionCreate: vi.fn() });
            const sendAnalyticsEvent = vi.spyOn(core.session, 'sendAnalyticsEvent');

            core.registerComponent({ _id: 'first', core, type: 'transactions', update: vi.fn(), unmount: vi.fn() });
            core.registerComponent({ _id: 'second', core, type: 'capitalOffer', update: vi.fn(), unmount: vi.fn() });

            await core.initialize();
            await core.update({ customTheme: { dark: { primary: '#84adff' } }, themeMode: 'dark' });

            const themeEvents = sendAnalyticsEvent.mock.calls
                .map(([payload]) => decodeEvent(payload))
                .filter(({ event }) => event === 'Updated theme (runtime)');

            expect(themeEvents).toHaveLength(1);
            expect(themeEvents[0]!.properties.components).toEqual(['transactions', 'capitalOffer']);
        });
    });
});
