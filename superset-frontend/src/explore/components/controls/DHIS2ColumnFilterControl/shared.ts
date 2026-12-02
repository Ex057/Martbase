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

/**
 * Reusable DHIS2 "Data Filters" control — the same period (relative/fixed) and
 * column filter the DHIS2 maps use, packaged so ANY chart type can drop it in.
 *
 * Two pieces:
 *   - `dhis2DataFiltersControlSetRow` / `dhis2DataFiltersSection` — the control
 *     panel entry. Spread the row into an existing section, or add the whole
 *     section to `controlPanelSections`.
 *   - `dhis2ColumnFilterClauses` — call this in the chart's buildQuery to turn
 *     the stored filters into standard query `filters`, expanding any relative
 *     period token (REL::LAST_12_MONTHS) against the calendar so a saved chart
 *     always queries the current window.
 *
 * The map charts (DHIS2Map, UGMaps) keep their own bespoke wiring for now; new
 * chart types should use these helpers.
 */
import {
  buildQueryContext,
  dhis2ColumnFilterClauses,
  isMonthlyPeriod,
  NO_MONTHLY_PERIOD,
  QueryFormData,
  t,
} from '@superset-ui/core';

export { dhis2ColumnFilterClauses, isMonthlyPeriod };
export interface DHIS2ColumnFilter {
  column: string;
  values: unknown[];
  op?: 'IN' | 'NOT IN';
}

export interface DHIS2RegionSeries {
  column: string;
  values: string[];
  monthlyPeriodsOnly?: boolean;
  periodColumn?: string;
  annualPeriodValues?: string[];
  monthlyPeriodValues?: string[];
}

/** A standard query filter clause the query pipeline understands. */
export interface QueryFilterClause {
  col: string;
  op: 'IN' | 'NOT IN';
  val: string[];
}

const CONTROL_DESCRIPTION = t(
  'Add one or more column filters. ' +
    'Select a column, then choose from its actual values in the data. ' +
    'Period column: pick a relative range (e.g. "Last 12 months") or fixed ' +
    'periods like 2024Q1, 2024, 202401. Multiple filters are combined with AND.',
);

/**
 * The control-set row, for splicing into an existing control panel section.
 * `renderTrigger` is intentionally omitted: changing a filter must re-run the
 * query, not just re-render.
 */
export const dhis2DataFiltersControlSetRow = [
  {
    name: 'dhis2_column_filters',
    config: {
      type: 'DHIS2ColumnFilterControl',
      label: t('Data Filters'),
      description: CONTROL_DESCRIPTION,
      default: [] as DHIS2ColumnFilter[],
      mapStateToProps: (state: any) => {
        // Pull every column currently acting as a dimension on this
        // chart (groupby + x_axis + extra Pivot columns slot). The
        // picker boosts these to the top of the Column Filter dropdown
        // so filtering an active dimension is a single click.
        const fd = state?.form_data || {};
        const toNames = (v: unknown): string[] => {
          const list = Array.isArray(v) ? v : v == null ? [] : [v];
          return list
            .map(item => {
              if (typeof item === 'string') return item;
              if (item && typeof item === 'object') {
                const anyItem = item as Record<string, unknown>;
                return (
                  (anyItem.column_name as string) ||
                  (anyItem.label as string) ||
                  ''
                );
              }
              return '';
            })
            .filter(Boolean);
        };
        const selectedDimensions = Array.from(
          new Set([
            ...toNames(fd.groupby),
            ...toNames(fd.x_axis),
            ...toNames(fd.columns),
            ...toNames(fd.groupbyRows),
            ...toNames(fd.groupbyColumns),
          ]),
        );
        return {
          datasource: state.datasource,
          selectedDimensions,
        };
      },
    },
  },
];

/**
 * The single "Filters" section for every chart — uses Superset's
 * native adhoc_filters control, which already ships column +
 * operator + value-dropdown (values preloaded from the dataset).
 * That is exactly the "unified filter with operators + preloaded
 * values" UX we want, and it works for ANY column, not just DHIS2
 * dimensions.
 *
 * The DHIS2ColumnFilterControl row is no longer rendered here —
 * dhis2ColumnFilterClauses is retained in @superset-ui/core so saved
 * charts with legacy dhis2_column_filters still apply at query time,
 * but new filters go through adhoc_filters.
 */
export const dhis2DataFiltersSection = {
  label: t('Filters'),
  expanded: true,
  controlSetRows: [['adhoc_filters']],
};

/**
 * Optional dimension-as-series breakdown. Any categorical column can
 * drive the series split — org-unit levels, programmes, data-element
 * groups, custom dimensions, etc. Period filtering (monthly/annual) is
 * optional and only kicks in when the control detects a DHIS2 period
 * column; non-period columns use a plain IN filter.
 */
export const dhis2RegionSeriesSection = {
  label: t('Series breakdown'),
  expanded: true,
  controlSetRows: [
    [
      {
        name: 'dhis2_region_series',
        config: {
          type: 'DHIS2RegionSeriesControl',
          label: t('Dimension as series'),
          description: t(
            'Pick any categorical dimension and select the values to compare. Each selected value renders as a separate series. Works with org-unit levels, programmes, data-element groups, or any other dimension column on the dataset.',
          ),
          default: null,
          mapStateToProps: (state: any) => ({
            datasource: state.datasource,
          }),
        },
      },
    ],
  ],
};

