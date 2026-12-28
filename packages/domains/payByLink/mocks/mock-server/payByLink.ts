import { http, HttpResponse, PathParams } from 'msw';
import {
    withDelay,
    capitalComponentManage,
    compareDates,
    CROSS_DOMAIN_ENDPOINTS,
    disputesComponentManage,
    getPaginationLinks,
    payByLinkComponentManageLinks,
    payByLinkComponentView,
    payoutsOverviewComponentView,
    reportsOverviewComponentView,
    transactionsOverviewComponentManageRefunds,
    transactionsOverviewComponentView,
} from '@integration-components/testing/msw';
import { PAY_BY_LINK_ENDPOINTS } from '../endpoints';
import type {
    IPaymentLinkConfiguration,
    IPaymentLinkCreateRequest,
    IPaymentLinkSettingsRequest,
    IPaymentLinkStatusGroup,
} from '@integration-components/types';
import { createPaymentLinkState } from './paymentLinkState';
import {
    PAY_BY_LINK_FILTERS,
    STORES,
    PAY_BY_LINK_CONFIGURATION,
    CURRENCIES,
    COUNTRIES,
    INSTALLMENTS,
    PAY_BY_LINK_SETTINGS,
    STORE_THEME,
    getPaymentLinkDetails,
    getPaymentLinkItemsByStatusGroup,
    expirePaymentLink,
} from '../mock-data/payByLink';
import { AdyenPlatformExperienceError, ErrorTypes } from '@integration-components/core';

export const PAY_BY_LINK_ERRORS = {
    // (Invalid ID)
    INVALID_ID: new AdyenPlatformExperienceError(
        ErrorTypes.ERROR,
        '769ac4ce59f0f159ad672d38d3291e91',
        undefined,
        '29_001',
        [{ name: 'paymentLinkId', value: 'PL...', message: 'Must be a valid payment link ID' }],
        '422'
    ),
    // (Too Many Stores)
    TOO_MANY_STORES: new AdyenPlatformExperienceError(
        ErrorTypes.ERROR,
        '769ac4ce59f0f159ad672d38d3291e91',
        undefined,
        '29_001',
        [{ name: 'storeIds', value: '', message: 'Number of stores must be less or equal than 20' }],
        '422'
    ),
    // (Invalid Terms URL)
    INVALID_TERMS_URL: new AdyenPlatformExperienceError(
        ErrorTypes.ERROR,
        '769ac4ce59f0f159ad672d38d3291e91',
        'Internal error',
        '00_500',
        undefined,
        '500'
    ),
    // (Amount Too High)
    INVALID_FIELDS: new AdyenPlatformExperienceError(
        ErrorTypes.ERROR,
        'c1687a5dab2d374ba9e1831aa88f3288',
        'he request is missing required fields or contains invalid data.',
        '29_001',
        [{ name: 'amount', value: '', message: 'invalid_amount' }],
        '422'
    ),
};

const mockPayByLinkEndpoints = PAY_BY_LINK_ENDPOINTS;
const networkError = false;
const defaultPaginationLimit = 10;

const getStoreForRequestPathParams = (params: PathParams) => {
    const store = STORES.find(store => store.storeId === params.id);
    if (!store) throw HttpResponse.json({ error: 'Cannot find store' }, { status: 404 });
    return store;
};

export const payByLinkOverviewMockedResponses = {
    tooManyStores: {
        handlers: [
            http.get(
                mockPayByLinkEndpoints.list,
                withDelay(() => {
                    return HttpResponse.json({ ...PAY_BY_LINK_ERRORS.TOO_MANY_STORES, status: 422, detail: 'detail' }, { status: 422 });
                })
            ),
        ],
    },
    emptyList: {
        handlers: [
            http.get(
                mockPayByLinkEndpoints.list,
                withDelay(() => {
                    return HttpResponse.json({ data: [], _links: {} }, { status: 200 });
                })
            ),
        ],
    },
    storeNetworkError: {
        handlers: [
            http.get(
                CROSS_DOMAIN_ENDPOINTS.stores,
                withDelay(() => HttpResponse.error())
            ),
        ],
    },
    filtersNetworkError: {
        handlers: [
            http.get(
                mockPayByLinkEndpoints.filters,
                withDelay(() => HttpResponse.error())
            ),
        ],
    },
    storesMisconfiguration: {
        handlers: [
            http.get(
                CROSS_DOMAIN_ENDPOINTS.stores,
                withDelay(() => {
                    return HttpResponse.json({ data: [], _links: {} }, { status: 200 });
                })
            ),
        ],
    },

    filterError: {
        handlers: [
            http.get(
                mockPayByLinkEndpoints.filters,
                withDelay(() => {
                    return HttpResponse.error();
                })
            ),
        ],
    },
};

