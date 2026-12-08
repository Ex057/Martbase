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
import {
  buildQueryContext,
  ensureIsArray,
  getXAxisColumn,
  isXAxisSet,
  normalizeOrderBy,
  PostProcessingPivot,
  QueryFormData,
} from '@superset-ui/core';
import {
  contributionOperator,
  extractExtraMetrics,
  flattenOperator,
  isTimeComparison,
  pivotOperator,
  prophetOperator,
  renameOperator,
  resampleOperator,
  rollingWindowOperator,
  sortOperator,
  timeComparePivotOperator,
  timeCompareOperator,
} from '@superset-ui/chart-controls';
import {
  dhis2ColumnFilterClauses,
  dhis2MonthlyPeriodsClause,
  dhis2RegionSeriesClause,
  dhis2RegionSeriesGroupby,
} from '../../../../src/explore/components/controls/DHIS2ColumnFilterControl/shared';

export default function buildQuery(formData: QueryFormData) {
  // Series breakdown UI retired — groupby is whatever the user put
  // directly into Dimensions. No implicit mutation. dhis2RegionSeriesGroupby
  // reference kept so legacy imports still compile.
  void dhis2RegionSeriesGroupby;
  // Promote metric aggregates from NONE → the column's DHIS2 natural
  // aggregation (dhis2_default_agg) so Superset emits sum()/avg()/etc.
  // instead of any(). User-chosen aggregates are left untouched.
  // eslint-disable-next-line @typescript-eslint/no-require-imports, global-require
  const {
    normalizeFormDataMetricAggregates,
    expandRelativePeriodsInAdhocFilters,
    applyPanelAndSeriesToGroupby,
  } = require('src/dhis2/chartCapability') as {
    normalizeFormDataMetricAggregates: (fd: QueryFormData) => QueryFormData;
    expandRelativePeriodsInAdhocFilters: (fd: QueryFormData) => QueryFormData;
    applyPanelAndSeriesToGroupby: (fd: QueryFormData) => QueryFormData;
  };
  const effectiveFormData: QueryFormData = applyPanelAndSeriesToGroupby(
    expandRelativePeriodsInAdhocFilters(
      normalizeFormDataMetricAggregates({ ...formData }),
    ),
  );
  // Capture ``groupby`` from the EFFECTIVE formData, not the raw
  // input, so downstream ``columns`` + ``series_columns`` reflect
  // the stripped / prepended value applyPanelAndSeriesToGroupby
  // produced.  Without this capture the pivotOperator's columns
  // argument references the raw groupby (which may still contain
  // the Category Axis column) and pandas raises "Referenced
  // columns not available in DataFrame" when the SELECT only
  // yielded the stripped version.
  const groupby = effectiveFormData.groupby;
  return buildQueryContext(effectiveFormData, baseQueryObject => {
    /* the `pivotOperatorInRuntime` determines how to pivot the dataframe returned from the raw query.
       1. If it's a time compared query, there will return a pivoted dataframe that append time compared metrics. for instance:

                            MAX(value) MAX(value)__1 year ago MIN(value) MIN(value)__1 year ago
          city               LA                     LA         LA                     LA
          __timestamp
          2015-01-01      568.0                  671.0        5.0                    6.0
          2015-02-01      407.0                  649.0        4.0                    3.0
          2015-03-01      318.0                  465.0        0.0                    3.0

       2. If it's a normal query, there will return a pivoted dataframe.

                     MAX(value)  MIN(value)
          city               LA          LA
          __timestamp
          2015-01-01      568.0         5.0
          2015-02-01      407.0         4.0
          2015-03-01      318.0         0.0

     */
    // only add series limit metric if it's explicitly needed e.g. for sorting
    const extra_metrics = extractExtraMetrics(effectiveFormData);

    const pivotOperatorInRuntime: PostProcessingPivot = isTimeComparison(
      effectiveFormData,
      baseQueryObject,
    )
      ? timeComparePivotOperator(effectiveFormData, baseQueryObject)
      : pivotOperator(effectiveFormData, baseQueryObject);

    const columns = [
      ...(isXAxisSet(effectiveFormData)
        ? ensureIsArray(getXAxisColumn(effectiveFormData))
        : []),
      ...ensureIsArray(groupby),
    ];

    const time_offsets = isTimeComparison(effectiveFormData, baseQueryObject)
      ? effectiveFormData.time_compare
      : [];

    // Merge DHIS2 column filters with existing filters (for relative period support)
    const existingFilters = Array.isArray(baseQueryObject.filters)
      ? baseQueryObject.filters
      : [];
    // Only user-authored DHIS2 column filters contribute here — no
    // legacy per-dimension (region / period) shims. dhis2_region_series
    // payloads on old saved charts are IGNORED; users filter via
    // adhoc_filters and group via Dimensions, both of which are
    // dimension-agnostic.
    const dhis2Filters = dhis2ColumnFilterClauses(formData);
    // Do not surface the aggregate bucket for a missing category value. This
    // applies to both the X axis and a breakdown dimension (series/legend).
    const categoryColumns = [
      ...(isXAxisSet(effectiveFormData)
        ? ensureIsArray(getXAxisColumn(effectiveFormData))
        : []),
      ...ensureIsArray(effectiveFormData.groupby),
    ];
    const emptyCategoryFilters = [...new Set(categoryColumns)].flatMap(col => [
      { col, op: 'IS NOT NULL', val: '' },
      { col, op: '!=', val: '' },
    ]);
    void dhis2MonthlyPeriodsClause;
    void dhis2RegionSeriesClause;

    return [
      {
        ...baseQueryObject,
        metrics: [...(baseQueryObject.metrics || []), ...extra_metrics],
        columns,
        series_columns: groupby,
        ...(isXAxisSet(formData) ? {} : { is_timeseries: true }),
        // todo: move `normalizeOrderBy to extractQueryFields`
        orderby: normalizeOrderBy(baseQueryObject).orderby,
        time_offsets,
        filters: [...existingFilters, ...dhis2Filters, ...emptyCategoryFilters],
        /* Note that:
          1. The resample, rolling, cum, timeCompare operators should be after pivot.
          2. the flatOperator makes multiIndex Dataframe into flat Dataframe
        */
        post_processing: [
          pivotOperatorInRuntime,
          rollingWindowOperator(effectiveFormData, baseQueryObject),
          timeCompareOperator(effectiveFormData, baseQueryObject),
          resampleOperator(effectiveFormData, baseQueryObject),
          renameOperator(effectiveFormData, baseQueryObject),
          contributionOperator(
            effectiveFormData,
            baseQueryObject,
            time_offsets,
          ),
          sortOperator(effectiveFormData, baseQueryObject),
          flattenOperator(effectiveFormData, baseQueryObject),
          // todo: move prophet before flatten
          prophetOperator(effectiveFormData, baseQueryObject),
        ],
      },
    ];
  });
}