/** Read an optional org-unit level and selected regions for chart series. */
export function dhis2RegionSeriesConfig(
  formData: Record<string, any> | undefined,
): DHIS2RegionSeries | null {
  const raw = (formData?.dhis2RegionSeries ?? formData?.dhis2_region_series) as
    | DHIS2RegionSeries
    | undefined;
  if (
    !raw ||
    typeof raw.column !== 'string' ||
    !raw.column ||
    !Array.isArray(raw.values)
  ) {
    return null;
  }
  const values = raw.values
    .filter((value): value is string => typeof value === 'string')
    .filter(value => value.length > 0);
  return values.length ? { column: raw.column, values } : null;
}

/** Build a standard IN filter for the selected regions. */
export function dhis2RegionSeriesClause(
  formData: Record<string, any> | undefined,
): QueryFilterClause[] {
  const config = dhis2RegionSeriesConfig(formData);
  return config ? [{ col: config.column, op: 'IN', val: config.values }] : [];
}

/** Match available monthly facts, with compatibility for older saved charts. */
export function dhis2MonthlyPeriodsClause(
  formData: Record<string, any> | undefined,
): QueryFilterClause[] {
  const raw = (formData?.dhis2RegionSeries ?? formData?.dhis2_region_series) as
    | DHIS2RegionSeries
    | undefined;
  if (raw?.monthlyPeriodsOnly && raw.periodColumn && Array.isArray(raw.monthlyPeriodValues)) {
    const values = raw.monthlyPeriodValues.filter(isMonthlyPeriod);
    return [{ col: raw.periodColumn, op: 'IN', val: values.length ? values : [NO_MONTHLY_PERIOD] }];
  }
  const annualPeriods = Array.isArray(raw?.annualPeriodValues)
    ? raw.annualPeriodValues.filter(value => /^\d{4}$/.test(value))
    : [];
  return raw?.monthlyPeriodsOnly && raw.periodColumn && annualPeriods.length
    ? [{ col: raw.periodColumn, op: 'NOT IN', val: annualPeriods }]
    : [];
}

/** Add the selected region level to chart series dimensions without duplicates. */
export function dhis2RegionSeriesGroupby(
  formData: Record<string, any> | undefined,
  existingGroupby: unknown,
): string[] {
  const existing = Array.isArray(existingGroupby)
    ? existingGroupby
    : existingGroupby == null
      ? []
      : [existingGroupby];
  const regionSeries = dhis2RegionSeriesConfig(formData);
  return Array.from(
    new Set([
      ...existing.filter(
        (column): column is string => typeof column === 'string',
      ),
      ...(regionSeries ? [regionSeries.column] : []),
    ]),
  );
}

/** What a chart contributes to its own DHIS2-aware query. */
export interface Dhis2QuerySpec {
  /** Dimension columns to group by. */
  columns?: string[];
  /** Metrics to aggregate. */
  metrics?: any[];
  /** Column to order the result by (ascending), e.g. the period/time axis. */
  orderByColumn?: string;
  /** Order descending instead of ascending. */
  orderDesc?: boolean;
}

/**
 * Build a query for a chart on a DHIS2 serving dataset.
 *
 * Every DHIS2 chart needs the same three things the map charts already do, and
 * that the default query builder gets wrong:
 *   - `time_range: 'No filter'` — the period column is a STRING ("2024Q1"), not
 *     a SQL datetime, so any time range makes the backend emit invalid
 *     date-range SQL and 500. This is the #1 "chart doesn't load" cause.
 *   - the DHIS2 Data Filters, with relative period tokens expanded.
 *   - an explicit order (default Superset sorts by the metric, which scrambles a
 *     time axis) — pass `orderByColumn` for charts with a period/time axis.
 *
 * The chart passes its own `columns`/`metrics` (custom-named controls don't
 * reach the default builder, so a chart with e.g. `commodity_column` must map
 * them here).
 */
export function buildDhis2ChartQuery(
  formData: QueryFormData,
  spec: (formData: QueryFormData) => Dhis2QuerySpec = () => ({}),
) {
  return buildQueryContext(formData, baseQueryObject => {
    const {
      columns,
      metrics,
      orderByColumn,
      orderDesc = false,
    } = spec(formData);
    const existingFilters = Array.isArray((baseQueryObject as any).filters)
      ? (baseQueryObject as any).filters
      : [];

    // Resolve the group-by columns, then guarantee the order column is among
    // them: ordering an aggregate query by a column that isn't grouped is a SQL
    // error ("not under aggregate function and not in GROUP BY keys").
    let finalColumns = columns ?? (baseQueryObject as any).columns ?? [];
    if (orderByColumn && !finalColumns.includes(orderByColumn)) {
      finalColumns = [...finalColumns, orderByColumn];
    }

    return [
      {
        ...baseQueryObject,
        columns: finalColumns,
        ...(metrics ? { metrics } : {}),
        filters: [...existingFilters, ...dhis2ColumnFilterClauses(formData)],
        ...(orderByColumn
          ? { orderby: [[orderByColumn, !orderDesc] as [string, boolean]] }
          : {}),
        row_limit: (baseQueryObject as any).row_limit || 10000,
        // See the doc comment: never let a time_range through.
        time_range: 'No filter',
      },
    ];
  });
}
