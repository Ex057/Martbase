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
  normalizeOrderBy,
  PostProcessingPivot,
  QueryFormData,
  QueryObject,
  isXAxisSet,
  getXAxisColumn,
} from '@superset-ui/core';
import {
  pivotOperator,
  renameOperator,
  flattenOperator,
  isTimeComparison,
  timeComparePivotOperator,
  rollingWindowOperator,
  timeCompareOperator,
  resampleOperator,
} from '@superset-ui/chart-controls';
import {
  dhis2ColumnFilterClauses,
  dhis2MonthlyPeriodsClause,
  dhis2RegionSeriesClause,
  dhis2RegionSeriesGroupby,
} from '../../../../src/explore/components/controls/DHIS2ColumnFilterControl/shared';
import {
  retainFormDataSuffix,
  removeFormDataSuffix,
} from '../utils/formDataSuffix';

export default function buildQuery(formData: QueryFormData) {
  // DHIS2 — promote NONE metric aggregates to the column's natural
  // dhis2_default_agg so sum/avg/etc. is emitted instead of any().
  // User-chosen aggregates flow through unchanged.
  // eslint-disable-next-line @typescript-eslint/no-require-imports, global-require
  formData = require('src/dhis2/chartCapability').normalizeFormDataMetricAggregates(formData);
  // Expand REL:: relative-period tokens inside adhoc_filters so the
  // outgoing query carries concrete codes; the stored chart keeps the
  // tokens and follows the calendar across runs.
  // eslint-disable-next-line @typescript-eslint/no-require-imports, global-require
  formData = require("src/dhis2/chartCapability").expandRelativePeriodsInAdhocFilters(formData);
  formData = require("src/dhis2/chartCapability").applyPanelAndSeriesToGroupby(formData);
  const baseFormData = {
    ...formData,
  };

  const formData1 = removeFormDataSuffix(baseFormData, '_b');
  const formData2 = retainFormDataSuffix(baseFormData, '_b');

  // Get DHIS2 filters from the main formData (not the split versions).
  // Legacy Series breakdown contributions (dhis2RegionSeriesClause /
  // dhis2MonthlyPeriodsClause / dhis2RegionSeriesGroupby) are retired —
  // users filter / group explicitly through adhoc_filters and Dimensions.
  const dhis2Filters = dhis2ColumnFilterClauses(formData);
  void dhis2MonthlyPeriodsClause;
  void dhis2RegionSeriesClause;
  void dhis2RegionSeriesGroupby;

  const queryContexts = [formData1, formData2].map(fd => {
    const effectiveFormData: QueryFormData = { ...fd };
    return buildQueryContext(effectiveFormData, baseQueryObject => {
      const existingFilters = Array.isArray(baseQueryObject.filters)
        ? baseQueryObject.filters
        : [];
      // Filter null/empty buckets in either categorical role. In particular,
      // a breakdown dimension can contain a blank group even when the X axis
      // is set to metric names.
      const categoryColumns = [
        ...(isXAxisSet(formData)
          ? ensureIsArray(getXAxisColumn(formData))
          : []),
        ...ensureIsArray(effectiveFormData.groupby),
      ];
      const emptyCategoryFilters = [...new Set(categoryColumns)].flatMap(
        col => [
          { col, op: 'IS NOT NULL', val: '' },
          { col, op: '!=', val: '' },
        ],
      );

      const queryObject = {
        ...baseQueryObject,
        columns: [
          ...(isXAxisSet(formData)
            ? ensureIsArray(getXAxisColumn(formData))
            : []),
          ...ensureIsArray(effectiveFormData.groupby),
        ],
        series_columns: effectiveFormData.groupby,
        filters: [...existingFilters, ...dhis2Filters, ...emptyCategoryFilters],
        ...(isXAxisSet(formData) ? {} : { is_timeseries: true }),
      };

      const pivotOperatorInRuntime: PostProcessingPivot = isTimeComparison(
        effectiveFormData,
        queryObject,
      )
        ? timeComparePivotOperator(effectiveFormData, queryObject)
        : pivotOperator(effectiveFormData, queryObject);

      const tmpQueryObject = {
        ...queryObject,
        time_offsets: isTimeComparison(effectiveFormData, queryObject)
          ? effectiveFormData.time_compare
          : [],
        post_processing: [
          pivotOperatorInRuntime,
          rollingWindowOperator(effectiveFormData, queryObject),
          timeCompareOperator(effectiveFormData, queryObject),
          resampleOperator(effectiveFormData, queryObject),
          renameOperator(effectiveFormData, queryObject),
          flattenOperator(effectiveFormData, queryObject),
        ],
      } as QueryObject;
      return [normalizeOrderBy(tmpQueryObject)];
    });
  });

  return {
    ...queryContexts[0],
    queries: [...queryContexts[0].queries, ...queryContexts[1].queries],
  };
}
