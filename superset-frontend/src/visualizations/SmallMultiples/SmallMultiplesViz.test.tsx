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
import { fireEvent, render, screen } from '@testing-library/react';
import MiniMapPanel from './MiniMapPanel';
import transformProps from './transformProps';
import buildQuery from './buildQuery';
import { detectAvailablePresets, resolvePresetColumn } from './dhis2Presets';

const SAMPLE_DATA = [
  { district: 'Kampala', month: 'Jan', cases: 100, deaths: 5 },
  { district: 'Kampala', month: 'Feb', cases: 120, deaths: 8 },
  { district: 'Kampala', month: 'Mar', cases: 90, deaths: 3 },
  { district: 'Wakiso', month: 'Jan', cases: 80, deaths: 4 },
  { district: 'Wakiso', month: 'Feb', cases: 95, deaths: 6 },
  { district: 'Wakiso', month: 'Mar', cases: 110, deaths: 7 },
  { district: 'Mukono', month: 'Jan', cases: 60, deaths: 2 },
  { district: 'Mukono', month: 'Feb', cases: 70, deaths: 3 },
  { district: 'Mukono', month: 'Mar', cases: 65, deaths: 1 },
];

function makeChartProps(overrides: any = {}) {
  return {
    width: 800,
    height: 600,
    formData: {
      groupby: ['district'],
      x_axis: ['month'],
      metrics: [{ label: 'cases' }],
      grid_columns: 3,
      mini_chart_type: 'line',
      sync_y_axis: true,
      show_panel_title: true,
      show_x_axis: false,
      show_y_axis: false,
      panel_padding: 8,
      line_width: 1.5,
      y_axis_format: 'SMART_NUMBER',
      ...overrides.formData,
    },
    queriesData: [{ data: overrides.data ?? SAMPLE_DATA }],
    datasource: overrides.datasource,
  };
}

