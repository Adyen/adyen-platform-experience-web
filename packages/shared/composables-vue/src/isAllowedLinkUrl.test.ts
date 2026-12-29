import { describe, expect, test } from 'vitest';
import { isAllowedLinkUrl } from './isAllowedLinkUrl';

describe('isAllowedLinkUrl', () => {
    test.each([
        'https://example.com/path?query=1#hash',
        'http://example.com',
        'HTTPS://EXAMPLE.COM',
        ' https://example.com',
        'mailto:support@example.com',
        'tel:+31201234567',
    ])('should allow the web, email and phone URL %j', url => {
        expect(isAllowedLinkUrl(url)).toBe(true);
    });

    test.each(['/a', './a', '../a', 'a', 'a/javascript:b', '?a', '#a', '//example.com/a'])('should allow the relative URL %j', url => {
        expect(isAllowedLinkUrl(url)).toBe(true);
    });

    test.each([
        'javascript:alert(1)',
        'JaVaScRiPt:alert(1)',
        'javascript://example.com/%0Aalert(1)',
        ' javascript:alert(1)',
        '\u0000javascript:alert(1)',
        '\u0001\u001F javascript:alert(1)',
        '\n\tjavascript:alert(1)',
        'java\tscript:alert(1)',
        'java\nscript:alert(1)',
        'java\r\nscript:alert(1)',
        'javascript\t:alert(1)',
        'data:text/html,<script>alert(1)</script>',
        'vbscript:msgbox(1)',
        'blob:https://example.com/3f0c',
        'file:///etc/hosts',
        'custom-app://open',
    ])('should reject the disallowed scheme in %j', url => {
        expect(isAllowedLinkUrl(url)).toBe(false);
    });

    test('should reject URLs that cannot be parsed', () => {
        expect(isAllowedLinkUrl('https://[')).toBe(false);
    });

    test.each([
        ['undefined', undefined],
        ['null', null],
        ['an empty string', ''],
        ['a number', 42],
        ['a boolean', true],
        ['an object', {}],
        ['an array', ['https://example.com']],
        ['a URL instance', new URL('https://example.com')],
        ['a symbol', Symbol('https://example.com')],
        ['an object without a prototype', Object.create(null)],
    ])('should reject %s without throwing', (_, url) => {
        expect(isAllowedLinkUrl(url)).toBe(false);
    });
});
