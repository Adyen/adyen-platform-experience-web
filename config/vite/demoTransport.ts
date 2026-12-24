import { fileURLToPath } from 'node:url';
import { normalizePath, type Plugin } from 'vite';

const httpModule = normalizePath(fileURLToPath(new URL('../../packages/shared/core/src/Http/http.ts', import.meta.url)));
const demoFetchModule = normalizePath(fileURLToPath(new URL('../../packages/sdk/src/demoFetch.ts', import.meta.url)));
const demoEntry = normalizePath(fileURLToPath(new URL('../../packages/sdk/src/demo.ts', import.meta.url)));
const embeddedActions = '/packages/domains/capital/vue/src/CapitalOverview/components/EmbeddedActions.vue';
const kycHttp = /\/@adyen\/kyc-components\/dist\/http-[\w-]+\.js$/;
const kycTerms = /\/@adyen\/kyc-components\/dist\/useTermsOfServiceStatus-[\w-]+\.js$/;
export const kycTags = ['adyen-business-financing', 'adyen-terms-of-service-management'];
export const demoTag = (tag: string) => tag.replace(/^adyen-/, 'adyen-demo-');
const kycEntry = (tag: string) => `/@adyen/kyc-components/dist/${tag}.js`;
const demoDependency =
    /(?:^|\/)(?:mocks|fixtures|msw|@mswjs|packages\/shared\/testing|packages\/domains\/[^/]+\/demo)(?:\/|$)|\/packages\/sdk\/src\/demo/;

export function rewriteKycTags(code: string) {
    for (const tag of kycTags) {
        const opening = new RegExp(`<${tag}(?=[\\s/>])`, 'g');
        if (!opening.test(code)) throw new Error(`Missing Capital KYC element: ${tag}`);
        code = code.replace(opening, `<${demoTag(tag)}`).replace(new RegExp(`</${tag}(?=\\s*>)`, 'g'), `</${demoTag(tag)}`);
    }
    return code;
}

export const demoTransport = (): Plugin => ({
    name: 'demo-transport',
    apply: 'build',
    enforce: 'pre',
    resolveId(source) {
        return source === 'virtual:adyen-demo-fetch' ? demoFetchModule : null;
    },
    transform(code, path) {
        // The browser reuses the first registration of a custom element. Keep both
        // the demo KYC registrations and their Vue consumers separate from live ones.
        if (path.endsWith(embeddedActions)) return rewriteKycTags(code);
        const tag = kycTags.find(name => path.endsWith(kycEntry(name)));
        if (tag) {
            const registration = new RegExp(`(registerEmbed\\(\\w+, )"${tag}"`);
            if (!registration.test(code)) this.error(`Missing KYC registration for ${tag}`);
            return code.replace(registration, `$1"${demoTag(tag)}"`);
        }
        if (kycTerms.test(path)) {
            // KYC shares its query client across elements. Give each application
            // its own signature state while preserving prefix-based invalidation.
            for (const name of ['termsOfServiceStatus', 'termsOfServiceAcceptanceInfos']) {
                const key = `queryKey: ["${name}"]`;
                if (!code.includes(key)) this.error(`Unrecognized KYC query: ${name}`);
                code = code.replace(key, `queryKey: ["${name}", rootLegalEntityId.value]`);
            }
            return code;
        }
        if (path !== httpModule) {
            if (!kycHttp.test(path)) return null;
            // The installed KYC SDK has no transport prop. Fail closed on package layout or HTTP client changes.
            if (!code.includes('await fetch(url, request)') || /\b(?:window|globalThis)\.fetch\b|XMLHttpRequest/.test(code)) {
                this.error('Unrecognized KYC HTTP transport');
            }
        }

        // Shadow fetch only inside Core's and KYC's HTTP modules. The handlers import Core themselves,
        // so loading them eagerly would introduce a cycle during module initialization.
        const binding = `const fetch = async (...args) => (await import('virtual:adyen-demo-fetch')).demoFetch(...args);`;
        return { code: `${binding}\n${code}`, map: null };
    },
    generateBundle(_, bundle) {
        const modules = Object.values(bundle).flatMap(chunk => (chunk.type === 'chunk' ? chunk.moduleIds : []));
        if (!modules.includes(demoFetchModule)) this.error('Demo build is missing its local HTTP transport.');
        if (!modules.includes(demoEntry)) return; // The private transport fixture has no Capital components.
        // Vue may inline the consumer or split its template into a virtual module.
        const graph = [...this.getModuleIds()].map(normalizePath);
        if (!graph.some(id => id.endsWith(embeddedActions))) this.error('Missing Capital KYC consumer');
        if (!modules.some(id => kycHttp.test(id))) this.error('Missing demo KYC HTTP transport');
        if (!modules.some(id => kycTerms.test(id))) this.error('Missing demo KYC terms queries');
        for (const tag of kycTags) {
            if (!modules.some(id => id.endsWith(kycEntry(tag)))) this.error(`Missing KYC registration for ${tag}`);
        }
    },
});

export const rejectDemoDependencies = (): Plugin => ({
    name: 'reject-demo-dependencies',
    apply: 'build',
    generateBundle() {
        // Check the whole graph, including lazy, external and tree-shaken dependencies.
        for (const id of this.getModuleIds()) {
            if (demoDependency.test(normalizePath(id))) {
                this.error(`Production SDK includes demo dependency "${id}".`);
            }
        }
    },
});
