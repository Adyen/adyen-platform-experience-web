import { http, HttpResponse } from 'msw';
import type {
    IPaymentLinkCreateRequest,
    IPaymentLinkSettings,
    IPaymentLinkSettingsRequest,
    IPaymentLinkStatusGroup,
    IPaymentLinkTheme,
} from '@integration-components/types';
import { compareDates, getPaginationLinks } from '@integration-components/testing/msw';
import { PAY_BY_LINK_ENDPOINTS as endpoints } from '../mocks/endpoints';
import { expirePaymentLink, getPaymentLinkItemsByStatusGroup, PAY_BY_LINK_SETTINGS, PAYMENT_LINKS, STORES } from '../mocks/mock-data/payByLink';
import { payByLinkMocks } from '../mocks/mock-server/payByLink';

const minutes = { minute: 1, hour: 60, day: 1440, week: 10080 };
const linkUrl = (id: string) => `https://checkout.example.invalid/payment?linkId=${id}`;
const notFound = () => new HttpResponse(null, { status: 404 });

async function logo(value: FormDataEntryValue | null, previous?: string) {
    if (!(value instanceof File)) return value ? previous : undefined;
    const bytes = new Uint8Array(await value.arrayBuffer());
    // Keep the preview in the session rather than leaving object URLs on the host.
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return `data:${value.type};base64,${btoa(binary)}`;
}

export function createPaymentLinksHandlers() {
    const links = structuredClone(PAYMENT_LINKS);
    for (const { linkInformation } of links) linkInformation.paymentLink = linkUrl(linkInformation.paymentLinkId);
    const settings = new Map<string, Partial<IPaymentLinkSettings>>(Object.entries(PAY_BY_LINK_SETTINGS));
    const themes = new Map<string, IPaymentLinkTheme>([
        ['STORE_NY_001', {}],
        ['STORE_LON_001', { brandName: 'Adyen London' }],
        ['STORE_AMS_001', { brandName: 'Adyen Amsterdam' }],
    ]);
    const find = (id: string) => links.find(link => link.linkInformation.paymentLinkId === id);
    return [
        http.get(endpoints.list, ({ request }) => {
            const query = new URL(request.url).searchParams;
            const matches = (key: string, value?: string) => !query.has(key) || query.getAll(key).includes(value ?? '');
            const since = query.get('createdSince') ?? query.get('creationSince');
            const until = query.get('createdUntil');
            const filtered = getPaymentLinkItemsByStatusGroup(query.get('statusGroup') as IPaymentLinkStatusGroup, links).filter(
                link =>
                    matches('paymentLinkId', link.paymentLinkId) &&
                    matches('statuses', link.status) &&
                    matches('linkTypes', link.linkType) &&
                    matches('storeIds', link.storeCode) &&
                    matches('amount', String(link.amount.value)) &&
                    link.merchantReference.toLowerCase().includes(query.get('merchantReference')?.toLowerCase() ?? '') &&
                    (!since || compareDates(link.creationDate, since, 'ge')) &&
                    (!until || compareDates(link.creationDate, until, 'le'))
            );
            const offset = Number(query.get('cursor'));
            const limit = Number(query.get('limit') ?? 10);
            return HttpResponse.json({ data: filtered.slice(offset, offset + limit), _links: getPaginationLinks(offset, limit, filtered.length) });
        }),
        http.post(endpoints.create, async ({ request, params }) => {
            const storeCode = String(params.storeId);
            if (!STORES.some(store => store.storeId === storeCode)) return notFound();
            const body = (await request.json()) as IPaymentLinkCreateRequest;
            const { amount, reference, description, linkType, shopperEmail, shopperReference, telephoneNumber, countryCode } = body;
            const { durationUnit, quantity } = body.linkValidity ?? { durationUnit: 'day', quantity: 7 };
            const now = new Date();
            const creationDate = now.toISOString();
            const expirationDate = new Date(now.getTime() + minutes[durationUnit] * quantity * 60000).toISOString();
            const paymentLinkId = `PLDEMO${links.length + 1}`;
            const url = linkUrl(paymentLinkId);
            links.unshift({
                linkInformation: {
                    amount,
                    creationDate,
                    expirationDate,
                    description: description ?? '',
                    linkType: linkType ?? 'singleUse',
                    merchantReference: reference,
                    paymentLink: url,
                    paymentLinkId,
                    status: 'active',
                    storeCode,
                },
                shopperInformation: { shopperEmail, shopperReference, telephoneNumber, shopperCountry: countryCode },
                paymentLinkActivities: [{ date: creationDate, type: 'createdAction' }],
            });
            return HttpResponse.json({ paymentLinkId, url, status: 'active', updatedAt: creationDate, expiresAt: expirationDate });
        }),
        http.get(endpoints.details, ({ params }) => {
            const link = find(String(params.id));
            return link ? HttpResponse.json(link) : notFound();
        }),
        http.post(endpoints.expire, ({ params }) => {
            const id = String(params.id);
            if (!find(id)) return notFound();
            expirePaymentLink(id, links);
            return new HttpResponse(null, { status: 204 });
        }),
        http.get(endpoints.settings, ({ params }) => HttpResponse.json(settings.get(String(params.storeId)))),
        http.post(endpoints.settings, async ({ request, params }) => {
            const id = String(params.storeId);
            if (!settings.has(id)) return notFound();
            const { termsOfServiceUrl } = (await request.json()) as IPaymentLinkSettingsRequest;
            settings.set(id, { termsOfServiceUrl });
            return HttpResponse.json({ termsOfServiceUrl });
        }),
        http.get(endpoints.themes, ({ params }) => HttpResponse.json(themes.get(String(params.id)))),
        http.post(endpoints.themes, async ({ request, params }) => {
            const id = String(params.id);
            const previous = themes.get(id);
            if (!previous) return notFound();
            const form = await request.formData();
            const theme = {
                brandName: String(form.get('brandName') ?? ''),
                logoUrl: await logo(form.get('logo'), previous.logoUrl),
                fullWidthLogoUrl: await logo(form.get('fullWidthLogo'), previous.fullWidthLogoUrl),
            };
            themes.set(id, theme);
            return HttpResponse.json(theme);
        }),
        ...payByLinkMocks,
    ];
}
