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
  QueryFormData,
  QueryFormOrderBy,
} from '@superset-ui/core';
import { dhis2ColumnFilterClauses } from 'src/explore/components/controls/DHIS2ColumnFilterControl/shared';
import {
  attachLayout,
  emitTruncation,
  deriveFromResult,
} from 'src/dhis2/chartCapability';
import {
  barLayout,
  ChartKind,
  getMetrics,
  MAX_RESULT_ROWS,
  pieLayout,
} from './roles';
import { buildEffectiveLayout } from './effectiveLayout';

export default function buildDhis2LayoutQuery(
  formData: QueryFormData,
  kind: ChartKind,
) {
  const bar = barLayout(formData);
  const pie = pieLayout(formData);
  const columns = [
    ...new Set(
      kind === 'bar'
        ? [...bar.category, ...bar.series]
        : [...pie.panel, ...pie.slices],
    ),
  ];
  // G13 / G14 — compute and attach the versioned EffectiveLayout so
  // transformProps, plotted CSV, cross-filter and persistence all see the
  // same resolved roles. The attachment mutates the form data in place
  // which propagates to transformProps within one chart render cycle.
  const layout = buildEffectiveLayout(formData, kind, undefined);
  attachLayout(formData, layout);
  emitTruncation(
    formData,
    deriveFromResult(0, MAX_RESULT_ROWS, 0, undefined, 'dimension order'),
  );
  return buildQueryContext(formData, base => [
    {
      ...base,
      columns,
      metrics: getMetrics(formData),
      orderby: columns.map<QueryFormOrderBy>(column => [column, true]),
      filters: [...(base.filters || []), ...dhis2ColumnFilterClauses(formData)],
      is_timeseries: false,
      row_limit: MAX_RESULT_ROWS + 1,
    },
  ]);
}
