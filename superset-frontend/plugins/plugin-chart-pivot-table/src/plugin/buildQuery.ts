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
  AdhocColumn,
  buildQueryContext,
  ensureIsArray,
  isPhysicalColumn,
  QueryFormColumn,
  QueryFormOrderBy,
} from '@superset-ui/core';
import { PivotTableQueryFormData } from '../types';
import { dhis2ColumnFilterClauses } from 'src/explore/components/controls/DHIS2ColumnFilterControl/shared';
import { TRUNCATION_KEY } from 'src/dhis2/chartCapability';

function describeMetric(metric: unknown): string {
  if (!metric) return '';
  if (typeof metric === 'string') return metric;
  const anyMetric = metric as Record<string, unknown>;
  return (
    (anyMetric.label as string | undefined) ||
    (anyMetric.optionName as string | undefined) ||
    (anyMetric.sqlExpression as string | undefined) ||
    'the first metric'
  );
}

export default function buildQuery(formData: PivotTableQueryFormData) {
  // DHIS2 — promote NONE metric aggregates to the column's natural
  // dhis2_default_agg so sum/avg/etc. is emitted instead of any().
  // User-chosen aggregates flow through unchanged.
  // eslint-disable-next-line @typescript-eslint/no-require-imports, global-require
  formData = require('src/dhis2/chartCapability').normalizeFormDataMetricAggregates(formData);
  // Expand REL:: relative-period tokens inside adhoc_filters so the
  // outgoing query carries concrete codes; the stored chart keeps the
  // tokens and follows the calendar across runs.
  // eslint-disable-next-line @typescript-eslint/no-require-imports, global-require
  formData = require('src/dhis2/chartCapability').expandRelativePeriodsInAdhocFilters(formData);
  const { groupbyColumns = [], groupbyRows = [], extra_form_data } = formData;
  const time_grain_sqla =
    extra_form_data?.time_grain_sqla || formData.time_grain_sqla;

  // TODO: add deduping of AdhocColumns
  const columns = Array.from(
    new Set([
      ...ensureIsArray<QueryFormColumn>(groupbyColumns),
      ...ensureIsArray<QueryFormColumn>(groupbyRows),
    ]),
  ).map(col => {
    if (
      isPhysicalColumn(col) &&
      time_grain_sqla &&
      (formData?.temporal_columns_lookup?.[col] ||
        formData.granularity_sqla === col)
    ) {
      return {
        timeGrain: time_grain_sqla,
        columnType: 'BASE_AXIS',
        sqlExpression: col,
        label: col,
        expressionType: 'SQL',
      } as AdhocColumn;
    }
    return col;
  });

  // G18 — disclose the ordering policy so the renderer can show a banner
  // when the result is capped. The transform reads this from formData.
  const { series_limit_metric: declaredOrder, row_limit } =
    (formData as unknown as Record<string, unknown>) ?? {};
  const orderingFallbackLabel =
    declaredOrder != null
      ? undefined
      : Array.isArray((formData as any).metrics) && (formData as any).metrics[0]
        ? describeMetric((formData as any).metrics[0])
        : undefined;
  (formData as any)[TRUNCATION_KEY] = {
    rowLimit: typeof row_limit === 'number' ? row_limit : undefined,
    seriesLimit: undefined,
    orderBy: orderingFallbackLabel ?? (declaredOrder ? 'ranking metric' : undefined),
    hit: false, // transform decides based on observed row count
  };

  return buildQueryContext(formData, baseQueryObject => {
    const { series_limit_metric, metrics, order_desc } = baseQueryObject;
    let orderBy: QueryFormOrderBy[] | undefined;
    if (series_limit_metric) {
      orderBy = [[series_limit_metric, !order_desc]];
    } else if (Array.isArray(metrics) && metrics[0]) {
      orderBy = [[metrics[0], !order_desc]];
    }

    // Merge DHIS2 column filters with existing filters
    const existingFilters = Array.isArray(baseQueryObject.filters)
      ? baseQueryObject.filters
      : [];
    const dhis2Filters = dhis2ColumnFilterClauses(formData);

    return [
      {
        ...baseQueryObject,
        orderby: orderBy,
        columns,
        filters: [...existingFilters, ...dhis2Filters],
      },
    ];
  });
}
