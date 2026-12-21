import type { CustomTheme, OnThemeMode, ThemeMode, ThemeVariables } from '../types';
import type { ThemeGenerator } from '@adyen/adyen-shared-web';
import { THEME_MODE_ATTRIBUTE, THEME_ROOT_ATTRIBUTE } from '@integration-components/types/theme';
import { uuid } from '@integration-components/utils';

const NO_ERROR = Symbol('noError');
type ThemeApplyResult = { callbackError: unknown } | undefined;

const hasVariables = (variables: ThemeVariables | undefined): variables is ThemeVariables =>
    !!variables && Object.values(variables).some(value => value !== undefined);

type CreateThemeGenerator = () => ThemeGenerator;

let themeGeneratorLoader: Promise<CreateThemeGenerator> | undefined;

const loadThemeGenerator = (): Promise<CreateThemeGenerator> =>
    (themeGeneratorLoader ??= import('@adyen/adyen-shared-web').then(
        module => () => new module.ThemeGenerator(),
        error => {
            themeGeneratorLoader = undefined;
            throw error;
        }
    ));

export class ThemeManager {
    private readonly id = uuid();
    private mode: ThemeMode = 'light';
    private readonly roots = new Map<Element, OnThemeMode | undefined>();
    private css?: string;
    private readonly styleElements = new Map<Document, HTMLStyleElement>();
    private applyRequests = 0;
    private committedApplyRequest = 0;

    public async apply(mode: ThemeMode = 'light', customTheme?: CustomTheme): Promise<ThemeApplyResult> {
        const applyRequest = ++this.applyRequests;
        const variables = customTheme?.[mode];

        if (!hasVariables(variables)) return this.commit(applyRequest, mode, undefined);

        const createThemeGenerator = await loadThemeGenerator();
        return this.commit(applyRequest, mode, this.generateScopedCss(createThemeGenerator(), mode, variables));
    }

    public register(root: Element, onThemeMode?: OnThemeMode): void {
        const currentOwner = root.getAttribute(THEME_ROOT_ATTRIBUTE);
        if (currentOwner && currentOwner !== this.id) {
            throw new Error(
                '[AdyenPlatformExperience] This element is already themed by another Core instance. Give each Core instance its own mount target.'
            );
        }

        this.roots.set(root, onThemeMode);
        this.ensureStyle(root.ownerDocument);
        this.applyToRoot(root);
        try {
            onThemeMode?.(this.mode);
        } catch (error) {
            this.unregister(root);
            throw error;
        }
    }

    public unregister(root: Element): void {
        this.roots.delete(root);
        if (root.getAttribute(THEME_ROOT_ATTRIBUTE) === this.id) {
            root.removeAttribute(THEME_MODE_ATTRIBUTE);
            root.removeAttribute(THEME_ROOT_ATTRIBUTE);
        }

        if (!Array.from(this.roots.keys()).some(themeRoot => themeRoot.ownerDocument === root.ownerDocument)) {
            this.styleElements.get(root.ownerDocument)?.remove();
            this.styleElements.delete(root.ownerDocument);
        }
    }

    private commit(applyRequest: number, mode: ThemeMode, css: string | undefined): ThemeApplyResult {
        if (applyRequest < this.committedApplyRequest) return;

        this.committedApplyRequest = applyRequest;
        this.mode = mode;
        this.css = css;
        this.replaceStyles(css);

        let firstError: unknown = NO_ERROR;
        for (const [root, onThemeMode] of this.roots) {
            this.applyToRoot(root);
            try {
                onThemeMode?.(mode);
            } catch (error) {
                if (firstError === NO_ERROR) firstError = error;
            }
        }

        if (firstError !== NO_ERROR) return { callbackError: firstError };
    }

    private applyToRoot(root: Element): void {
        root.setAttribute(THEME_ROOT_ATTRIBUTE, this.id);

        if (this.mode === 'dark') {
            root.setAttribute(THEME_MODE_ATTRIBUTE, 'dark');
        } else {
            root.removeAttribute(THEME_MODE_ATTRIBUTE);
        }
    }

    private generateScopedCss(themeGenerator: ThemeGenerator, mode: ThemeMode, variables: ThemeVariables): string | undefined {
        return (
            themeGenerator.generateCSS(
                {
                    ...variables,
                    dark: mode === 'dark',
                },
                { selector: `[${THEME_ROOT_ATTRIBUTE}='${this.id}']` }
            ) ?? undefined
        );
    }

    private replaceStyles(css: string | undefined): void {
        this.styleElements.forEach(styleElement => styleElement.remove());
        this.styleElements.clear();

        if (!css) return;

        new Set(Array.from(this.roots.keys(), root => root.ownerDocument)).forEach(ownerDocument => this.ensureStyle(ownerDocument));
    }

    private ensureStyle(ownerDocument: Document): void {
        if (!this.css || this.styleElements.has(ownerDocument)) return;

        const styleElement = ownerDocument.createElement('style');
        styleElement.textContent = this.css;
        ownerDocument.head.appendChild(styleElement);
        this.styleElements.set(ownerDocument, styleElement);
    }
}