describe('SmallMultiples transformProps', () => {
  test('creates correct number of panels', () => {
    const result = transformProps(makeChartProps());
    expect(result.panels).toHaveLength(3);
  });

  test('panel titles match group values', () => {
    const result = transformProps(makeChartProps());
    const titles = result.panels.map(p => p.title).sort();
    expect(titles).toEqual(['Kampala', 'Mukono', 'Wakiso']);
  });

  test('each panel has correct data points', () => {
    const result = transformProps(makeChartProps());
    const kampala = result.panels.find(p => p.title === 'Kampala');
    expect(kampala?.xValues).toEqual(['Jan', 'Feb', 'Mar']);
    expect(kampala?.yValues).toEqual([100, 120, 90]);
  });

  test('computes global Y min/max when syncYAxis is true', () => {
    const result = transformProps(makeChartProps());
    expect(result.globalYMin).toBe(60);
    expect(result.globalYMax).toBe(120);
  });

  test('handles empty data', () => {
    const result = transformProps(makeChartProps({ data: [] }));
    expect(result.panels).toEqual([]);
  });

  test('respects chart type setting', () => {
    const result = transformProps(
      makeChartProps({ formData: { mini_chart_type: 'bar' } }),
    );
    expect(result.miniChartType).toBe('bar');
  });

  test('supports new chart types', () => {
    for (const type of [
      'pie',
      'donut',
      'scatter',
      'heatmap',
      'big_number',
      'gauge',
    ]) {
      const result = transformProps(
        makeChartProps({ formData: { mini_chart_type: type } }),
      );
      expect(result.miniChartType).toBe(type);
    }
  });

  test('multi-metric produces series per metric', () => {
    const result = transformProps(
      makeChartProps({
        formData: {
          metrics: [{ label: 'cases' }, { label: 'deaths' }],
        },
      }),
    );
    const kampala = result.panels.find(p => p.title === 'Kampala');
    expect(kampala?.series).toHaveLength(2);
    expect(kampala?.series[0].metricLabel).toBe('cases');
    expect(kampala?.series[1].metricLabel).toBe('deaths');
    expect(kampala?.series[0].values).toEqual([100, 120, 90]);
    expect(kampala?.series[1].values).toEqual([5, 8, 3]);
  });

  test('latest values computed for subtitle', () => {
    const result = transformProps(makeChartProps());
    const kampala = result.panels.find(p => p.title === 'Kampala');
    expect(kampala?.latestValues.cases).toBe(90);
  });

  test('per-panel-mean reference line', () => {
    const result = transformProps(
      makeChartProps({
        formData: { reference_line_mode: 'per-panel-mean' },
      }),
    );
    const kampala = result.panels.find(p => p.title === 'Kampala');
    // (100 + 120 + 90) / 3 ≈ 103.33
    expect(kampala?.referenceValue).toBeCloseTo(103.33, 1);
  });

  test('responsive columns default enabled', () => {
    const result = transformProps(makeChartProps());
    expect(result.responsiveColumns).toBe(true);
  });

  test('metric colors assigned', () => {
    const result = transformProps(makeChartProps());
    expect(result.metricColors.length).toBeGreaterThan(0);
  });

  test('shows x-axis labels by default', () => {
    const result = transformProps(
      makeChartProps({ formData: { show_x_axis: undefined } }),
    );
    expect(result.showXAxis).toBe(true);
  });

  test('sorts DHIS2 period x-axis values chronologically', () => {
    const result = transformProps(
      makeChartProps({
        data: [
          { district: 'Kampala', period: '202503', cases: 90 },
          { district: 'Kampala', period: '202501', cases: 100 },
          { district: 'Kampala', period: '202502', cases: 120 },
        ],
        formData: {
          x_axis: ['period'],
        },
      }),
    );
    expect(result.panels[0].xValues).toEqual([
      'January 2025',
      'February 2025',
      'March 2025',
    ]);
    expect(result.panels[0].yValues).toEqual([100, 120, 90]);
  });

  test('top N filtering', () => {
    const result = transformProps(
      makeChartProps({ formData: { top_n: 2, sort_panels: 'latest-value' } }),
    );
    expect(result.panels).toHaveLength(2);
  });

  test('does not hide alphabetically sorted region panels when top N is set', () => {
    const result = transformProps(
      makeChartProps({
        data: [
          { region: 'Acholi', period: '202501', cases: 10 },
          { region: 'Ankole', period: '202501', cases: 20 },
          { region: 'Bugisu', period: '202501', cases: 30 },
          { region: 'Central 1', period: '202501', cases: 40 },
        ],
        formData: {
          dhis2_split_preset: 'by_region',
          groupby: ['should_be_ignored'],
          x_axis: ['period'],
          top_n: 1,
          sort_panels: 'alphabetical',
        },
        datasource: {
          columns: [
            {
              column_name: 'region',
              verbose_name: 'Region',
              extra: JSON.stringify({
                dhis2_is_ou_hierarchy: true,
                dhis2_ou_level: 2,
              }),
            },
            { column_name: 'period', verbose_name: 'Period' },
          ],
        },
      }),
    );

    expect(result.panels.map(p => p.title)).toEqual([
      'Acholi',
      'Ankole',
      'Bugisu',
      'Central 1',
    ]);
  });

  test('does not hide DHIS2 region panels when top N and value sorting are set', () => {
    const result = transformProps(
      makeChartProps({
        data: [
          { region: 'Acholi', period: '202501', cases: 10 },
          { region: 'Ankole', period: '202501', cases: 20 },
          { region: 'Bugisu', period: '202501', cases: 30 },
          { region: 'Central 1', period: '202501', cases: 40 },
          { region: 'Central 2', period: '202501', cases: 50 },
          { region: 'Karamoja', period: '202501', cases: 60 },
          { region: 'Lango', period: '202501', cases: 70 },
          { region: 'Teso', period: '202501', cases: 80 },
        ],
        formData: {
          dhis2_split_preset: 'by_region',
          groupby: ['should_be_ignored'],
          x_axis: ['period'],
          top_n: 7,
          sort_panels: 'latest-value',
        },
        datasource: {
          columns: [
            {
              column_name: 'region',
              verbose_name: 'Region',
              extra: JSON.stringify({
                dhis2_is_ou_hierarchy: true,
                dhis2_ou_level: 2,
              }),
            },
            { column_name: 'period', verbose_name: 'Period' },
          ],
        },
      }),
    );

    expect(result.panels).toHaveLength(8);
  });

  test('uses metric column fallback when query result key differs from metric label', () => {
    const result = transformProps(
      makeChartProps({
        data: [
          { district: 'Kampala', month: 'Jan', cases: 12 },
          { district: 'Kampala', month: 'Feb', cases: 18 },
        ],
        formData: {
          metrics: [
            {
              label: 'SUM(cases)',
              column: { columnName: 'cases' },
            },
          ],
        },
      }),
    );
    expect(result.panels[0].yValues).toEqual([12, 18]);
  });
});

