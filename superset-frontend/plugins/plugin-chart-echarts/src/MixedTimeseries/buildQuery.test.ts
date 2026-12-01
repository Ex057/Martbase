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
  buildQueryContext: jest.fn((formData, buildQueryObject) => ({
    queries: buildQueryObject({ filters: [], metrics: [] }),
    formData,
  })),
  ensureIsArray: (value: unknown) => (Array.isArray(value) ? value : [value]),
  getXAxisColumn: (formData: Record<string, unknown>) => formData.x_axis,
  isXAxisSet: (formData: Record<string, unknown>) => Boolean(formData.x_axis),
  normalizeOrderBy: (query: unknown) => query,
  t: (value: string) => value,
}));

jest.mock('@superset-ui/chart-controls', () => {
  const operator = () => null;
  return {
    flattenOperator: operator,
    isTimeComparison: () => false,
    pivotOperator: operator,
    renameOperator: operator,
    resampleOperator: operator,
    rollingWindowOperator: operator,
    timeComparePivotOperator: operator,
    timeCompareOperator: operator,
  };
});

describe('mixed timeseries buildQuery DHIS2 region series', () => {
  it('groups both queries by the selected region level', () => {
    const result = buildQuery({
      x_axis: 'period',
      groupby: [],
      groupby_b: [],
      metrics: ['coverage_a'],
      metrics_b: ['coverage_b'],
      dhis2_region_series: {
        column: 'district',
        values: ['Koinadugu', 'Kono'],
        monthlyPeriodsOnly: true,
        periodColumn: 'period',
        annualPeriodValues: ['2025', '2026'],
      },
    } as any);

    expect(result.queries).toHaveLength(2);
    result.queries.forEach(query => {
      expect(query.columns).toEqual(['period', 'district']);
      expect(query.series_columns).toEqual(['district']);
      expect(query.filters).toEqual([
        {
          col: 'district',
          op: 'IN',
          val: ['Koinadugu', 'Kono'],
        },
        {
          col: 'period',
          op: 'NOT IN',
          val: ['2025', '2026'],
        },
      ]);
    });
  });
});