export const paymentLinkCreationMockedResponses = {
    loading: {
        handlers: [
            http.get(
                CROSS_DOMAIN_ENDPOINTS.stores,
                withDelay(() => {
                    return HttpResponse.json({ data: STORES });
                }, 1500)
            ),
            http.get(
                mockPayByLinkEndpoints.configuration,
                withDelay(({ params }) => {
                    return HttpResponse.json(PAY_BY_LINK_CONFIGURATION[params.storeId as keyof typeof PAY_BY_LINK_CONFIGURATION]);
                }, 1500)
            ),
            http.post(
                mockPayByLinkEndpoints.create,
                withDelay(() => {
                    return HttpResponse.json({
                        url: 'https://pay.adyen/links/12345',
                        expireAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
                        paymentLinkId: 'PLTEST001',
                    });
                }, 1500)
            ),
        ],
    },
    optionalSelectFields: {
        handlers: [
            http.get(
                mockPayByLinkEndpoints.configuration,
                withDelay(() => {
                    const config = PAY_BY_LINK_CONFIGURATION.STORE_NY_001;
                    return HttpResponse.json({
                        ...config,
                        linkType: { ...config.linkType, required: false },
                        linkValidity: { ...config.linkValidity, required: false },
                        countryCode: { ...config.countryCode, required: false },
                        shopperLocale: { ...config.shopperLocale, required: false },
                    });
                })
            ),
        ],
    },
    singleOptions: {
        handlers: [
            http.get(
                mockPayByLinkEndpoints.configuration,
                withDelay(() => {
                    return HttpResponse.json<IPaymentLinkConfiguration>({
                        ...PAY_BY_LINK_CONFIGURATION.STORE_NY_001,
                        currency: { required: true, options: ['EUR'] },
                        linkType: { required: false, options: ['singleUse'] },
                        linkValidity: { required: true, options: [{ quantity: 24, durationUnit: 'hour', type: 'fixed' }] },
                        countryCode: { required: true, options: ['ES'] },
                        shopperLocale: { required: false, options: ['es-ES'] },
                        phoneNumber: { required: false },
                    });
                })
            ),
            http.get(
                mockPayByLinkEndpoints.countries,
                withDelay(() => {
                    return HttpResponse.json({ data: [{ countryCode: 'ES', countryName: 'Spain' }] });
                })
            ),
            http.get(
                '/datasets/languages.json',
                withDelay(() => {
                    return HttpResponse.json([{ text: 'Español', value: 'es-ES' }]);
                })
            ),
        ],
    },
    disallowedPrefilledOptions: {
        handlers: [
            http.get(
                mockPayByLinkEndpoints.configuration,
                withDelay(() => {
                    return HttpResponse.json<IPaymentLinkConfiguration>({
                        ...PAY_BY_LINK_CONFIGURATION.STORE_NY_001,
                        currency: { required: true, options: ['USD', 'GBP'] },
                        linkType: { required: true, options: ['singleUse'] },
                        linkValidity: {
                            required: true,
                            options: [
                                { quantity: 24, durationUnit: 'hour', type: 'fixed' },
                                { quantity: 30, durationUnit: 'day', type: 'fixed' },
                            ],
                        },
                        countryCode: { required: false, options: ['US', 'GB'] },
                        shopperLocale: { required: false, options: ['es-ES', 'fr-FR'] },
                    });
                })
            ),
            http.get(
                mockPayByLinkEndpoints.countries,
                withDelay(() => {
                    return HttpResponse.json({
                        data: COUNTRIES.filter(({ countryCode }) => ['GB', 'MX', 'US'].includes(countryCode)),
                    });
                })
            ),
            http.get(
                '/datasets/languages.json',
                withDelay(() => {
                    return HttpResponse.json([
                        { text: 'English (US)', value: 'en-US' },
                        { text: 'Español', value: 'es-ES' },
                        { text: 'Français', value: 'fr-FR' },
                    ]);
                })
            ),
        ],
    },
    submitNetworkError: {
        handlers: [
            http.post(
                mockPayByLinkEndpoints.create,
                withDelay(() => {
                    return HttpResponse.error();
                })
            ),
        ],
    },
    submitInvalidFields: {
        handlers: [
            http.post(
                mockPayByLinkEndpoints.create,
                withDelay(() => {
                    return HttpResponse.json(PAY_BY_LINK_ERRORS.INVALID_FIELDS, { status: 422 });
                })
            ),
        ],
    },
    configError: {
        handlers: [
            http.get(
                mockPayByLinkEndpoints.configuration,
                withDelay(() => {
                    return HttpResponse.error();
                })
            ),
        ],
    },
    countryDatasetError: {
        handlers: [
            http.get(
                CROSS_DOMAIN_ENDPOINTS.datasetsCountries,
                withDelay(() => {
                    return HttpResponse.error();
                })
            ),
        ],
    },
    countriesError: {
        handlers: [
            http.get(
                mockPayByLinkEndpoints.countries,
                withDelay(() => {
                    return HttpResponse.error();
                })
            ),
        ],
    },
};

