import type { InjectionKey, Ref } from 'vue';
import type { ThemeMode } from '../../types';
import type { DomainTranslationBinding } from './types';

export const CORE_CONTEXT_KEY = Symbol('CoreContext');
export const COMPONENT_REF_KEY = Symbol('ComponentRef');
export const THEME_MODE_KEY: InjectionKey<Readonly<Ref<ThemeMode>>> = Symbol('ThemeMode');
export const DOMAIN_TRANSLATION_BINDING_KEY: InjectionKey<DomainTranslationBinding> = Symbol('DomainTranslationBinding');
