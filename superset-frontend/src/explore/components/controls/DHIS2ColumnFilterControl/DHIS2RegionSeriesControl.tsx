/**
 * Licensed to the Apache Software Foundation (ASF) under one
 * or more contributor license agreements.  See the NOTICE file
 * distributed with this work for additional information
 * regarding copyright ownership.  The ASF licenses this file
 * to you under the Apache License, Version 2.0 (the
 * "License"); you may not use this file except in compliance
 * with the License.  You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing,
 * software distributed under the License is distributed on an
 * "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
 * KIND, either express or implied.  See the License for the
 * specific language governing permissions and limitations
 * under the License.
 */
import { useEffect, useMemo, useState } from 'react';
import { SupersetClient, t } from '@superset-ui/core';
import {
  Checkbox,
  Select,
  Space,
  Typography,
} from '@superset-ui/core/components';

import type { DHIS2RegionSeries } from './shared';

interface DatasourceColumn {
  column_name: string;
  verbose_name?: string;
  extra?: string | Record<string, unknown>;
}

interface Props {
  value?: DHIS2RegionSeries | null;
  onChange?: (value: DHIS2RegionSeries | null) => void;
  metrics?: unknown[];
  metricsSecondary?: unknown[];
  datasource?: {
    id?: number;
    columns?: DatasourceColumn[];
    extra?: string | Record<string, unknown>;
  };
}

