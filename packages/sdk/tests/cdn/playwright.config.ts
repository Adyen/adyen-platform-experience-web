import { defineConfig } from '@playwright/test';
import config from '../../../../playwright.config';

export default defineConfig({
    ...config,
    testDir: '.',
    fullyParallel: false,
    reporter: 'list',
    use: { ...config.use, headless: true, serviceWorkers: 'block' },
    projects: [{ name: 'standalone' }, { name: 'with-production' }],
    webServer: undefined, // Test the distribution, not Storybook.
});