describe('DHIS2 presets', () => {
  const DHIS2_COLUMNS = [
    {
      column_name: 'national',
      verbose_name: 'National',
      extra: JSON.stringify({ dhis2_is_ou_hierarchy: true, dhis2_ou_level: 1 }),
    },
    {
      column_name: 'region',
      verbose_name: 'Region',
      extra: JSON.stringify({ dhis2_is_ou_hierarchy: true, dhis2_ou_level: 2 }),
    },
    {
      column_name: 'district_city',
      verbose_name: 'District',
      extra: JSON.stringify({ dhis2_is_ou_hierarchy: true, dhis2_ou_level: 3 }),
    },
    { column_name: 'period', verbose_name: 'Period' },
    { column_name: 'quarter', verbose_name: 'Quarter' },
    { column_name: 'month', verbose_name: 'Month' },
  ];
  const SIERRA_LEONE_COLUMNS = [
    {
      column_name: 'national',
      verbose_name: 'National',
      extra: JSON.stringify({ dhis2_is_ou_hierarchy: true, dhis2_ou_level: 1 }),
    },
    {
      column_name: 'district',
      verbose_name: 'District',
      extra: JSON.stringify({ dhis2_is_ou_hierarchy: true, dhis2_ou_level: 2 }),
    },
    {
      column_name: 'chiefdom',
      verbose_name: 'Chiefdom',
      extra: JSON.stringify({ dhis2_is_ou_hierarchy: true, dhis2_ou_level: 3 }),
    },
    {
      column_name: 'facility',
      verbose_name: 'Facility',
      extra: JSON.stringify({ dhis2_is_ou_hierarchy: true, dhis2_ou_level: 4 }),
    },
    { column_name: 'period', verbose_name: 'Period' },
  ];

  test('detects OU hierarchy presets from metadata', () => {
    const presets = detectAvailablePresets(DHIS2_COLUMNS);
    const keys = presets.map(p => p.presetKey);
    expect(keys).toContain('by_national');
    expect(keys).toContain('by_region');
    expect(keys).toContain('by_district');
  });

  test('detects period presets from column names', () => {
    const presets = detectAvailablePresets(DHIS2_COLUMNS);
    const keys = presets.map(p => p.presetKey);
    expect(keys).toContain('by_period_monthly');
    expect(keys).toContain('by_period_quarterly');
  });

  test('resolves preset to correct column name', () => {
    const dataColumns = [
      'national',
      'region',
      'district_city',
      'period',
      'month',
      'quarter',
    ];
    expect(resolvePresetColumn('by_region', DHIS2_COLUMNS, dataColumns)).toBe(
      'region',
    );
    expect(resolvePresetColumn('by_district', DHIS2_COLUMNS, dataColumns)).toBe(
      'district_city',
    );
    expect(
      resolvePresetColumn('by_period_monthly', DHIS2_COLUMNS, dataColumns),
    ).toBe('month');
  });

  test('returns null for custom preset', () => {
    expect(resolvePresetColumn('custom', DHIS2_COLUMNS, [])).toBeNull();
  });

  test('returns null when column not in data', () => {
    expect(
      resolvePresetColumn('by_facility', DHIS2_COLUMNS, ['region']),
    ).toBeNull();
  });

  test('DHIS2 preset splits data via transformProps', () => {
    const dhis2Data = [
      { region: 'Central', month: 'Jan', cases: 100 },
      { region: 'Central', month: 'Feb', cases: 110 },
      { region: 'Western', month: 'Jan', cases: 80 },
      { region: 'Western', month: 'Feb', cases: 90 },
    ];

    const result = transformProps(
      makeChartProps({
        data: dhis2Data,
        formData: {
          dhis2_split_preset: 'by_region',
          groupby: ['should_be_ignored'],
          x_axis: ['month'],
          metrics: [{ label: 'cases' }],
        },
        datasource: { columns: DHIS2_COLUMNS },
      }),
    );

    expect(result.panels).toHaveLength(2);
    const titles = result.panels.map(p => p.title).sort();
    expect(titles).toEqual(['Central', 'Western']);
  });

  test('buildQuery resolves Region preset when hidden control is unavailable', () => {
    const queryContext = buildQuery({
      datasource: '1__table',
      columns: DHIS2_COLUMNS,
      dhis2_split_preset: 'by_region',
      groupby: ['should_be_ignored'],
      x_axis: ['period'],
      metrics: [{ label: 'cases' }],
    } as any);
    expect(queryContext.queries[0].columns).toEqual(['region', 'period']);
  });

  test('buildQuery raises low row limit so all region panels can be returned', () => {
    const queryContext = buildQuery({
      datasource: '1__table',
      columns: DHIS2_COLUMNS,
      dhis2_split_preset: 'by_region',
      x_axis: ['period'],
      metrics: [{ label: 'cch precipitation chirps' }],
      row_limit: 5,
      rowLimit: 5,
    } as any);

    expect(queryContext.queries[0].row_limit).toBe(50000);
    expect(queryContext.form_data.row_limit).toBe(50000);
  });

  test('buildQuery disables terminal hierarchy filtering for region rollups', () => {
    const queryContext = buildQuery({
      datasource: '1__table',
      columns: DHIS2_COLUMNS,
      dhis2_split_preset: 'by_region',
      x_axis: ['period'],
      metrics: [{ label: 'cch relative humidity era5 land' }],
      extras: { where: '' },
    } as any);

    expect(
      queryContext.queries[0].extras.dhis2_terminal_hierarchy_filtering,
    ).toBe(false);
    expect(
      queryContext.form_data.extras.dhis2_terminal_hierarchy_filtering,
    ).toBe(false);
  });

  test('buildQuery falls back to custom split column when preset cannot resolve', () => {
    const queryContext = buildQuery({
      datasource: '1__table',
      columns: SIERRA_LEONE_COLUMNS,
      dhis2_split_preset: 'by_level_9',
      groupby: ['chiefdom'],
      x_axis: ['period'],
      metrics: [{ label: 'cases' }],
    } as any);

    expect(queryContext.queries[0].columns).toEqual(['chiefdom', 'period']);
  });

  test('buildQuery falls back to x-axis when preset cannot resolve and no custom split exists', () => {
    const queryContext = buildQuery({
      datasource: '1__table',
      columns: SIERRA_LEONE_COLUMNS,
      dhis2_split_preset: 'by_level_9',
      x_axis: ['period'],
      metrics: [{ label: 'cases' }],
    } as any);

    expect(queryContext.queries[0].columns).toEqual(['period']);
  });

  test('resolves level-based preset for Sierra Leone style hierarchy names', () => {
    const resolved = resolvePresetColumn('by_level_3', SIERRA_LEONE_COLUMNS, [
      'national',
      'district',
      'chiefdom',
      'facility',
      'period',
    ]);
    expect(resolved).toBe('chiefdom');
  });

  test('uses persisted DHIS2 source database id in public chart form data', () => {
    const result = transformProps(
      makeChartProps({
        formData: {
          mini_chart_type: 'mini_map',
          dhis2_source_database_id: 9,
          slice_id: 91,
          dashboard_id: 7,
          boundary_level: '3:district_city',
        },
        datasource: { columns: DHIS2_COLUMNS },
      }),
    );

    expect(result.databaseId).toBe(9);
    expect(result.chartId).toBe(91);
    expect(result.dashboardId).toBe(7);
  });
});