export const paymentLinkDetailsMockedResponses = {
    redacted: {
        handlers: [
            http.get(
                mockPayByLinkEndpoints.details,
                withDelay(({ params }) => {
                    const { id } = params;
                    if (!id) {
                        return HttpResponse.json({ error: 'Payment link ID is required' }, { status: 400 });
                    }
                    const refinedId = Array.isArray(id) && id.length ? id[0] : id;
                    return HttpResponse.json(getPaymentLinkDetails(refinedId, true), { status: 200 });
                })
            ),
        ],
    },
    errorDetails: {
        handlers: [
            http.get(
                mockPayByLinkEndpoints.details,
                withDelay(() => {
                    return HttpResponse.error();
                })
            ),
        ],
    },
    errorDetailsServerError: {
        handlers: [
            http.get(
                mockPayByLinkEndpoints.details,
                withDelay(() => {
                    return HttpResponse.json(
                        { title: 'Internal Server Error', requestId: '769ac4ce59f0f159ad672d38d3291e91', status: 500 },
                        { status: 500 }
                    );
                })
            ),
        ],
    },
    errorDetailsUnprocessableEntity: {
        handlers: [
            http.get(
                mockPayByLinkEndpoints.details,
                withDelay(() => {
                    return HttpResponse.json(
                        {
                            type: 'https://docs.adyen.com/errors/unprocessable-entity',
                            errorCode: '30_102',
                            title: 'Unprocessable Entity',
                            detail: 'Payment link not found',
                            requestId: '769ac4ce59f0f159ad672d38d3291e91',
                            status: 422,
                        },
                        { status: 422 }
                    );
                })
            ),
        ],
    },
    errorExpiration: {
        handlers: [
            http.post(
                mockPayByLinkEndpoints.expire,
                withDelay(() => {
                    return HttpResponse.error();
                })
            ),
        ],
    },
};

export const paymentLinkThemesMockedResponses = {
    themeError: {
        handlers: [
            http.get(
                mockPayByLinkEndpoints.themes,
                withDelay(() => {
                    return HttpResponse.error();
                })
            ),
        ],
    },

    saveThemesError: {
        handlers: [
            http.post(
                mockPayByLinkEndpoints.themes,
                withDelay(() => {
                    return HttpResponse.error();
                })
            ),
        ],
    },
};

export const paymentLinkSettingsMockedResponses = {
    termsAndConditionsError: {
        handlers: [
            http.get(
                mockPayByLinkEndpoints.settings,
                withDelay(() => {
                    return HttpResponse.error();
                })
            ),
        ],
    },

    saveSettingsError: {
        handlers: [
            http.post(
                mockPayByLinkEndpoints.settings,
                withDelay(() => {
                    return HttpResponse.error();
                })
            ),
        ],
    },

    permissionError: {
        handlers: [
            http.post(
                CROSS_DOMAIN_ENDPOINTS.setup,
                withDelay(() => {
                    return HttpResponse.json({
                        endpoints: {
                            ...transactionsOverviewComponentView,
                            ...transactionsOverviewComponentManageRefunds,
                            ...reportsOverviewComponentView,
                            ...payoutsOverviewComponentView,
                            ...capitalComponentManage,
                            ...disputesComponentManage,
                            ...payByLinkComponentView,
                            ...payByLinkComponentManageLinks,
                        },
                    });
                })
            ),
        ],
    },
};

