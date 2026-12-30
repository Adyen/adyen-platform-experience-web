import { sessionAwareTest } from '@integration-components/testing/playwright/session-request-function';
import { getRequestURL } from '@integration-components/testing/playwright/contract-utils';
import { expect } from '@playwright/test';
import { ENVS } from './env_constants';
import process from 'node:process';
import dotenv from 'dotenv';

dotenv.config({ path: './envs/.env' });

const environment = process.env.NODE_ENV as 'live' | 'test';
const ENV = ENVS[environment] || ENVS.test;

sessionAwareTest('/{accountKey}/reports endpoint should return consistent data', async ({ requestContext, headers }) => {
    const reportsList = await requestContext.get(
        getRequestURL({
            version: 1,
            method: 'get',
            endpoint: '/{accountKey}/reports',
            params: {
                path: { accountKey: ENV.balanceAccountId },
                query: {
                    createdSince: ENV.createdSince,
                    createdUntil: ENV.createdUntil,
                    type: ENV.reportType,
                },
            },
        }),
        { headers }
    );

    const responseData = await reportsList.json();

    expect(reportsList.status()).toBe(200);
    expect(responseData).toHaveProperty('data');
    expect(responseData.data[0]).toStrictEqual(ENV.reports_list_response![0]);
});

sessionAwareTest('/{accountKey}/reports/download endpoint should return consistent data', async ({ requestContext, headers }) => {
    const reportDownload = await requestContext.get(
        getRequestURL({
            version: 1,
            method: 'get',
            endpoint: '/{accountKey}/reports/download',
            params: {
                path: { accountKey: ENV.balanceAccountId },
                query: { createdAt: ENV.reportCreationDate, type: ENV.reportType },
            },
        }),
        { headers }
    );

    const reportFilenameDateFragment = new Date(ENV.reportCreationDate).toISOString().split('T')[0]!.replace(/-/g, '_');
    const responseHeaders = reportDownload.headers();
    const responseData = await reportDownload.body();
    const [csvColumnRow = '', ...csvDataRows] = responseData.toString().split('\n');
    const dataRows = csvDataRows.filter(Boolean);

    expect(responseHeaders).toMatchObject({
        'content-disposition': `attachment; filename=balanceaccount_${ENV.reportType}_report_${reportFilenameDateFragment}.csv`,
        'content-type': 'text/csv;charset=UTF-8',
    });

    expect(reportDownload.status()).toBe(200);
    expect(csvColumnRow).toStrictEqual(ENV.report_download_columns);
    expect(dataRows[0]).toStrictEqual(ENV.report_download_first_row.toString());
});
