import { computed, ref, watch } from 'vue';
import { useConfigContext, useCoreContext } from '@integration-components/core/vue';
import { isFunction } from '@integration-components/utils';
import { useAbortController } from '@integration-components/composables-vue/useAbortController';
import { useSessionAccountKey } from '@integration-components/composables-vue/useSessionAccountKey';
import type { IPaymentLinkConfiguration, IPaymentLinkCountry, IPaymentLinkSettings, IPaymentLinkStore } from '@integration-components/types';
import { getFormSteps, type FormStepConfig, type PayByLinkTranslationKey } from '../../../../../domain/src';
import type { PaymentLinkCreationComponentProps } from '../../types';

interface CountryDatasetItem {
    id: string;
    name: string;
}

export function usePaymentLinkFormData(props: () => Pick<PaymentLinkCreationComponentProps, 'storeIds' | 'fieldsConfig'>) {
    const { i18n, getCdnDataset } = useCoreContext();
    const config = useConfigContext();
    const sessionAccountKey = useSessionAccountKey();
    const storesRequest = useAbortController();
    const configurationRequest = useAbortController();
    const settingsRequest = useAbortController();
    const countriesRequest = useAbortController();
    const endpoints = config.endpoints;

    const selectedStore = ref('');
    const setSelectedStore = (storeId: string) => {
        selectedStore.value = storeId;
    };

    const storesData = ref<{ data?: IPaymentLinkStore[] } | undefined>(undefined);
    const isFetchingStores = ref(false);
    const configurationData = ref<IPaymentLinkConfiguration | undefined>(undefined);
    const isFetchingConfiguration = ref(false);
    const configurationError = ref<Error | undefined>(undefined);
    const settingsData = ref<IPaymentLinkSettings | undefined>(undefined);
    const isFetchingSettings = ref(false);
    const settingsError = ref<Error | undefined>(undefined);
    const countriesData = ref<{ data?: IPaymentLinkCountry[] } | undefined>(undefined);
    const isFetchingCountries = ref(false);
    const countryDatasetData = ref<CountryDatasetItem[] | undefined>(undefined);
    const isFetchingCountryDataset = ref(false);

    async function fetchStores() {
        const fn = endpoints.getPayByLinkStores;
        const accountKey = sessionAccountKey.value;
        if (!isFunction(fn) || !accountKey) return;
        const signal = storesRequest.createSignal();
        isFetchingStores.value = true;
        try {
            const response = await fn({ signal }, { path: { accountKey } });
            if (!signal.aborted) storesData.value = response;
        } catch {
            if (!signal.aborted) storesData.value = undefined;
        } finally {
            if (!signal.aborted) isFetchingStores.value = false;
        }
    }

    async function fetchConfiguration(storeId: string) {
        const fn = endpoints.getPayByLinkConfiguration;
        const accountKey = sessionAccountKey.value;
        if (!isFunction(fn) || !storeId || !accountKey) return;
        const signal = configurationRequest.createSignal();
        isFetchingConfiguration.value = true;
        configurationError.value = undefined;
        try {
            const response = await fn({ signal }, { path: { accountKey, storeId } });
            if (!signal.aborted) configurationData.value = response;
        } catch (e) {
            if (!signal.aborted) {
                configurationData.value = undefined;
                configurationError.value = e as Error;
            }
        } finally {
            if (!signal.aborted) isFetchingConfiguration.value = false;
        }
    }

    async function fetchSettings(storeId: string) {
        const fn = endpoints.getPayByLinkSettings;
        const accountKey = sessionAccountKey.value;
        if (!isFunction(fn) || !storeId || !accountKey) return;
        const signal = settingsRequest.createSignal();
        isFetchingSettings.value = true;
        settingsError.value = undefined;
        try {
            const response = await fn({ signal }, { path: { accountKey, storeId } });
            if (!signal.aborted) settingsData.value = response;
        } catch (e) {
            if (!signal.aborted) {
                settingsData.value = undefined;
                settingsError.value = e as Error;
            }
        } finally {
            if (!signal.aborted) isFetchingSettings.value = false;
        }
    }

    async function fetchCountries() {
        const fn = endpoints.countries;
        const accountKey = sessionAccountKey.value;
        if (!isFunction(fn) || !accountKey) return;
        const signal = countriesRequest.createSignal();
        isFetchingCountries.value = true;
        try {
            const response = await fn({ signal }, { path: { accountKey } });
            if (!signal.aborted) countriesData.value = response;
        } catch {
            if (!signal.aborted) countriesData.value = undefined;
        } finally {
            if (!signal.aborted) isFetchingCountries.value = false;
        }
    }

    async function fetchCountryDataset() {
        if (!isFunction(getCdnDataset)) {
            countryDatasetData.value = [];
            return;
        }
        isFetchingCountryDataset.value = true;
        try {
            const fileName = `${i18n.locale ?? 'en-US'}`;
            countryDatasetData.value =
                (await getCdnDataset<CountryDatasetItem[]>({
                    name: fileName,
                    extension: 'json',
                    subFolder: 'countries',
                    fallback: [],
                })) ?? [];
        } catch {
            countryDatasetData.value = [];
        } finally {
            isFetchingCountryDataset.value = false;
        }
    }

    const storesSelectorItems = computed(() => {
        const stores: IPaymentLinkStore[] = storesData.value?.data ?? [];
        const storeIds = props().storeIds;
        return stores
            .filter(({ storeId }) => {
                if (!storeIds) return true;
                if (Array.isArray(storeIds) && storeId) return storeIds.includes(storeId);
                return storeIds === storeId;
            })
            .map(({ description, storeCode, storeId }) => ({
                id: storeId || '',
                name: storeCode || '',
                description: description || undefined,
            }));
    });

    const termsAndConditionsProvisioned = computed(() => !!settingsData.value?.termsOfServiceUrl);
    const canModifySettings = computed(() => isFunction(endpoints.savePayByLinkSettings));

    const getFieldConfig = (field: keyof IPaymentLinkConfiguration) => configurationData.value?.[field];

    const isCountriesQueryEnabled = computed(() =>
        Boolean(getFieldConfig('deliveryAddress') || getFieldConfig('billingAddress') || getFieldConfig('countryCode'))
    );

    const formSteps = computed<ReadonlyArray<FormStepConfig>>(() => {
        const skipStoreStep = storesSelectorItems.value.length === 1 && termsAndConditionsProvisioned.value;
        return getFormSteps({ getFieldConfig, visibilityConfig: props().fieldsConfig?.visibility }).filter(
            step => !(step.id === 'store' && skipStoreStep)
        );
    });

    const stepperItems = computed(() =>
        formSteps.value.map(step => ({
            id: step.id,
            label: i18n.get(`payByLink.creation.steps.${step.id}` as PayByLinkTranslationKey),
        }))
    );

    const formStepsAriaLabel = computed(() => i18n.get('payByLink.creation.steps.a11yLabel'));

    const isDataLoading = computed(() => isFetchingConfiguration.value || isFetchingSettings.value || isFetchingStores.value);
    const shouldSkipStoreSelection = computed(() => storesSelectorItems.value.length === 1);
    const isConfigReady = computed(() => !isDataLoading.value && (!!configurationData.value || !!configurationError.value));
    const isSettingReady = computed(() => !isDataLoading.value && (!!settingsData.value || !!settingsError.value));
    const isFirstLoadDone = computed(
        () => !isFetchingStores.value && (!shouldSkipStoreSelection.value || (isConfigReady.value && isSettingReady.value))
    );

    const accountIsMisconfigured = computed(() => !!storesData.value?.data && storesData.value.data.length === 0);
    const displayConfigurationError = (currentStepId: string) => currentStepId !== 'store' && !configurationData.value;

    watch(selectedStore, storeId => {
        configurationRequest.abort();
        settingsRequest.abort();
        isFetchingConfiguration.value = false;
        isFetchingSettings.value = false;
        if (storeId) {
            void fetchConfiguration(storeId);
            void fetchSettings(storeId);
        }
    });

    watch(
        isCountriesQueryEnabled,
        enabled => {
            if (enabled) {
                if (!countriesData.value) void fetchCountries();
                if (!countryDatasetData.value) void fetchCountryDataset();
            }
        },
        { immediate: true }
    );

    watch(
        storesSelectorItems,
        items => {
            if (items.length === 1 && items[0] && selectedStore.value !== items[0].id) {
                setSelectedStore(items[0].id);
            }
        },
        { immediate: true }
    );

    watch(
        sessionAccountKey,
        () => {
            storesRequest.abort();
            configurationRequest.abort();
            settingsRequest.abort();
            countriesRequest.abort();
            isFetchingStores.value = false;
            isFetchingConfiguration.value = false;
            isFetchingSettings.value = false;
            isFetchingCountries.value = false;
            storesData.value = undefined;
            configurationData.value = undefined;
            settingsData.value = undefined;
            countriesData.value = undefined;
            configurationError.value = undefined;
            settingsError.value = undefined;
            selectedStore.value = '';
            void fetchStores();
        },
        { immediate: true }
    );

    return {
        i18n,
        endpoints,
        sessionAccountKey,
        selectedStore,
        setSelectedStore,
        storesData,
        configurationData,
        settingsData,
        countriesData,
        countryDatasetData,
        isFetchingCountries,
        isFetchingCountryDataset,
        storesSelectorItems,
        termsAndConditionsProvisioned,
        canModifySettings,
        getFieldConfig,
        formSteps,
        stepperItems,
        formStepsAriaLabel,
        isDataLoading,
        isFirstLoadDone,
        accountIsMisconfigured,
        displayConfigurationError,
        createPaymentLink: endpoints.createPBLPaymentLink,
    };
}
