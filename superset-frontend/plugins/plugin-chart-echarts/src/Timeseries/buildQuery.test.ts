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
/* eslint-disable no-restricted-globals */
import buildQuery from './buildQuery';

jest.mock('@superset-ui/core', () => ({
  ...jest.requireActual('@superset-ui/core/utils/dhis2RelativePeriods'),
  buildQueryContext: jest.fn((formData, buildQueryObject) =>
    buildQueryObject({ filters: [], metrics: [] }),
  ),
  ensureIsArray: (value: unknown) => (Array.isArray(value) ? value : [value]),
  getXAxisColumn: (formData: Record<string, unknown>) => formData.x_axis,
  isXAxisSet: (formData: Record<string, unknown>) => Boolean(formData.x_axis),
  normalizeOrderBy: () => ({ orderby: [] }),
  t: (value: string) => value,
}));

jest.mock('@superset-ui/chart-controls', () => {
  const operator = () => null;
  return {
    contributionOperator: operator,
    extractExtraMetrics: () => [],
    flattenOperator: operator,
    isTimeComparison: () => false,
    pivotOperator: operator,
    prophetOperator: operator,
    renameOperator: operator,
    resampleOperator: operator,
    rollingWindowOperator: operator,
    sortOperator: operator,
    timeComparePivotOperator: operator,
    timeCompareOperator: operator,
  };
});

describe('timeseries buildQuery — legacy dhis2_region_series is retired', () => {
  // Commit 16eb7dca64 "Retire legacy Series-breakdown filter/groupby
  // shims in buildQuery" deliberately dropped the dhis2_region_series
  // shims because they hardcoded period/region filters on top of
  // whatever the user configured and caused chart 160 to emit
  // duplicate IN clauses.  These tests now assert the retirement
  // contract: saved charts carrying dhis2_region_series payloads MUST
  // have those payloads ignored.  Users filter via adhoc_filters and
  // group via Dimensions.
  it('ignores legacy dhis2_region_series — no automatic groupby or filter injection', () => {
    const query = buildQuery({
      x_axis: 'period',
      groupby: [],
      metrics: ['anc_3_coverage'],
      dhis2_region_series: {
        column: 'district',
        values: ['Koinadugu', 'Kono'],
      },
    } as any)[0];

    expect(query.columns).toEqual(['period']);
    expect(query.series_columns).toEqual([]);
    expect(query.filters).toEqual([]);
  });

  it('leaves groupby and filters unchanged when region comparison is unset', () => {
    const query = buildQuery({
      x_axis: 'period',
      groupby: ['existing_dimension'],
      metrics: ['anc_3_coverage'],
    } as any)[0];

    expect(query.columns).toEqual(['period', 'existing_dimension']);
    expect(query.series_columns).toEqual(['existing_dimension']);
    expect(query.filters).toEqual([]);
  });

  it('ignores legacy monthlyPeriodsOnly shim — no automatic period NOT-IN', () => {
    const query = buildQuery({
      x_axis: 'period',
      groupby: [],
      metrics: ['anc_3_coverage'],
      dhis2_region_series: {
        column: 'district',
        values: ['Kailahun'],
        monthlyPeriodsOnly: true,
        periodColumn: 'period',
        annualPeriodValues: ['2025', '2026'],
      },
    } as any)[0];

    expect(query.filters).toEqual([]);
  });
});
