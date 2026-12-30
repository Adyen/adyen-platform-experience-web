// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createApp, h, nextTick, ref, type App, type PropType } from 'vue';
import type { IDisputeDefenseDocument } from '@integration-components/types/api/models/disputes';
import { provideDisputeFlow } from '../composables/useDisputeFlow';
import DefendDocumentUpload from './DefendDocumentUpload.vue';

const { defendDispute } = vi.hoisted(() => ({ defendDispute: vi.fn() }));

vi.mock('@adyen/bento-vue3', async () => {
    const { defineComponent, h } = await import('vue');
    const passthrough = (tag: string) =>
        defineComponent({
            setup:
                (_props, { slots, attrs }) =>
                () =>
                    h(tag, attrs, slots.default?.()),
        });
    return {
        BentoButton: passthrough('button'),
        BentoButtonActions: defineComponent({
            props: { actions: { type: Array as PropType<{ title: string; disabled?: boolean; event: () => void }[]>, required: true } },
            setup: props => () => props.actions.map(action => h('button', { disabled: action.disabled, onClick: action.event }, action.title)),
        }),
        BentoCard: passthrough('div'),
        BentoDropdown: defineComponent({
            props: {
                items: { type: Array as PropType<{ label: string; value: string }[]>, required: true },
                modelValue: { type: String, default: '' },
                isOptionDisabled: { type: Function, required: true },
                label: { type: String, default: '' },
            },
            emits: ['update:model-value'],
            setup:
                (props, { emit }) =>
                () =>
                    h(
                        'select',
                        {
                            'aria-label': props.label,
                            value: props.modelValue,
                            onChange: (event: Event) => emit('update:model-value', (event.target as HTMLSelectElement).value),
                        },
                        props.items.map(item => h('option', { value: item.value, disabled: props.isOptionDisabled(item) }, item.label))
                    ),
        }),
        BentoFileUploader: defineComponent({
            props: { label: { type: String, default: '' } },
            emits: ['change'],
            setup:
                (props, { emit }) =>
                () =>
                    h('input', {
                        type: 'file',
                        'aria-label': props.label,
                        onChange: (event: Event) => emit('change', (event.target as HTMLInputElement).files),
                    }),
        }),
        BentoTypography: passthrough('span'),
    };
});

vi.mock('@integration-components/core/vue', () => ({
    useCoreContext: () => ({ i18n: { get: (key: string) => key, has: () => false }, getCdnConfig: vi.fn() }),
    useConfigContext: () => ({ endpoints: { defendDispute } }),
}));

const documentOf = (documentTypeCode: string, requirementLevel: IDisputeDefenseDocument['requirementLevel']) =>
    ({ documentTypeCode, requirementLevel }) as IDisputeDefenseDocument;

describe('DefendDocumentUpload', () => {
    let app: App;
    let target: HTMLDivElement;

    const allByLabel = <T extends HTMLElement>(label: string) => [...target.querySelectorAll<T>(`[aria-label="${label}"]`)];
    // The required document comes first, followed by the optional documents
    const typePickers = () => allByLabel<HTMLSelectElement>('disputes.management.defend.documentSelect.a11yLabel');
    const fileInputs = () => allByLabel<HTMLInputElement>('disputes.common.file.label');
    const optionOf = (position: number, type: string) => [...typePickers()[position]!.options].find(({ value }) => value === type)!;

    const clickButton = async (text: string) => {
        [...target.querySelectorAll('button')].find(button => button.textContent?.trim() === text)!.click();
        await nextTick();
    };

    const addOptionalDocument = () => clickButton('disputes.management.defend.addOptionalDocument');

    const selectType = async (position: number, type: string) => {
        if (optionOf(position, type).disabled) return;
        const picker = typePickers()[position]!;
        picker.value = type;
        picker.dispatchEvent(new Event('change'));
        await nextTick();
    };

    const upload = async (position: number, name: string) => {
        const input = fileInputs()[position]!;
        Object.defineProperty(input, 'files', { configurable: true, value: [new File([name], name, { type: 'application/pdf' })] });
        input.dispatchEvent(new Event('change'));
        await nextTick();
    };

    const submittedFiles = async () => {
        await clickButton('disputes.management.defend.submit');
        const body: FormData = defendDispute.mock.calls[0]![0].body;
        return Object.fromEntries([...body.entries()].map(([type, file]) => [type, (file as File).name]));
    };

    const mountUpload = async (documents: IDisputeDefenseDocument[]) => {
        app = createApp({
            setup() {
                provideDisputeFlow(ref()).setApplicableDocuments(documents);
                return () => h(DefendDocumentUpload, { pspReference: 'DISPUTE-1' });
            },
        });
        app.mount(target);
        await nextTick();
    };

    beforeEach(() => {
        defendDispute.mockReset().mockResolvedValue(undefined);
        target = document.createElement('div');
        document.body.appendChild(target);
    });

    afterEach(() => {
        app.unmount();
        target.remove();
    });

    describe('with several types for the required document', () => {
        beforeEach(async () => {
            await mountUpload([documentOf('TypeA', 'ONE_OR_MORE'), documentOf('TypeB', 'ONE_OR_MORE'), documentOf('TypeC', 'OPTIONAL')]);
            await selectType(0, 'TypeA');
            await upload(0, 'required.pdf');
            await addOptionalDocument();
            await selectType(1, 'TypeB');
            await upload(1, 'optional.pdf');
        });

        test('submits both files after trying to give the required document the type of the optional one', async () => {
            await selectType(0, 'TypeB');

            expect(await submittedFiles()).toEqual({ TypeA: 'required.pdf', TypeB: 'optional.pdf' });
        });

        test('disables a type for the required document while an optional document uses it', async () => {
            expect(optionOf(0, 'TypeB').disabled).toBe(true);

            allByLabel<HTMLButtonElement>('disputes.management.defend.deleteOptionalDocument')[0]!.click();
            await nextTick();

            expect(optionOf(0, 'TypeB').disabled).toBe(false);
        });

        test('swaps the types of both documents through an unused type', async () => {
            await selectType(1, 'TypeC');
            await selectType(0, 'TypeB');
            await selectType(1, 'TypeA');

            expect(await submittedFiles()).toEqual({ TypeA: 'optional.pdf', TypeB: 'required.pdf' });
        });
    });

    test('selects the last unused type for the required document', async () => {
        await mountUpload([documentOf('TypeA', 'ONE_OR_MORE'), documentOf('TypeB', 'ONE_OR_MORE')]);
        await addOptionalDocument();
        await selectType(1, 'TypeA');

        expect(typePickers()[0]!.value).toBe('TypeB');
    });
});