function parseExtra(
  value: string | Record<string, unknown> | undefined,
): Record<string, unknown> {
  if (!value) return {};
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function getStagedDatasetId(
  extra: string | Record<string, unknown> | undefined,
): number | null {
  const metadata = parseExtra(extra);
  const id = Number(
    metadata.dhis2_staged_dataset_id ?? metadata.dhis2StagedDatasetId,
  );
  return Number.isFinite(id) && id > 0 ? id : null;
}

const DHIS2RegionSeriesControl = ({
  value,
  onChange,
  datasource,
  metrics = [],
  metricsSecondary = [],
}: Props) => {
  const [regionOptions, setRegionOptions] = useState<string[]>([]);
  const [annualPeriodValues, setAnnualPeriodValues] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingPeriods, setLoadingPeriods] = useState(false);
  const columns = useMemo(
    () =>
      (datasource?.columns || []).filter(
        column => parseExtra(column.extra).dhis2_is_ou_hierarchy === true,
      ),
    [datasource?.columns],
  );
  const datasetId = datasource?.id;
  const stagedDatasetId = getStagedDatasetId(datasource?.extra);
  const periodColumn = useMemo(() => {
    const datasourceColumns = datasource?.columns || [];
    const primary = datasourceColumns.find(column => {
      const extra = parseExtra(column.extra);
      return (
        extra.dhis2_period_key === 'period' ||
        (extra.dhis2_is_period === true &&
          extra.dhis2_is_period_hierarchy !== true)
      );
    });
    return (
      primary?.column_name ||
      datasourceColumns.find(
        column => column.column_name.toLowerCase() === 'period',
      )?.column_name ||
      ''
    );
  }, [datasource?.columns]);
  const multipleMetricsSelected =
    metrics.length > 1 || metricsSecondary.length > 1;

  useEffect(() => {
    let cancelled = false;
    setRegionOptions([]);
    if (!value?.column || (!stagedDatasetId && !datasetId)) {
      setLoading(false);
      return () => {
        cancelled = true;
      };
    }

    const endpoint = stagedDatasetId
      ? `/api/v1/dhis2/staged-datasets/${stagedDatasetId}/column-values?column=${encodeURIComponent(value.column)}`
      : `/api/v1/dhis2/staged-datasets/dataset-column-values?dataset_id=${datasetId}&column=${encodeURIComponent(value.column)}`;
    setLoading(true);
    SupersetClient.get({ endpoint })
      .then(response => {
        if (!cancelled) {
          setRegionOptions(response.json?.result || []);
        }
      })
      .catch(() => {
        if (!cancelled) setRegionOptions([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [datasetId, stagedDatasetId, value?.column]);

  useEffect(() => {
    let cancelled = false;
    setAnnualPeriodValues([]);
    if (!periodColumn || (!stagedDatasetId && !datasetId)) {
      setLoadingPeriods(false);
      return () => {
        cancelled = true;
      };
    }

    const endpoint = stagedDatasetId
      ? `/api/v1/dhis2/staged-datasets/${stagedDatasetId}/column-values?column=${encodeURIComponent(periodColumn)}`
      : `/api/v1/dhis2/staged-datasets/dataset-column-values?dataset_id=${datasetId}&column=${encodeURIComponent(periodColumn)}`;
    setLoadingPeriods(true);
    SupersetClient.get({ endpoint })
      .then(response => {
        if (!cancelled) {
          setAnnualPeriodValues(
            (response.json?.result || []).filter((period: string) =>
              /^\d{4}$/.test(period),
            ),
          );
        }
      })
      .catch(() => {
        if (!cancelled) setAnnualPeriodValues([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingPeriods(false);
      });

    return () => {
      cancelled = true;
    };
  }, [datasetId, stagedDatasetId, periodColumn]);

  useEffect(() => {
    if (!value?.monthlyPeriodsOnly || !periodColumn || loadingPeriods) return;
    const currentPeriods = value.annualPeriodValues || [];
    if (
      value.periodColumn !== periodColumn ||
      currentPeriods.join('|') !== annualPeriodValues.join('|')
    ) {
      onChange?.({
        ...value,
        periodColumn,
        annualPeriodValues,
      });
    }
  }, [annualPeriodValues, loadingPeriods, onChange, periodColumn, value]);

  const columnOptions = columns.map(column => ({
    value: column.column_name,
    label: column.verbose_name || column.column_name,
  }));
  const updateValue = (
    column: string,
    regions: string[],
    monthlyPeriodsOnly = Boolean(value?.monthlyPeriodsOnly),
  ) => {
    onChange?.(
      column || monthlyPeriodsOnly
        ? {
            column,
            values: regions,
            monthlyPeriodsOnly,
            periodColumn,
            annualPeriodValues,
          }
        : null,
    );
  };

  return (
    <Space direction="vertical" size={8} style={{ width: '100%' }}>
      {multipleMetricsSelected && (
        <Typography.Text type="warning">
          {t('Select one metric to compare regions as separate series.')}
        </Typography.Text>
      )}
      <Select
        allowClear
        value={value?.column}
        disabled={multipleMetricsSelected}
        placeholder={t('Select an organisation-unit level')}
        options={columnOptions}
        onChange={column => {
          const selectedColumn = typeof column === 'string' ? column : '';
          updateValue(selectedColumn, []);
        }}
      />
      <Select
        mode="multiple"
        allowClear
        showSearch
        value={value?.values || []}
        placeholder={
          value?.column
            ? t('Select regions to compare')
            : t('Choose a level first')
        }
        options={regionOptions.map(region => ({
          value: region,
          label: region,
        }))}
        loading={loading}
        disabled={!value?.column || multipleMetricsSelected}
        onChange={regions => {
          const selectedRegions = Array.isArray(regions)
            ? regions.filter(
                (region): region is string => typeof region === 'string',
              )
            : [];
          updateValue(value?.column || '', selectedRegions);
        }}
        filterOption={(input, option) =>
          String(option?.label || '')
            .toLowerCase()
            .includes(input.toLowerCase())
        }
      />
      <Checkbox
        checked={Boolean(value?.monthlyPeriodsOnly)}
        disabled={!periodColumn || loadingPeriods}
        onChange={event =>
          updateValue(
            value?.column || '',
            value?.values || [],
            event.target.checked,
          )
        }
      >
        {loadingPeriods
          ? t('Loading period values…')
          : t('Show monthly periods only')}
      </Checkbox>
      <Typography.Text type="secondary">
        {t(
          'Each selected region becomes a separate chart series. Monthly only excludes annual period totals from the selected period filter.',
        )}
      </Typography.Text>
    </Space>
  );
};

export default DHIS2RegionSeriesControl;
