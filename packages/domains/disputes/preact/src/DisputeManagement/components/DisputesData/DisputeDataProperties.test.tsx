/**
 * @vitest-environment jsdom
 */
import { describe, expect, test, vi } from 'vitest';
import { render, screen, within } from '@testing-library/preact';
import { CHARGEBACK_UNDEFENDED } from '../../../../../mocks/mock-data/disputes';
import { DisputeContextProvider } from '../../context/dispute/context';
import DisputeDataProperties from './DisputeDataProperties';

const ALLOWED_URLS = [
    'https://example.com',
    'http://example.com',
    'mailto:a@example.com',
    'tel:+31201234567',
    '/a',
    './a',
    '?a',
    '#a',
    ' HTTPS://example.com',
];

const REJECTED_URLS: [string, unknown][] = [
    ['a javascript: URL', 'javascript:alert(1)'],
    ['a mixed-case javascript: URL', 'JaVaScRiPt:alert(1)'],
    ['a javascript: URL after a space', ' javascript:alert(1)'],
    ['a javascript: URL after control characters', '\u0001 javascript:alert(1)'],
    ['a javascript: URL with an embedded tab', 'java\tscript:alert(1)'],
    ['a javascript: URL with an embedded newline', 'java\nscript:alert(1)'],
    ['a data: URL', 'data:text/html,<script>alert(1)</script>'],
    ['a vbscript: URL', 'vbscript:msgbox(1)'],
    ['a missing URL', undefined],
    ['a null URL', null],
    ['an empty URL', ''],
    ['a numeric URL', 42],
    ['an object that converts to a javascript: URL', { toString: () => 'javascript:alert(1)' }],
];

const renderCustomLink = (config: unknown) =>
    render(
        <DisputeContextProvider dispute={CHARGEBACK_UNDEFENDED} setDispute={vi.fn()}>
            <DisputeDataProperties
                dispute={CHARGEBACK_UNDEFENDED}
                defenseReasonConfig={{}}
                extraFields={{ reference: { type: 'link', value: 'Details', config } }}
            />
        </DisputeContextProvider>
    );

describe('DisputeDataProperties', () => {
    describe('Custom links', () => {
        test.each(ALLOWED_URLS)('should render the allowed URL %j as a link with its original href', href => {
            renderCustomLink({ href, target: '_self', className: 'custom' });

            const link = screen.getByRole('link', { name: 'Details' });

            expect(link).toHaveAttribute('href', href);
            expect(link).toHaveAttribute('target', '_self');
            expect(link).toHaveAttribute('rel', 'noopener noreferrer');
            expect(link).toHaveAttribute('class', 'adyen-pe-link custom');
        });

        test('should open an allowed link in a new tab with an icon by default', async () => {
            renderCustomLink({ href: 'https://example.com' });

            const link = screen.getByRole('link', { name: 'Details' });

            expect(link).toHaveAttribute('target', '_blank');
            expect(await within(link).findByRole('img', { hidden: true })).toBeInTheDocument();
        });

        test.each(REJECTED_URLS)('should render a link with %s as plain text that keeps its class name', (_, href) => {
            renderCustomLink({ href, target: '_self', className: 'custom' });

            expect(screen.queryByRole('link')).not.toBeInTheDocument();
            expect(screen.getByTestId('reference-value').textContent).toBe('Details');
            expect(screen.getByText('Details')).toHaveAttribute('class', 'adyen-pe-typography adyen-pe-typography--body custom');
        });

        test('should render a link without configuration as plain text', () => {
            renderCustomLink(undefined);

            expect(screen.queryByRole('link')).not.toBeInTheDocument();
            expect(screen.getByText('Details')).toHaveAttribute('class', 'adyen-pe-typography adyen-pe-typography--body');
        });
    });
});
