import type { IPaymentLinkCreateRequest, IPaymentLinkSettings, IPaymentLinkTheme } from '@integration-components/types';
import { PAY_BY_LINK_SETTINGS, PAYMENT_LINKS, STORE_THEME } from '../mock-data/payByLink';

const minutes = { minute: 1, hour: 60, day: 1440, week: 10080 };
const linkUrl = (id: string) => `https://checkout.example.invalid/payment?linkId=${id}`;

async function logo(value: FormDataEntryValue | null, previous?: string) {
    if (!(value instanceof File)) return value ? previous : undefined;
    const bytes = new Uint8Array(await value.arrayBuffer());
    // Keep the preview in the session rather than leaving object URLs on the host.
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return `data:${value.type};base64,${btoa(binary)}`;
}

export function createPaymentLinkState() {
    const links = structuredClone(PAYMENT_LINKS);
    for (const { linkInformation } of links) linkInformation.paymentLink = linkUrl(linkInformation.paymentLinkId);
    const settings = new Map<string, Partial<IPaymentLinkSettings>>(Object.entries(PAY_BY_LINK_SETTINGS));
    // Do not fetch external logos for the interactive preview.
    const themes = new Map<string, IPaymentLinkTheme>();
    for (const [id, theme] of Object.entries(STORE_THEME)) {
        themes.set(id, 'brandName' in theme ? { brandName: theme.brandName } : {});
    }
    return {
        links,
        settings,
        themes,
        createLink(storeCode: string, body: IPaymentLinkCreateRequest) {
            const { amount, reference, description, linkType, shopperEmail, shopperReference, telephoneNumber, countryCode } = body;
            const { durationUnit = 'day', quantity = 7 } = body.linkValidity ?? {};
            const minutesPerUnit = Object.hasOwn(minutes, durationUnit) ? minutes[durationUnit] : minutes.day;
            const now = new Date();
            const creationDate = now.toISOString();
            const expirationDate = new Date(now.getTime() + minutesPerUnit * quantity * 60000).toISOString();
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
            return { paymentLinkId, url, status: 'active', updatedAt: creationDate, expiresAt: expirationDate };
        },
        async updateTheme(id: string, form: FormData) {
            const previous = themes.get(id);
            const theme = {
                brandName: String(form.get('brandName') ?? ''),
                logoUrl: await logo(form.get('logo'), previous?.logoUrl),
                fullWidthLogoUrl: await logo(form.get('fullWidthLogo'), previous?.fullWidthLogoUrl),
            };
            themes.set(id, theme);
            return theme;
        },
    };
}
