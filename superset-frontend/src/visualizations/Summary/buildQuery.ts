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
import { buildQueryContext, QueryFormData } from '@superset-ui/core';
import {
  dhis2ColumnFilterClauses,
  type QueryFilterClause,
} from 'src/explore/components/controls/DHIS2ColumnFilterControl/shared';
import { resolveFilterValues } from 'src/explore/components/controls/DHIS2ColumnFilterControl/relativePeriods';

type PeriodValueFilter = {
  col?: unknown;
  op?: string;
  val?: unknown;
};

function valuesFromFilter(filter: PeriodValueFilter): string[] {
  const rawValues = Array.isArray(filter.val) ? filter.val : [filter.val];
  return rawValues
    .filter((value): value is string | number =>
      typeof value === 'string' || typeof value === 'number',
    )
    .map(String);
}

function trailingPeriods(anchor: string, count: number): string[] | null {
  const monthly = anchor.match(/^(\d{4})(\d{2})$/);
  if (monthly) {
    const end = Number(monthly[1]) * 12 + Number(monthly[2]) - 1;
    return Array.from({ length: count }, (_, index) => {
      const serial = end - (count - index - 1);
      const year = Math.floor(serial / 12);
      const month = (serial % 12) + 1;
      return `${year}${String(month).padStart(2, '0')}`;
    });
  }

  const quarterly = anchor.match(/^(\d{4})Q([1-4])$/i);
  if (quarterly) {
    const end = Number(quarterly[1]) * 4 + Number(quarterly[2]) - 1;
    return Array.from({ length: count }, (_, index) => {
      const serial = end - (count - index - 1);
      const year = Math.floor(serial / 4);
      const quarter = (serial % 4) + 1;
      return `${year}Q${quarter}`;
    });
  }

  const yearly = anchor.match(/^(\d{4})$/);
  if (yearly) {
    const end = Number(yearly[1]);
    return Array.from({ length: count }, (_, index) =>
      String(end - (count - index - 1)),
    );
  }

  return null;
}

export default function buildQuery(formData: QueryFormData) {
  return buildQueryContext(formData, baseQueryObject => {
    const existingFilters = Array.isArray(baseQueryObject.filters)
      ? baseQueryObject.filters
      : [];
    const dhis2Filters = dhis2ColumnFilterClauses(formData);

    const combinedFilters = [...existingFilters, ...dhis2Filters];
    const primaryQuery = {
      ...baseQueryObject,
      filters: combinedFilters,
    };

    const fd = formData as Record<string, any>;
    const trendPeriodColumn = fd.trendPeriodColumn || fd.trend_period_column;
    const requestedTrendWindow = Number(
      fd.trendWindow ?? fd.trend_window ?? 6,
    );
    // Bound query size even if a chart configuration contains an unreasonable
    // value; the control accepts custom positive integer period counts.
    const trendWindow = Number.isFinite(requestedTrendWindow)
      ? Math.min(60, Math.max(1, Math.floor(requestedTrendWindow)))
      : 6;
    const microVisualType = fd.microVisualType || fd.micro_visual_type;
    const trendEnabled =
      (microVisualType === 'sparkline' || microVisualType === 'mini-bar') &&
      (fd.showMicroViz ?? fd.show_micro_viz) !== false &&
      trendPeriodColumn &&
      trendWindow > 0;

    if (!trendEnabled || (fd.groupby || []).length > 0) {
      return [primaryQuery];
    }

    const periodColumn = String(trendPeriodColumn);
    const periodFilters = combinedFilters.filter(
      (filter: PeriodValueFilter) => String(filter.col) === periodColumn,
    );
    const selectedPeriods = periodFilters.flatMap(valuesFromFilter);
    const resolvedSelectedPeriods = resolveFilterValues(selectedPeriods);
    const anchor = [...resolvedSelectedPeriods].sort().at(-1);
    const windowPeriods = anchor
      ? trailingPeriods(anchor, trendWindow)
      : null;
    const trendFilters = combinedFilters.filter(
      (filter: PeriodValueFilter) => filter.col !== periodColumn,
    ) as QueryFilterClause[];
    if (windowPeriods) {
      trendFilters.push({
        col: periodColumn,
        op: 'IN',
        val: windowPeriods,
      });
    }

    const trendQuery = {
      ...baseQueryObject,
      columns: [periodColumn],
      filters: trendFilters,
      orderby: [[periodColumn, false] as [string, boolean]],
      row_limit: trendWindow,
      time_range: 'No filter',
    };

    return [primaryQuery, trendQuery];
  });
}
