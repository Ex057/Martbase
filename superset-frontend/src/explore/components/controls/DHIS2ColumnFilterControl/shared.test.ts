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
import {
  dhis2ColumnFilterClauses,
  dhis2MonthlyPeriodsClause,
  dhis2RegionSeriesClause,
  dhis2RegionSeriesConfig,
  dhis2RegionSeriesGroupby,
} from './shared';

describe('dhis2ColumnFilterClauses', () => {
  test('returns [] when the control is unset', () => {
    expect(dhis2ColumnFilterClauses({})).toEqual([]);
    expect(dhis2ColumnFilterClauses(undefined)).toEqual([]);
  });

  test('passes concrete period codes through as an IN clause', () => {
    expect(
      dhis2ColumnFilterClauses({
        dhis2_column_filters: [
          { column: 'period', values: ['2024Q1', '2024Q2'] },
        ],
      }),
    ).toEqual([{ col: 'period', op: 'IN', val: ['2024Q1', '2024Q2'] }]);
  });

  test('monthly-only region comparison drops overlapping annual period codes', () => {
    expect(
      dhis2ColumnFilterClauses({
        dhis2_column_filters: [
          { column: 'period', values: ['2026', '2026Q1', '202605', '202606'] },
          { column: 'district', values: ['Kailahun'] },
        ],
        dhis2_region_series: {
          column: 'district',
          values: ['Kailahun'],
          monthlyPeriodsOnly: true,
        },
      }),
    ).toEqual([
      { col: 'period', op: 'IN', val: ['202605', '202606'] },
      { col: 'district', op: 'IN', val: ['Kailahun'] },
    ]);
  });

  test('monthly-only selection with annual-only periods returns no matches', () => {
    expect(
      dhis2ColumnFilterClauses({
        dhis2_column_filters: [{ column: 'period', values: ['2026'] }],
        dhis2_region_series: {
          column: 'district',
          values: ['Kailahun'],
          monthlyPeriodsOnly: true,
        },
      }),
    ).toEqual([
      {
        col: 'period',
        op: 'IN',
        val: ['__DHIS2_NO_MONTHLY_PERIOD__'],
      },
    ]);
  });

  test('reads the camelCased key ChartProps produces', () => {
    expect(
      dhis2ColumnFilterClauses({
        dhis2ColumnFilters: [{ column: 'region', values: ['Bukedi'] }],
      }),
    ).toEqual([{ col: 'region', op: 'IN', val: ['Bukedi'] }]);
  });

  test('expands a relative period token against the calendar', () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 6, 10));
    try {
      const [clause] = dhis2ColumnFilterClauses({
        dhis2_column_filters: [
          { column: 'period', values: ['REL::LAST_12_MONTHS'] },
        ],
      });
      expect(clause.col).toBe('period');
      expect(clause.val).toEqual(expect.arrayContaining(['202507', '202606']));
      expect(clause.val).not.toContain('202607');
      expect(clause.val).not.toContain('REL::LAST_12_MONTHS');
    } finally {
      jest.useRealTimers();
    }
  });

  test('drops filters with no values and tokens that expand to nothing', () => {
    expect(
      dhis2ColumnFilterClauses({
        dhis2_column_filters: [
          { column: 'period', values: [] },
          { column: 'period', values: ['REL::NONSENSE'] },
          { column: 'region', values: ['Kampala'] },
        ],
      }),
    ).toEqual([{ col: 'region', op: 'IN', val: ['Kampala'] }]);
  });
});

describe('DHIS2 region series', () => {
  test('builds an annual-period exclusion when monthly-only mode is enabled', () => {
    expect(
      dhis2MonthlyPeriodsClause({
        dhis2_region_series: {
          column: 'district',
          values: ['Kailahun'],
          monthlyPeriodsOnly: true,
          periodColumn: 'period',
          annualPeriodValues: ['2025', '2026', '202605'],
        },
      }),
    ).toEqual([{ col: 'period', op: 'NOT IN', val: ['2025', '2026'] }]);
  });

  test('adds the selected region level to groupby without changing defaults', () => {
    expect(dhis2RegionSeriesGroupby({}, ['existing_dimension'])).toEqual([
      'existing_dimension',
    ]);
    expect(
      dhis2RegionSeriesGroupby(
        {
          dhis2_region_series: {
            column: 'district',
            values: ['Koinadugu', 'Kono'],
          },
        },
        ['existing_dimension'],
      ),
    ).toEqual(['existing_dimension', 'district']);
  });

  test('avoids duplicate groupby columns and handles saved camelCase form data', () => {
    expect(
      dhis2RegionSeriesGroupby(
        {
          dhis2RegionSeries: { column: 'district', values: ['Kono'] },
        },
        ['district'],
      ),
    ).toEqual(['district']);
  });

  test('filters to the selected regions and ignores empty selections', () => {
    const formData = {
      dhis2_region_series: {
        column: 'district',
        values: ['Koinadugu', 'Kono'],
      },
    };
    expect(dhis2RegionSeriesConfig(formData)).toEqual(
      formData.dhis2_region_series,
    );
    expect(dhis2RegionSeriesClause(formData)).toEqual([
      {
        col: 'district',
        op: 'IN',
        val: ['Koinadugu', 'Kono'],
      },
    ]);
    expect(
      dhis2RegionSeriesClause({
        dhis2_region_series: { column: 'district', values: [] },
      }),
    ).toEqual([]);
  });

  test('retains region scope and series when multiple metrics are selected', () => {
    const formData = {
      metrics: ['metric_a', 'metric_b'],
      dhis2_region_series: {
        column: 'district',
        values: ['Koinadugu', 'Kono'],
      },
    };
    expect(dhis2RegionSeriesGroupby(formData, [])).toEqual(['district']);
    expect(dhis2RegionSeriesClause(formData)).toEqual([
      { col: 'district', op: 'IN', val: ['Koinadugu', 'Kono'] },
    ]);
  });
});
