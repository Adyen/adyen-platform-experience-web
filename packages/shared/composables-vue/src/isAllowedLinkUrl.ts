const ALLOWED_PROTOCOLS = ['http:', 'https:', 'mailto:', 'tel:'];
const RELATIVE_URL_BASE = 'https://relative.invalid';

export const isAllowedLinkUrl = (url: unknown): url is string => {
    if (typeof url !== 'string' || !url) return false;

    try {
        return ALLOWED_PROTOCOLS.includes(new URL(url, RELATIVE_URL_BASE).protocol);
    } catch {
        return false;
    }
};
