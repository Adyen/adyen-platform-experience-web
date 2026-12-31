// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createApp, ref, type App } from 'vue';
import { provideDisputeFlow, type DisputeFlowContextValue } from './useDisputeFlow';

vi.mock('@integration-components/core/vue', () => ({
    useCoreContext: () => ({ getCdnConfig: vi.fn() }),
}));

const fileOf = (name: string) => new File([name], name, { type: 'application/pdf' });

describe('useDisputeFlow', () => {
    let app: App;
    let flow: DisputeFlowContextValue;

    const storedFileName = (field: string) => (flow.defendDisputePayload.value?.get(field) as File | null)?.name;

    beforeEach(() => {
        app = createApp({
            setup() {
                flow = provideDisputeFlow(ref());
                return () => null;
            },
        });
        app.mount(document.createElement('div'));
    });

    afterEach(() => app.unmount());

    test('moves a file to a free field', () => {
        flow.addFileToDefendPayload('TypeA', fileOf('a.pdf'));

        flow.moveFieldInDefendPayload('TypeA', 'TypeB');

        expect(storedFileName('TypeA')).toBeUndefined();
        expect(storedFileName('TypeB')).toBe('a.pdf');
    });

    test('keeps both files when the target field already holds one', () => {
        flow.addFileToDefendPayload('TypeA', fileOf('a.pdf'));
        flow.addFileToDefendPayload('TypeB', fileOf('b.pdf'));

        flow.moveFieldInDefendPayload('TypeA', 'TypeB');

        expect(storedFileName('TypeA')).toBe('a.pdf');
        expect(storedFileName('TypeB')).toBe('b.pdf');
    });
});
