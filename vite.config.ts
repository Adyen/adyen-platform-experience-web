// eslint-disable import/no-extraneous-dependencies
import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import vue from '@vitejs/plugin-vue';
import { visualizer } from 'rollup-plugin-visualizer';
import { realApiProxies } from './endpoints/realApiProxies';
import { getBuildEnvDefines } from './config/defines/build-env';
import { rewriteBentoCssVariables } from './config/vite/rewriteBentoCssVariables';
import { getEnvironment } from './envs/getEnvs';
import packageJson from './package.json';

const KYC_CUSTOM_ELEMENT_TAGS = ['adyen-business-financing', 'adyen-terms-of-service-management'];

export default defineConfig(({ mode }) => {
    const externalDependencies = Object.keys(packageJson.dependencies);
    const isAnalyseMode = mode === 'analyse';
    const isUmdBuild = mode === 'umd';
    const isTestMode = mode === 'test';
    const isUnitCoverage = process.env.UNIT_LOGIC_COVERAGE === 'true';
    const coverageExtensions = isUnitCoverage ? 'ts' : '{ts,vue}';

    const { api, app } = getEnvironment(mode);

    const assetsDir = resolve(__dirname, 'packages/shared/assets/src');
    const translationsDir = resolve(__dirname, 'packages/shared/core/src/translations');
    const translationsIndexFile = resolve(translationsDir, 'index.ts');
    const translationsLocalFile = resolve(translationsDir, 'local.ts');

    const shouldExcludeAsset = (id: string) => {
        if (!isUmdBuild && externalDependencies.includes(id)) {
            return true;
        }

        // Allow the core translation index (which embeds the English catalog) to be bundled.
        if (id === translationsIndexFile) {
            return false;
        }

        // Exclude all other files from the assets directory.
        if (id === translationsLocalFile || id.startsWith(assetsDir)) {
            return true;
        }

        return false;
    };

    return {
        build: {
            minify: true,
            lib: {
                name: 'AdyenPlatformExperienceWeb',
                // The UMD bundle must include every domain component (and its styles), so it uses the
                // same barrel as the npm build (packages/sdk/src/index.ts). The root src/index.ts entry only
                // pulls in core + global styles and cannot re-export the domains itself, because shared/lib
                // re-exports root src/, which would create a circular re-export.
                entry: resolve(__dirname, isUmdBuild ? './packages/sdk/src/index.ts' : './src/index.ts'),
                fileName: (format, entryName) => {
                    return entryName.includes('node_modules')
                        ? `${format}/${entryName.replace('node_modules', 'external')}.js`
                        : `${format}/${entryName}.js`;
                },
            },
            rollupOptions: {
                external: shouldExcludeAsset,
                output: [
                    {
                        format: 'es',
                        preserveModules: !isUmdBuild,
                        preserveModulesRoot: 'src',
                        sourcemap: false,
                        indent: false,
                    },
                    isUmdBuild
                        ? {
                              name: 'AdyenPlatformExperienceWeb',
                              format: 'umd',
                              sourcemap: true,
                              indent: false,
                              globals: {
                                  'core-js': 'core',
                              },
                          }
                        : { format: 'cjs', sourcemap: true, indent: false },
                ],
            },
            outDir: resolve(__dirname, './dist'),
            emptyOutDir: !isUmdBuild,
        },
        css: {
            preprocessorOptions: {
                scss: {
                    api: 'modern-compiler',
                    silenceDeprecations: ['legacy-js-api'],
                    loadPaths: [resolve(__dirname, 'src'), resolve(__dirname, 'node_modules')],
                },
            },
        },
        define: getBuildEnvDefines(mode),
        json: {
            stringify: true,
        },
        preview: {
            host: app.host,
            port: app.port,
            proxy: undefined,
        },
        server: {
            host: app.host,
            port: app.port,
            proxy: realApiProxies(api, mode),
        },
        test: {
            root: resolve(__dirname, '.'),
            include: [
                'src/**/*.{test,spec}.?(c|m)[jt]s?(x)',
                'config/**/*.{test,spec}.?(c|m)[jt]s?(x)',
                'scripts/check-publish-contract/**/*.{test,spec}.?(c|m)[jt]s?(x)',
                'scripts/process-translations/**/*.{test,spec}.?(c|m)[jt]s?(x)',
                'scripts/upload-assets/**/*.{test,spec}.?(c|m)[jt]s?(x)',
                'packages/domains/*/{domain,vue}/src/**/*.{test,spec}.?(c|m)[jt]s?(x)',
                'packages/sdk/src/**/*.{test,spec}.?(c|m)[jt]s?(x)',
                'packages/shared/*/src/**/*.{test,spec}.?(c|m)[jt]s?(x)',
                'packages/tools/*/scripts/**/*.{test,spec}.?(c|m)[jt]s?(x)',
                'packages/tools/cli/src/**/*.{test,spec}.?(c|m)[jt]s?(x)',
            ],
            setupFiles: [resolve(__dirname, './config/setupTests.ts')],
            coverage: {
                provider: 'v8',
                all: true,
                include: [
                    'src/**/*.ts',
                    'packages/sdk/src/**/*.ts',
                    `packages/domains/*/{domain,vue}/src/**/*.${coverageExtensions}`,
                    `packages/shared/{composables-vue,core,utils}/src/**/*.${coverageExtensions}`,
                ],
                exclude: [
                    '**/*.{test,spec}.{ts,vue}',
                    '**/*.stories.{ts,vue}',
                    '**/__testing__/**',
                    '**/testing/**',
                    '**/index.ts',
                    '**/constants.ts',
                    '**/types.ts',
                    '**/*.d.ts',
                    'packages/shared/testing/**',
                    'packages/shared/types/**',
                ],
                reporter: ['lcov', 'text', 'json-summary', 'json'],
                reportsDirectory: resolve(__dirname, isUnitCoverage ? 'coverage-unit' : 'coverage'),
                // Uncomment next line once we reach 80% of coverage
                //thresholds: 80,
                reportOnFailure: true,
            },
            sequence: {
                hooks: 'parallel',
            },
        },
        plugins: [
            vue({
                template: {
                    compilerOptions: {
                        isCustomElement: tag => KYC_CUSTOM_ELEMENT_TAGS.includes(tag),
                    },
                },
            }),
            !isTestMode && rewriteBentoCssVariables(),
            isAnalyseMode &&
                visualizer({
                    title: 'Adyen Platform bundle visualizer',
                    gzipSize: true,
                    open: true,
                }),
        ],
    };
});
