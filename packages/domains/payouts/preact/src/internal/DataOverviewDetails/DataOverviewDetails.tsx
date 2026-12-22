import './DataOverviewDetails.scss';
import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { useConfigContext } from '@integration-components/core/preact';
import { AdyenPlatformExperienceError } from '@integration-components/core';
import type { TranslationKey } from '@integration-components/core';
import type { CustomColumn, ExternalUIComponentProps, IPayoutDetails } from '@integration-components/types';
import { useBalanceAccounts } from '@integration-components/hooks-preact';
import type { OperationParameters } from '@integration-components/types/api/endpoints';
import type { PayoutDetailsCustomization } from '@integration-components/payouts/domain';
import { useModalContext } from '@integration-components/ui-components-preact/Modal/Modal';
import { getErrorMessage } from '@integration-components/ui-components-preact/utils/getErrorMessage';
import { ErrorMessageDisplay } from '@integration-components/ui-components-preact/ErrorMessageDisplay/ErrorMessageDisplay';
import { Header } from '@integration-components/ui-components-preact/Header';
import { PayoutData } from '../../PayoutDetails/components/PayoutData';
import { PAYOUT_TABLE_FIELDS } from '../../PayoutsOverview/components/PayoutsTable/PayoutsTable';
import { DetailsComponentProps } from './types';
import useDataOverviewDetailsTitle from './useDataOverviewDetailsTitle';

const ENDPOINTS_BY_TYPE = {
    payout: 'getPayout',
} as const;

interface PayoutDetailsState {
    fetchKey?: string;
    data?: IPayoutDetails;
    error?: Error;
}

export default function DataOverviewDetails(props: ExternalUIComponentProps<DetailsComponentProps>) {
    const getDetail = useConfigContext().endpoints[ENDPOINTS_BY_TYPE[props.type]];
    const { hideTitle, titleKey } = useDataOverviewDetailsTitle(props);
    const { withinModal } = useModalContext();

    const { id, date, currencyCode } = props;
    const canFetch = !!id && !!getDetail;
    const fetchKey = canFetch ? JSON.stringify([id, date, currencyCode || null]) : null;
    const [details, setDetails] = useState<PayoutDetailsState>({});

    const isCurrent = fetchKey !== null && details.fetchKey === fetchKey;
    const data = isCurrent ? details.data : undefined;
    const error = isCurrent ? details.error : undefined;
    const isFetching = fetchKey !== null && !isCurrent;

    useEffect(() => {
        if (!fetchKey || !getDetail) return;

        const controller = new AbortController();
        const { signal } = controller;
        const query: OperationParameters<'getPayout'>['query'] = {
            balanceAccountId: id,
            createdAt: date,
            ...(currencyCode ? { currencyCode } : {}),
        };

        void (async () => {
            try {
                const data = await getDetail({ signal }, { query });
                if (!signal.aborted) setDetails({ fetchKey, data });
            } catch (error) {
                if (!signal.aborted) setDetails({ fetchKey, error: error as Error });
            }
        })();

        return () => controller.abort();
    }, [getDetail, id, date, currencyCode, fetchKey]);

    const balanceAccountId = props.id;
    const hasBalanceAccountDetail = props?.balanceAccountDescription;
    const { balanceAccounts } = useBalanceAccounts(balanceAccountId, !hasBalanceAccountDetail);

    const errorProps = useMemo(() => {
        if (error) {
            let errorMessageKey!: TranslationKey;
            switch (props.type) {
                case 'payout':
                    errorMessageKey = 'payouts.details.errors.unavailable';
                    break;
            }
            return getErrorMessage(error as AdyenPlatformExperienceError, errorMessageKey, props.onContactSupport);
        }
    }, [error, props.onContactSupport, props.type]);

    const detailsData = data;

    const [extraFields, setExtraFields] = useState<Record<string, any>>();

    const getExtraFields = useCallback(async () => {
        if (data) {
            const detailsData = await props.dataCustomization?.details?.onDataRetrieve?.(data);

            setExtraFields(
                props.dataCustomization?.details?.fields?.reduce((acc, field) => {
                    return PAYOUT_TABLE_FIELDS.includes(field.key as any) || field?.visibility === 'hidden'
                        ? acc
                        : { ...acc, ...(detailsData?.[field.key] ? { [field.key]: detailsData[field.key] } : {}) };
                }, {} as CustomColumn<any>)
            );
        }
    }, [data, props]);

    const dataCustomization = props.dataCustomization;

    useEffect(() => {
        void getExtraFields();
    }, [getExtraFields]);

    return (
        <div className="adyen-pe-overview-details">
            <Header hideTitle={hideTitle} titleKey={titleKey} forwardedToRoot={!withinModal} />

            {error && errorProps && (
                <div className="adyen-pe-overview-details--error-container">
                    <ErrorMessageDisplay withImage {...errorProps} />
                </div>
            )}

            {props.type === 'payout' && detailsData && (
                <PayoutData
                    balanceAccountId={balanceAccountId}
                    payout={detailsData as IPayoutDetails}
                    balanceAccountDescription={props?.balanceAccountDescription || balanceAccounts?.[0]?.description}
                    isFetching={isFetching}
                    extraFields={extraFields}
                    dataCustomization={dataCustomization as { details?: PayoutDetailsCustomization }}
                />
            )}
        </div>
    );
}