test('preserves the configured mini-map metric and distinguishes missing values from zero', () => {
  const result = transformProps(
    makeChartProps({
      formData: {
        metrics: [{ label: 'cases' }, { label: 'deaths' }],
        mini_chart_type: 'mini_map',
        mini_map_metric: 'deaths',
      },
      data: [
        { district: 'Kampala', month: 'Jan', cases: 5, deaths: null },
        { district: 'Kampala', month: 'Feb', cases: 7, deaths: 0 },
      ],
    }),
  );
  expect(result.miniMapMetric).toBe('deaths');
  expect(
    result.panels[0].series.find(series => series.metricLabel === 'deaths')
      ?.rawValues,
  ).toEqual([null, 0]);
});

test('uses the no-data color for missing map observations and retains zero', () => {
  const geometry: GeoJSON.Polygon = {
    type: 'Polygon',
    coordinates: [
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
      ],
    ],
  };
  const { container } = render(
    <MiniMapPanel
      panel={{
        title: 'January',
        xValues: [],
        yValues: [],
        series: [],
        latestValues: {},
        referenceValue: null,
        geojson: {
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              geometry,
              properties: {
                label: 'Missing district',
                value: 0,
                hasData: false,
              },
            },
            {
              type: 'Feature',
              geometry,
              properties: {
                label: 'Reported district',
                value: 0,
                hasData: true,
              },
            },
          ],
        },
      }}
      chartHeight={160}
      formatter={String}
      nullText="No observation"
      legendNoDataColor="#123456"
    />,
  );
  const [missing, observed] = container.querySelectorAll('path');
  expect(missing).toHaveAttribute('fill', '#123456');
  expect(observed).not.toHaveAttribute('fill', '#123456');
  fireEvent.mouseEnter(missing);
  expect(screen.getByText(/No observation/)).toBeInTheDocument();
});
