import type { TranslationKey } from '@integration-components/core';
import type { IPaymentLinkTermsAndConditions } from '@integration-components/types';
import type { StoreIds } from '../shared/types';

export type PaymentLinkSettingsItem = 'theme' | 'termsAndConditions';

export interface PaymentLinkSettingsSaveEvent {
    storeId: string;
    settingsItem: PaymentLinkSettingsItem;
}

export interface PaymentLinkSettingsSaveErrorEvent extends PaymentLinkSettingsSaveEvent {
    error: unknown;
}

export interface PaymentLinkSettingsCallbacks {
    /** Called once the store's settings are persisted and available to subsequent Payment Links API requests. */
    onSettingsSave?: (event: PaymentLinkSettingsSaveEvent) => void;
    /** Called when persisting the store's settings fails. */
    onSettingsSaveError?: (event: PaymentLinkSettingsSaveErrorEvent) => void;
}

export interface PaymentLinkSettingsProps extends PaymentLinkSettingsCallbacks {
    storeIds?: StoreIds;
}
export type PaymentLinkSettingsMenuItem = { value: PaymentLinkSettingsItem; label: TranslationKey };
export type MenuItemType = { value: PaymentLinkSettingsItem; label: string };

export type ThemeFormData = {
    logo?: string | undefined;
    fullWidthLogo?: string | undefined;
    brandName?: string | undefined;
};

export type PaymentLinkSettingsData = IPaymentLinkTermsAndConditions | ThemeFormData | undefined;
export type PaymentLinkSettingsPayload = FormData | IPaymentLinkTermsAndConditions | undefined;
export type LogoType = 'logo' | 'fullWidthLogo';
export type StoreItem = {
    id: string;
    name: string;
    storeCode: string;
    description: string;
};

export type SettingsErrorContent = {
    title: TranslationKey;
    messages: TranslationKey[];
    refreshComponent: boolean;
};
