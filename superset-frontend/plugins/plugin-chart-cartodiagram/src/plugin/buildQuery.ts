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
import { QueryFormData, getChartBuildQueryRegistry } from '@superset-ui/core';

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
  formData = require('src/dhis2/chartCapability').expandRelativePeriodsInAdhocFilters(formData);
  const {
    selected_chart: selectedChartString,
    geom_column: geometryColumn,
    extra_form_data: extraFormData,
  } = formData;
  const selectedChart = JSON.parse(selectedChartString);
  const vizType = selectedChart.viz_type;
  const chartFormData = JSON.parse(selectedChart.params);
  // Pass extra_form_data to chartFormData so that
  // dashboard filters will also be applied to the charts
  // on the map.
  chartFormData.extra_form_data = {
    ...chartFormData.extra_form_data,
    ...extraFormData,
  };

  // adapt groupby property to ensure geometry column always exists
  // and is always at first position. Deduplicate so an existing user
  // selection equal to the geometry column does not alter query grain
  // (G26 — auxiliary field duplication).
  let { groupby } = chartFormData;
  if (!groupby) {
    groupby = [];
  }
  const groupbyWithoutGeom = (groupby as any[]).filter((col: any) => {
    if (col === geometryColumn) return false;
    if (col && typeof col === 'object' && col.column_name === geometryColumn) {
      return false;
    }
    return true;
  });
  chartFormData.groupby = [geometryColumn, ...groupbyWithoutGeom];

  // TODO: find way to import correct type "InclusiveLoaderResult"
  const buildQueryRegistry = getChartBuildQueryRegistry();
  const chartQueryBuilder = buildQueryRegistry.get(vizType) as any;

  const chartQuery = chartQueryBuilder(chartFormData);
  return chartQuery;
}
