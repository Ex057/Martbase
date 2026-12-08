/*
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

import { buildQueryContext, QueryFormData } from '@superset-ui/core';
import { dhis2ColumnFilterClauses } from '../../explore/components/controls/DHIS2ColumnFilterControl/shared';
import { sanitizeDHIS2ColumnName } from '../../features/datasets/AddDataset/DHIS2ParameterBuilder/sanitize';
import { resolveDHIS2MetricLabel } from '../../utils/dhis2MetricLabel';
import { getDatasourceBoundaryLevels } from './boundaryLevels';
import {
  MAP_METRIC_FALLBACK_KEY,
  activeMetric,
  allMetrics,
} from 'src/dhis2/chartCapability';

function markMetricFallback(
  formData: QueryFormData,
  reason: 'missing_metric' | 'unresolved_metric',
  message: string,
): void {
  // G16/G28 — side-channel flag on the chart's formData so transformProps
  // can render a validation banner. Mutation is intentional: the same
  // formData instance flows into transformProps within a single render.
  (formData as any)[MAP_METRIC_FALLBACK_KEY] = {
    active: true,
    reason,
    message,
  };
}

function clearMetricFallback(formData: QueryFormData): void {
  if ((formData as any)[MAP_METRIC_FALLBACK_KEY]) {
    delete (formData as any)[MAP_METRIC_FALLBACK_KEY];
  }
}

function parseColumnExtra(extra: unknown): Record<string, any> | undefined {
  if (!extra) {
    return undefined;
  }
  if (typeof extra === 'string') {
    try {
      return JSON.parse(extra);
    } catch {
      return undefined;
    }
  }
  if (typeof extra === 'object') {
    return extra as Record<string, any>;
  }
  return undefined;
}

export default function buildQuery(formData: QueryFormData) {
  const formDataAny = formData as any;
  // G16 + flexibility — honour the active-metric selection when multiple
  // metrics are supplied. The author's full selection is preserved on
  // formData.metrics; the Active metric control (Explore) or chart-local
  // selector (dashboard) identifies which metric this query should return.
  // Legacy single-metric payloads keep working (activeMetric falls back to
  // the lone formData.metric).
  const resolvedActiveMetric = (activeMetric(formData) ??
    formDataAny.metric) as any;
  const {
    tooltip_columns = [],
    granularity_sqla,
    org_unit_column,
    boundary_levels,
    boundary_level,
    aggregation_method,
  } = formData;
  const metric = resolvedActiveMetric;
  formDataAny._dhis2_available_metrics = allMetrics(formData).length;
  const focusSelectedBoundaryWithChildren = Boolean(
    formDataAny?.focusSelectedBoundaryWithChildren ??
      formDataAny?.focus_selected_boundary_with_children,
  );
  const dashboardFilters =
    formDataAny?.extra_form_data?.filters ||
    formDataAny?.extraFormData?.filters ||
    [];

  const hierarchyColumnsValue = formDataAny?.dhis2_hierarchy_columns;
  const rawHierarchyColumns = Array.isArray(hierarchyColumnsValue)
    ? hierarchyColumnsValue
    : typeof hierarchyColumnsValue === 'string'
      ? (() => {
          try {
            const parsed = JSON.parse(hierarchyColumnsValue);
            return Array.isArray(parsed) ? parsed : [];
          } catch {
            return [];
          }
        })()
      : [];

  const sanitizedHierarchyColumns = rawHierarchyColumns
    .map((column: unknown) => sanitizeDHIS2ColumnName(String(column || '')))
    .filter(Boolean);

  return buildQueryContext(formData, baseQueryObject => {
    // Check if this is a DHIS2 dataset by looking at the datasource SQL
    // For DHIS2 datasets, we don't execute SQL through the standard chart API
    // Instead, DHIS2Map will fetch data via DHIS2DataLoader
    const datasourceAny = (baseQueryObject as any)?.datasource || {};
    const datasourceSql = datasourceAny?.sql || '';
    const extraRaw = datasourceAny?.extra;
    let extraParsed: any;
    try {
      extraParsed =
        typeof extraRaw === 'string' ? JSON.parse(extraRaw) : extraRaw;
    } catch {
      extraParsed = null;
    }
    // Find the period column name from datasource columns (marked with dhis2_is_period)
    const periodColumnName = Array.isArray(datasourceAny?.columns)
      ? (() => {
          const col = datasourceAny.columns.find((c: any) => {
            const extra = parseColumnExtra(c?.extra);
            return (
              extra?.dhis2_is_period === true || extra?.dhis2IsPeriod === true
            );
          });
          return col ? String(col?.column_name || '').trim() : null;
        })()
      : null;

    const hierarchyColumnsFromDatasource = Array.isArray(datasourceAny?.columns)
      ? getDatasourceBoundaryLevels(datasourceAny.columns)
          .map(level => String(level.columnName || '').trim())
          .filter(Boolean)
      : [];
    const effectiveHierarchyColumns =
      sanitizedHierarchyColumns.length > 0
        ? sanitizedHierarchyColumns
        : hierarchyColumnsFromDatasource.map((column: string) =>
            sanitizeDHIS2ColumnName(column),
          );
    const isStagedLocalDataset =
      extraParsed?.dhis2_staged_local === true ||
      extraParsed?.dhis2StagedLocal === true ||
      formDataAny?.dhis2_staged_local_dataset === true ||
      formDataAny?.dhis2_staged_local_dataset === 'true' ||
      formDataAny?.dhis2StagedLocalDataset === true;
    let isDHIS2Dataset =
      datasourceSql.includes('/* DHIS2:') ||
      datasourceSql.includes('-- DHIS2:');

    if (!isDHIS2Dataset) {
      if (extraParsed?.dhis2_params) {
        isDHIS2Dataset = true;
      }
    }

    // For DHIS2 datasets, return a minimal safe query.
    // Explore still calls /api/v1/chart/data; an empty query triggers a 400.
    // We keep it tiny to avoid heavy backend work while letting DHIS2Map fetch via DHIS2DataLoader.
    if (isDHIS2Dataset && !isStagedLocalDataset) {
      // Determine the selected boundary level for hierarchy column selection
      let selectedLevel = 2;
      if (Array.isArray(boundary_levels) && boundary_levels.length > 0) {
        selectedLevel = Math.min(...boundary_levels);
      } else if (boundary_level) {
        selectedLevel = Array.isArray(boundary_level)
          ? boundary_level[0]
          : boundary_level;
      }

      const minimalColumns: string[] = org_unit_column
        ? [sanitizeDHIS2ColumnName(org_unit_column)]
        : [];

      if (!metric || metric === '') {
        markMetricFallback(
          formData,
          'missing_metric',
          'No thematic metric selected — the map colours reflect row counts. Pick a metric to shade by analytical value.',
        );
      } else {
        clearMetricFallback(formData);
      }
      const minimalMetric =
        metric && metric !== ''
          ? metric
          : {
              expressionType: 'SQL',
              sqlExpression: 'COUNT(*)',
              label: '__count',
            };

      return [
        {
          ...baseQueryObject,
          // Minimal query to avoid "Empty query" backend error
          columns: minimalColumns,
          metrics: [minimalMetric],
          row_limit: 1,
          // Mark this as a DHIS2 query so we know to skip chart API execution
          is_dhis2: true,
          // Pass the selected boundary level so data loading can fetch appropriate org units
          dhis2_boundary_level: selectedLevel,
          dhis2_boundary_levels: boundary_levels || [selectedLevel],
        },
      ];
    }

    // For non-DHIS2 datasets, use standard query building
    // Get the metric - could be a string column name or a metric object.
    // Notes on the fallback chain:
    //  • column?.column_name – for simple column metrics
    //  • label – for SQL expression metrics where label carries the column name
    //    (e.g. label='SUM(malaria_cases)' → sqlAggPattern strips the wrapper)
    //  • expressionType is NOT a useful fallback ('SQL' is not a column name)
    //  • Final fallback is '' (not 'value'): 'value' is the raw PostgreSQL
    //    staging-table column that does NOT exist in DuckDB/ClickHouse serving
    //    tables.  Falling back to it generates a DuckDB Binder Error.  An empty
    //    string causes sanitizedMetric to be falsy → aggregatedMetric = undefined
    //    → safeMetrics uses COUNT(*) so the chart renders without crashing.
    let metricColumn =
      typeof metric === 'string'
        ? metric
        : (metric as any)?.column?.column_name || (metric as any)?.label || '';

    // Extract column name from SQL aggregate functions like SUM(column_name)
    const sqlAggPattern =
      /^(SUM|AVG|COUNT|MIN|MAX|STDDEV|VARIANCE)\s*\(\s*([^)]+)\s*\)$/i;
    const sqlMatch = metricColumn.match(sqlAggPattern);
    if (sqlMatch) {
      // Use just the column name, not the SUM() wrapper
      metricColumn = sqlMatch[2].trim();
    }

    // Sanitize the metric name to match backend column naming.
    // Guard: 'value' and 'value_numeric' are raw PostgreSQL staging-table
    // columns that do NOT exist in DuckDB/ClickHouse serving tables.  If a
    // saved chart references them on a staged-local dataset, treat the metric
    // as unset so we fall back to COUNT(*) rather than crashing with a Binder
    // Error.
    const _rawSanitized = sanitizeDHIS2ColumnName(metricColumn);
    const sanitizedMetric =
      isStagedLocalDataset &&
      (_rawSanitized === 'value' || _rawSanitized === 'value_numeric')
        ? ''
        : _rawSanitized;

    // Sanitize org_unit_column if provided
    const sanitizedOrgUnitColumn = org_unit_column
      ? sanitizeDHIS2ColumnName(org_unit_column)
      : undefined;
    const geographyColumnSet = new Set([
      sanitizedOrgUnitColumn,
      ...effectiveHierarchyColumns,
    ]);
    const hasDashboardGeographyFilter = dashboardFilters.some((filter: any) => {
      const filterColumn = sanitizeDHIS2ColumnName(String(filter?.col || ''));
      const hasValue = Array.isArray(filter?.val)
        ? filter.val.length > 0
        : filter?.val !== undefined &&
          filter?.val !== null &&
          filter?.val !== '';
      return geographyColumnSet.has(filterColumn) && hasValue;
    });
    const shouldQueryFocusedChildren =
      focusSelectedBoundaryWithChildren && hasDashboardGeographyFilter;
    const selectedFocusOrgUnitColumn = (() => {
      if (
        !shouldQueryFocusedChildren ||
        !sanitizedOrgUnitColumn ||
        effectiveHierarchyColumns.length === 0
      ) {
        return sanitizedOrgUnitColumn;
      }

      const currentIndex = effectiveHierarchyColumns.indexOf(
        sanitizedOrgUnitColumn,
      );
      if (
        currentIndex >= 0 &&
        currentIndex < effectiveHierarchyColumns.length - 1
      ) {
        // Focus mode colors the next hierarchy level down, so the terminal OU
        // restriction must also target that child column rather than the
        // original parent selection.
        return effectiveHierarchyColumns[currentIndex + 1];
      }

      return sanitizedOrgUnitColumn;
    })();
    const dhis2QueryExtras = {
      ...(baseQueryObject.extras || {}),
      ...(selectedFocusOrgUnitColumn
        ? {
            dhis2_selected_org_unit_column: selectedFocusOrgUnitColumn,
          }
        : {}),
      // DHIS2 Maps need to aggregate from child OUs if the selected level is
      // empty. The restrictive "terminal" constraint (which requires all
      // deeper levels to be NULL) prevents this, producing "No Data" for maps
      // whose MART tables only contain granular (facility-level) data.
      // Set to false to allow aggregation while still enforcing the
      // "selected level must be non-null" rule.
      dhis2_terminal_hierarchy_filtering: false,
    };

    // Sanitize tooltip columns
    const sanitizedTooltipColumns = (tooltip_columns || []).map((col: any) => {
      const colString =
        typeof col === 'string' ? col : col?.label || col?.name || String(col);
      return sanitizeDHIS2ColumnName(colString);
    });

    // Build columns array - request all needed columns as dimensions
    const normalizedAggregationMethod = String(
      aggregation_method || '',
    ).toLowerCase();
    const usesRawMetricRows =
      normalizedAggregationMethod === 'latest' ||
      normalizedAggregationMethod === 'none';

    const columns: string[] = [];
    const addColumn = (columnName?: string) => {
      if (columnName && !columns.includes(columnName)) {
        columns.push(columnName);
      }
    };

    // Staged-local maps include ALL hierarchy columns in the GROUP BY so:
    //  - Tooltips can display the full OU path (national → region → district)
    //  - Focus mode can color child boundaries without a second query
    // Terminal-level filtering is handled server-side by
    // build_terminal_hierarchy_sqla_predicate, which ensures only rows where
    // the selected level is populated (and all deeper levels are empty) are
    // returned.  NULL deeper columns group together correctly in SQL.
    if (isStagedLocalDataset && effectiveHierarchyColumns.length > 0) {
      effectiveHierarchyColumns.forEach(addColumn);
    } else {
      addColumn(sanitizedOrgUnitColumn);
    }

    // Always include the period column in the group-by for DHIS2 maps, so the
    // result carries one row PER org-unit × period. The map aggregates all
    // loaded periods per org unit for its default display (unchanged), and the
    // period data-zoom slider — a pure client-side toggle — scrubs across
    // whatever periods loaded. Resolve robustly, since the datasource-derived
    // lookup (periodColumnName) doesn't always fire in the browser: a named
    // column first, then granularity_sqla, then any `dhis2_is_period` column,
    // and finally the literal `period` (DHIS2 serving tables always expose it).
    const resolvedPeriodColumn = (() => {
      if (periodColumnName) return periodColumnName;
      if (granularity_sqla) return sanitizeDHIS2ColumnName(granularity_sqla);
      const cols = Array.isArray(datasourceAny?.columns)
        ? datasourceAny.columns
        : [];
      // A column literally named `period` (never `period_variant`).
      const byName = cols.find(
        (c: any) =>
          sanitizeDHIS2ColumnName(String(c?.column_name || '')) === 'period',
      );
      if (byName?.column_name) {
        return sanitizeDHIS2ColumnName(String(byName.column_name));
      }
      // Else any column flagged dhis2_is_period (re-checked here).
      const byFlag = cols.find((c: any) => {
        const extra = parseColumnExtra(c?.extra);
        return extra?.dhis2_is_period === true || extra?.dhis2IsPeriod === true;
      });
      if (byFlag?.column_name) {
        return sanitizeDHIS2ColumnName(String(byFlag.column_name));
      }
      // Last resort: the DHIS2 serving-table convention — but only for DHIS2
      // datasets, which always expose a `period` column. Never invent a
      // `period` column for a dataset that may not have one (SQL would fail).
      if (isStagedLocalDataset || isDHIS2Dataset) {
        return 'period';
      }
      return null;
    })();
    if (resolvedPeriodColumn) {
      addColumn(resolvedPeriodColumn);
    }

    // Add tooltip columns
    if (sanitizedTooltipColumns && sanitizedTooltipColumns.length > 0) {
      sanitizedTooltipColumns.forEach(addColumn);
    }

    const aggregateFunction = (() => {
      switch (normalizedAggregationMethod) {
        case 'average':
          return 'AVG';
        case 'max':
          return 'MAX';
        case 'min':
          return 'MIN';
        case 'count':
          return 'COUNT';
        default:
          return 'SUM';
      }
    })();
    const metricLabel =
      (typeof metric === 'string'
        ? undefined
        : resolveDHIS2MetricLabel(metric as any)) ||
      (sanitizedMetric
        ? aggregateFunction
          ? `${aggregateFunction}(${sanitizedMetric})`
          : sanitizedMetric
        : undefined);
    const aggregatedMetric =
      sanitizedMetric && !usesRawMetricRows
        ? {
            expressionType: 'SQL' as const,
            sqlExpression: aggregateFunction
              ? `${aggregateFunction}(${sanitizedMetric})`
              : sanitizedMetric,
            label:
              metricLabel ||
              (aggregateFunction
                ? `${aggregateFunction}(${sanitizedMetric})`
                : sanitizedMetric),
          }
        : undefined;

    // Fallback metric so the backend never receives an empty metrics array
    // (which causes a 500). When no user metric is selected we aggregate
    // a non-null constant so the GROUP BY still returns one row per OU.
    // For latest / none aggregation the backend returns raw rows (no aggregate);
    // the client resolves the displayed value. Use an empty metrics array so the
    // GROUP BY returns one row per unique column combination.
    const safeMetrics = aggregatedMetric
      ? [aggregatedMetric]
      : usesRawMetricRows
        ? []
        : [
            {
              expressionType: 'SQL' as const,
              sqlExpression: 'COUNT(*)',
              label: '__count',
            },
          ];

    if (aggregatedMetric || usesRawMetricRows) {
      clearMetricFallback(formData);
    } else if (sanitizedMetric && !aggregatedMetric) {
      markMetricFallback(
        formData,
        'unresolved_metric',
        'The selected metric could not be resolved against the dataset. The map is coloured by row count.',
      );
    } else {
      markMetricFallback(
        formData,
        'missing_metric',
        'No thematic metric selected — the map is coloured by row count. Choose a metric to shade by analytical value.',
      );
    }

    if (usesRawMetricRows) {
      // Latest / none need the raw metric rows so the map can resolve the
      // displayed value client-side after the focused-parent filter is applied.
      addColumn(sanitizedMetric);
    }

    // Hierarchy-aware null filtering: exclude rows where the terminal hierarchy
    // column is NULL. This is more reliable than filtering by ou_level because:
    //   1. In DuckDB serving tables, ou_level is NULL for all rows when DHIS2
    //      analytics API doesn't include level metadata (the common case).
    //   2. Filtering IS NOT NULL on the terminal column directly expresses the
    //      intended analytical grain: "only rows at this OU level".
    //   3. Works consistently across DuckDB, ClickHouse, and PostgreSQL.
    //
    // The filter_null_ou_column form-data option allows opting out (default: true).
    const filterNullOuColumn = formDataAny?.filter_null_ou_column !== false;
    const terminalColForNullFilter = shouldQueryFocusedChildren
      ? selectedFocusOrgUnitColumn
      : sanitizedOrgUnitColumn;
    // Only add the null-exclusion filter when:
    //   - The option is enabled (default true)
    //   - There IS a terminal OU column to filter on
    //   - The dataset has hierarchy columns (so this is a hierarchy-based map)
    const ouNullExclusionFilter =
      filterNullOuColumn &&
      terminalColForNullFilter &&
      effectiveHierarchyColumns.length > 0
        ? {
            col: terminalColForNullFilter,
            op: 'IS NOT NULL' as const,
            val: null as any,
          }
        : null;

    // Build filters from the DHIS2ColumnFilterControl (dhis2_column_filters):
    // each {column, values} entry becomes a WHERE col IN (...) clause, with any
    // relative period token (REL::LAST_12_MONTHS) expanded on every query so the
    // chart tracks newly synced periods. Shared with every other DHIS2 chart.
    const columnExtraFilters = dhis2ColumnFilterClauses(formData);
    // Note: any pinned period filter is intentionally respected — the period
    // slider scrubs across whatever periods the chart loaded.

    // Combine existing adhoc filters with the column filters.
    // Never let time_range through for staged local datasets: the period
    // column is a DHIS2 period string (e.g. "2024Q1"), not a SQL datetime,
    // so standard date-range SQL from the backend always fails with 500.
    const existingFilters = Array.isArray((baseQueryObject as any).filters)
      ? (baseQueryObject as any).filters
      : [];
    const combinedFilters = [
      ...existingFilters,
      ...columnExtraFilters,
      ...(ouNullExclusionFilter ? [ouNullExclusionFilter] : []),
    ];

    // For staged serving-table datasets, aggregate on the backend whenever
    // possible so the map receives one row per displayed OU instead of one row
    // per raw metric value. Only "latest" keeps raw rows.
    return [
      {
        ...baseQueryObject,
        extras: dhis2QueryExtras,
        columns,
        metrics: safeMetrics,
        filters: combinedFilters,
        // When period is grouped in, the result is org-units × periods rows, so
        // lift the cap accordingly (0 means unlimited, which can cause issues,
        // so use an explicit high cap). Otherwise keep the standard limit.
        row_limit:
          baseQueryObject.row_limit || (resolvedPeriodColumn ? 100000 : 10000),
        // Period column is a DHIS2 string (e.g. "2024Q1"), NOT a SQL datetime.
        // Passing any time_range value causes the backend to generate invalid
        // date-range SQL which always results in a 500.  Use the dedicated
        // dhis2_filter_periods control instead.
        time_range: 'No filter',
      },
    ];
  });
}
