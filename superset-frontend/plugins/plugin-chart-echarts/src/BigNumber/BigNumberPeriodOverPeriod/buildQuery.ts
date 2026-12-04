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
  PostProcessingRule,
  ensureIsArray,
} from '@superset-ui/core';
import {
  isTimeComparison,
  timeCompareOperator,
} from '@superset-ui/chart-controls';
import { isEmpty } from 'lodash';
import { dhis2ColumnFilterClauses } from 'src/explore/components/controls/DHIS2ColumnFilterControl/shared';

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
  const { cols: groupby } = formData;

  const queryContextA = buildQueryContext(formData, baseQueryObject => {
    const postProcessing: PostProcessingRule[] = [];
    postProcessing.push(timeCompareOperator(formData, baseQueryObject));

    const nonCustomNorInheritShifts = ensureIsArray(
      formData.time_compare,
    ).filter((shift: string) => shift !== 'custom' && shift !== 'inherit');
    const customOrInheritShifts = ensureIsArray(formData.time_compare).filter(
      (shift: string) => shift === 'custom' || shift === 'inherit',
    );

    let timeOffsets: string[] = [];

    // Shifts for non-custom or non inherit time comparison
    if (!isEmpty(nonCustomNorInheritShifts)) {
      timeOffsets = nonCustomNorInheritShifts;
    }

    // Shifts for custom or inherit time comparison
    if (!isEmpty(customOrInheritShifts)) {
      if (customOrInheritShifts.includes('custom')) {
        timeOffsets = timeOffsets.concat([formData.start_date_offset]);
      }
      if (customOrInheritShifts.includes('inherit')) {
        timeOffsets = timeOffsets.concat(['inherit']);
      }
    }

    // Merge DHIS2 column filters
    const existingFilters = Array.isArray(baseQueryObject.filters)
      ? baseQueryObject.filters
      : [];
    const dhis2Filters = dhis2ColumnFilterClauses(formData);

    return [
      {
        ...baseQueryObject,
        groupby,
        post_processing: postProcessing,
        filters: [...existingFilters, ...dhis2Filters],
        time_offsets: isTimeComparison(formData, baseQueryObject)
          ? ensureIsArray(timeOffsets)
          : [],
      },
    ];
  });

  return {
    ...queryContextA,
  };
}