const paymentLinkHandlers = (state?: ReturnType<typeof createPaymentLinkState>) => [
    // GET /stores
    http.get(
        CROSS_DOMAIN_ENDPOINTS.stores,
        withDelay(({ request }) => {
            if (networkError) {
                return HttpResponse.json({ error: 'Network error' }, { status: 500 });
            }

            const url = new URL(request.url);
            const cursor = url.searchParams.get('cursor');
            const limit = url.searchParams.get('limit') ? Number.parseInt(url.searchParams.get('limit')!, 10) : defaultPaginationLimit;

            const startIndex = cursor ? Number.parseInt(cursor, 10) : 0;
            const endIndex = Math.min(startIndex + limit, STORES.length);
            const data = STORES.slice(startIndex, endIndex);

            const links = getPaginationLinks(startIndex, limit, STORES.length);

            return HttpResponse.json({
                _links: links,
                data,
            });
        })
    ),

    // GET /paybylink/paymentLinks/{storeId}/configuration
    http.get(
        mockPayByLinkEndpoints.configuration,
        withDelay(({ params }) => {
            if (networkError) {
                return HttpResponse.json({ error: 'Network error' }, { status: 500 });
            }
            const { storeId } = params;
            if (!storeId) {
                return HttpResponse.json({ error: 'Store ID is required' }, { status: 400 });
            }
            const config = PAY_BY_LINK_CONFIGURATION[storeId as keyof typeof PAY_BY_LINK_CONFIGURATION];
            if (!config) {
                return HttpResponse.json({ error: 'Store not found' }, { status: 404 });
            }
            return HttpResponse.json(config);
        })
    ),

    // POST /paybylink/paymentLinks/{storeId}
    http.post(
        mockPayByLinkEndpoints.create,
        withDelay(async ({ request, params }) => {
            if (networkError) {
                return HttpResponse.json({ error: 'Network error' }, { status: 500 });
            }

            if (state) {
                const storeId = String(params.storeId);
                if (!STORES.some(store => store.storeId === storeId)) return HttpResponse.json({ error: 'Store not found' }, { status: 404 });
                return HttpResponse.json(state.createLink(storeId, (await request.json()) as IPaymentLinkCreateRequest));
            }

            const now = new Date();
            const expiration = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
            const url = 'https://pay.adyen/links/12345';

            return HttpResponse.json({
                url,
                expireAt: expiration.toISOString(),
                paymentLinkId: 'PLTEST001',
            });
        })
    ),

    // GET /currencies
    http.get(
        mockPayByLinkEndpoints.currencies,
        withDelay(() => {
            if (networkError) {
                return HttpResponse.json({ error: 'Network error' }, { status: 500 });
            }

            return HttpResponse.json({
                data: CURRENCIES,
            });
        })
    ),

    // GET /countries
    http.get(
        mockPayByLinkEndpoints.countries,
        withDelay(() => {
            if (networkError) {
                return HttpResponse.json({ error: 'Network error' }, { status: 500 });
            }

            return HttpResponse.json({
                data: COUNTRIES,
            });
        })
    ),

    // GET /paybylink/installments
    http.get(
        mockPayByLinkEndpoints.installments,
        withDelay(() => {
            if (networkError) {
                return HttpResponse.json({ error: 'Network error' }, { status: 500 });
            }

            return HttpResponse.json({
                data: INSTALLMENTS,
            });
        })
    ),

    // GET /paybylink/settings/{storeId}
    http.get(
        mockPayByLinkEndpoints.settings,
        withDelay(({ params }) => {
            if (networkError) {
                return HttpResponse.json({ error: 'Network error' }, { status: 500 });
            }

            const { storeId } = params;

            if (!storeId) {
                return HttpResponse.json({ error: 'Store ID is required' }, { status: 400 });
            }
            const settings = state ? state.settings.get(String(storeId)) : PAY_BY_LINK_SETTINGS[storeId as keyof typeof PAY_BY_LINK_SETTINGS];

            if (!settings) {
                return HttpResponse.json({ error: 'Store not found' }, { status: 404 });
            }

            return HttpResponse.json(settings);
        })
    ),

    // GET /paybylink/themes/{storeId}
    http.get(
        mockPayByLinkEndpoints.themes,
        withDelay(({ params }) => {
            const store = getStoreForRequestPathParams(params);
            if (networkError) {
                return HttpResponse.json({ error: 'Network error' }, { status: 500 });
            }

            return HttpResponse.json(state ? state.themes.get(store.storeId) : STORE_THEME[store.storeId as keyof typeof STORE_THEME]);
        })
    ),

    // POST /paybylink/themes/{storeId}
    http.post(
        mockPayByLinkEndpoints.themes,
        withDelay(async ({ request, params }) => {
            if (networkError) {
                return HttpResponse.json({ error: 'Network error' }, { status: 500 });
            }

            if (state) {
                const store = getStoreForRequestPathParams(params);
                return HttpResponse.json(await state.updateTheme(store.storeId, await request.formData()));
            }
            return HttpResponse.json({}, { status: 200 });
        })
    ),

    // POST /paybylink/settings/{storeId}
    http.post(
        mockPayByLinkEndpoints.settings,
        withDelay(async ({ request, params }) => {
            const body = (await request.clone().json()) as IPaymentLinkSettingsRequest;
            if (networkError) {
                return HttpResponse.json({ error: 'Network error' }, { status: 500 });
            }

            const storeId = String(params.storeId);
            if (state && !state.settings.has(storeId)) return HttpResponse.json({ error: 'Store not found' }, { status: 404 });
            const settings = { termsOfServiceUrl: body.termsOfServiceUrl };
            state?.settings.set(storeId, settings);
            return HttpResponse.json(settings);
        })
    ),

    // GET /paybylink/paymentLinks/{paymentLinkId} - Single payment link details (returns full PaymentLinkDetails)
    http.get(
        mockPayByLinkEndpoints.details,
        withDelay(({ params }) => {
            if (networkError) {
                return HttpResponse.error();
            }

            const paymentLinkDetails = getPaymentLinkDetails(params.id as string, false, state?.links);

            if (!paymentLinkDetails) {
                return HttpResponse.json({ error: 'Payment link not found' }, { status: 404 });
            }

            return HttpResponse.json(paymentLinkDetails);
        })
    ),

    // POST /paybylink/paymentLinks/{paymentLinkId}/expire - Expire a payment link
    http.post(
        mockPayByLinkEndpoints.expire,
        withDelay(({ params }) => {
            if (networkError) {
                return HttpResponse.error();
            }

            try {
                expirePaymentLink(params.id as string, state?.links);
            } catch {
                return HttpResponse.json({ error: 'Payment link not found' }, { status: 404 });
            }

            // Storybook mirrors the backend's current 200 response.
            return new HttpResponse(null, { status: state ? 204 : 200 });
        })
    ),

    // GET /paybylink/paymentLinks - Payment links list
    http.get(
        mockPayByLinkEndpoints.list,
        withDelay(({ request }) => {
            if (networkError) {
                return HttpResponse.error();
            }

            const url = new URL(request.url);
            const paymentLinkId = url.searchParams.get('paymentLinkId');
            const merchantReference = url.searchParams.get('merchantReference');
            const amount = url.searchParams.get('amount');
            const statuses = url.searchParams.getAll('statuses');
            const storeIds = url.searchParams.getAll('storeIds');
            const creationSince = url.searchParams.get('createdSince') ?? url.searchParams.get('creationSince');
            const createdUntil = url.searchParams.get('createdUntil');
            const linkTypes = url.searchParams.getAll('linkTypes');
            const cursor = url.searchParams.get('cursor');
            const limit = url.searchParams.get('limit');
            const statusGroup = url.searchParams.get('statusGroup')! as IPaymentLinkStatusGroup;

            // Filter payment links based on query parameters
            const filteredLinks = getPaymentLinkItemsByStatusGroup(statusGroup, state?.links).filter(
                link =>
                    (!paymentLinkId || link.paymentLinkId === paymentLinkId) &&
                    (!merchantReference || link.merchantReference.toLowerCase().includes(merchantReference.toLowerCase())) &&
                    (!statuses.length || statuses.includes(link.status)) &&
                    (!linkTypes.length || linkTypes.includes(link.linkType)) &&
                    (!storeIds.length || !link.storeCode || storeIds.includes(link.storeCode)) &&
                    (!amount || link.amount.value === Number(amount)) &&
                    (!creationSince || compareDates(link.creationDate, creationSince, 'ge')) &&
                    (!createdUntil || compareDates(link.creationDate, createdUntil, 'le'))
            );

            // Pagination logic
            const cursorValue = +(cursor ?? 0);
            const limitValue = +(limit ?? defaultPaginationLimit);

            if (paymentLinkId && /[^a-zA-Z0-9]/.test(paymentLinkId)) {
                return HttpResponse.json({ ...PAY_BY_LINK_ERRORS.INVALID_ID, status: 422, detail: 'detail' }, { status: 422 });
            }

            return HttpResponse.json({
                data: filteredLinks.slice(cursorValue, cursorValue + limitValue),
                _links: getPaginationLinks(cursorValue, limitValue, filteredLinks.length),
            });
        })
    ),

    // GET /paybylink/paymentLinks - Payment links list
    http.get(
        mockPayByLinkEndpoints.filters,
        withDelay(() => {
            if (networkError) {
                return HttpResponse.error();
            }

            return HttpResponse.json(PAY_BY_LINK_FILTERS);
        })
    ),
];

export const payByLinkMocks = paymentLinkHandlers();
export const createPayByLinkMocks = () => paymentLinkHandlers(createPaymentLinkState());
