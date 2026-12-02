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

import { DHIS2RegionSeries, isMonthlyPeriod } from './shared';

interface DatasourceColumn {
  column_name: string;
  verbose_name?: string;
  extra?: string | Record<string, unknown>;
}

interface Props {
  value?: DHIS2RegionSeries | null;
  onChange?: (value: DHIS2RegionSeries | null) => void;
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
}: Props) => {
  const [regionOptions, setRegionOptions] = useState<string[]>([]);
  const [monthlyPeriodValues, setMonthlyPeriodValues] = useState<string[]>();
  const [loading, setLoading] = useState(false);
  const [loadingPeriods, setLoadingPeriods] = useState(false);
  // Series breakdown offers DIMENSION columns only — excluding numeric
  // / measure columns ("data variables"). A column is eligible when it
  // is groupable, non-numeric, and not flagged as a DHIS2 data element
  // / indicator. Org-unit hierarchy columns still rank first so DHIS2
  // users see familiar options at the top.
  const columns = useMemo(() => {
    const all = datasource?.columns || [];
    const isNumericLike = (col: DatasourceColumn) => {
      const extra = parseExtra(col.extra);
      // Strip ClickHouse "Nullable(X)", "LowCardinality(X)", "Array(X)"
      // wrappers before matching. type_generic===0 is Superset's own
      // numeric classification (0=NUMERIC, 1=STRING, 2=TEMPORAL).
      if ((col as any).type_generic === 0) return true;
      const rawType = String(
        (extra as any).type ?? (col as any).type ?? (extra as any).dataType ?? '',
      );
      const type = rawType
        .replace(/^(Nullable|LowCardinality|Array)\s*\(([^)]+)\)$/i, '$2')
        .toUpperCase();
      return /^(INT|BIGINT|FLOAT|DOUBLE|NUMERIC|DECIMAL|REAL|LONG|SMALLINT|TINYINT|MONEY|UINT|INT8|INT16|INT32|INT64|UINT8|UINT16|UINT32|UINT64|FLOAT32|FLOAT64|NUMBER)/i.test(
        type,
      );
    };
    const isMetricColumn = (col: DatasourceColumn) => {
      const extra = parseExtra(col.extra);
      // Superset flags: groupby=false → non-dimension; is_dttm handled
      // separately below.
      if ((col as any).groupby === false) return true;
      if ((col as any).filterable === false) return true;
      if ((col as any).is_metric === true) return true;
      if ((extra as any).dhis2_is_data_element === true) return true;
      if ((extra as any).dhis2_is_indicator === true) return true;
      if ((extra as any).dhis2_is_metric === true) return true;
      return false;
    };
    const eligible = all.filter(
      col => !isNumericLike(col) && !isMetricColumn(col),
    );
    return eligible
      .map(col => ({
        col,
        rank: parseExtra(col.extra).dhis2_is_ou_hierarchy === true ? 0 : 1,
      }))
      .sort((a, b) => a.rank - b.rank)
      .map(entry => entry.col);
  }, [datasource?.columns]);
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
    setMonthlyPeriodValues(undefined);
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
          setMonthlyPeriodValues((response.json?.result || []).filter(isMonthlyPeriod));
        }
      })
      .catch(() => {
        if (!cancelled) setMonthlyPeriodValues(undefined);
      })
      .finally(() => {
        if (!cancelled) setLoadingPeriods(false);
      });

    return () => {
      cancelled = true;
    };
  }, [datasetId, stagedDatasetId, periodColumn]);

  useEffect(() => {
    if (!value?.monthlyPeriodsOnly || !periodColumn || loadingPeriods || !monthlyPeriodValues) return;
    const currentPeriods = value.monthlyPeriodValues;
    if (
      value.periodColumn !== periodColumn ||
      currentPeriods?.join('|') !== monthlyPeriodValues.join('|')
    ) {
      onChange?.({
        ...value,
        periodColumn,
        monthlyPeriodValues,
      });
    }
  }, [monthlyPeriodValues, loadingPeriods, onChange, periodColumn, value]);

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
            monthlyPeriodValues,
          }
        : null,
    );
  };

  return (
    <Space direction="vertical" size={8} style={{ width: '100%' }}>
      <Select
        allowClear
        value={value?.column}
        placeholder={t('Select a dimension column')}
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
            ? t('Select values to compare')
            : t('Pick a dimension first')
        }
        options={regionOptions.map(region => ({
          value: region,
          label: region,
        }))}
        loading={loading}
        disabled={!value?.column}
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
        disabled={!periodColumn || loadingPeriods || !monthlyPeriodValues}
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
          'Each selected metric is broken down by the picked dimension values. When the dimension is a period column, the Monthly toggle further narrows to monthly observations.',
        )}
      </Typography.Text>
    </Space>
  );
};

export default DHIS2RegionSeriesControl;
