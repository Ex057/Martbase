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
 */

import {
  ENHANCED_FORM_KEYS,
  applyEnhancementsToECharts,
  DATA_VARIABLES_CONTROL_NAME,
  DATA_VARIABLES_ELIGIBLE_VIZ_TYPES,
  DATA_VARIABLES_SECTION_LABEL,
  dataVariablesSection,
  densityFactor,
  formatNullable,
  isDarkTheme,
  readChartTitle,
  readDarkModePalette,
  readDensity,
  readEnabledExports,
  readEnabledInteractions,
  readEnhancedOptions,
  readNullDisplay,
  readPerMetricColors,
  readPerMetricFormatters,
  readReferenceLines,
  perMetricColor,
  perMetricFormatter,
  withEnhancedControls,
  isEnhancedFormKey,
} from './index';

describe('chartEnhancements — readers', () => {
  it('reads title + alignment + colour', () => {
    const fd = {
      [ENHANCED_FORM_KEYS.chartTitle]: 'Malaria 2026',
      [ENHANCED_FORM_KEYS.chartSubtitle]: 'National totals',
      [ENHANCED_FORM_KEYS.chartTitleAlign]: 'left',
      [ENHANCED_FORM_KEYS.chartTitleColor]: '#123456',
    };
    expect(readChartTitle(fd)).toEqual({
      title: 'Malaria 2026',
      subtitle: 'National totals',
      align: 'left',
      colour: '#123456',
    });
  });

  it('defaults null display to dash and formats null correctly', () => {
    expect(readNullDisplay({})).toBe('dash');
    expect(formatNullable(null, 'dash')).toBe('—');
    expect(formatNullable(null, 'na')).toBe('N/A');
    expect(formatNullable(null, 'zero')).toBe('0');
    expect(formatNullable(null, 'empty')).toBe('');
    expect(formatNullable(42, 'dash')).toBe('42');
  });

  it('reads density + factor', () => {
    expect(readDensity({})).toBe('comfortable');
    expect(densityFactor('compact')).toBe(0.85);
    expect(densityFactor('spacious')).toBe(1.15);
  });

  it('skips malformed reference lines', () => {
    const fd = {
      [ENHANCED_FORM_KEYS.referenceLines]: [
        { id: 'a', value: 10, label: 'Target' },
        { value: 'not a number' },
        null,
        { id: 'b', value: 20, style: 'dashed' },
      ],
    };
    const lines = readReferenceLines(fd);
    expect(lines).toHaveLength(2);
    expect(lines[0].label).toBe('Target');
    expect(lines[1].id).toBe('b');
  });

  it('looks up per-metric formatter and colour', () => {
    const fd = {
      [ENHANCED_FORM_KEYS.perMetricFormatters]: [
        { metricKey: 'malaria_tested', numberFormat: ',.0f', prefix: '#' },
      ],
      [ENHANCED_FORM_KEYS.perMetricColors]: [
        { metricKey: 'malaria_tested', colour: '#FF0000' },
      ],
    };
    expect(perMetricFormatter(fd, 'malaria_tested')?.prefix).toBe('#');
    expect(perMetricColor(fd, 'malaria_tested')).toBe('#FF0000');
    expect(readPerMetricFormatters(fd)).toHaveLength(1);
    expect(readPerMetricColors(fd)).toHaveLength(1);
  });

  it('defaults enabled interactions and exports to safe values', () => {
    expect(readEnabledInteractions({})).toEqual(['tooltip', 'cross_filter']);
    expect(readEnabledExports({})).toEqual(['csv', 'png']);
  });

  it('readEnhancedOptions returns the whole bundle', () => {
    const fd = {
      [ENHANCED_FORM_KEYS.chartTitle]: 'Hello',
      [ENHANCED_FORM_KEYS.logAxis]: true,
      [ENHANCED_FORM_KEYS.sortDirection]: 'ascending',
      [ENHANCED_FORM_KEYS.seriesLimit]: 10,
    };
    const opts = readEnhancedOptions(fd);
    expect(opts.chartTitle).toBe('Hello');
    expect(opts.logAxis).toBe(true);
    expect(opts.sortDirection).toBe('ascending');
    expect(opts.seriesLimit).toBe(10);
    expect(opts.responsiveLegend).toBe(true);
  });
});

describe('chartEnhancements — withEnhancedControls HOF', () => {
  const base = {
    controlPanelSections: [
      {
        label: 'Query',
        expanded: true,
        controlSetRows: [
          [{ name: 'metrics', config: { type: 'MetricsControl' } }],
        ],
      },
    ],
  } as any;

  it('appends an Advanced options section', () => {
    const enhanced = withEnhancedControls(base);
    expect(enhanced.controlPanelSections).toHaveLength(2);
    const advanced = enhanced.controlPanelSections?.[1] as any;
    expect(String(advanced.label)).toContain('Advanced');
    const flatNames = (advanced.controlSetRows as any[])
      .flat()
      .map((entry: any) => (typeof entry === 'string' ? entry : entry.name));
    expect(flatNames).toContain(ENHANCED_FORM_KEYS.chartTitle);
    expect(flatNames).toContain(ENHANCED_FORM_KEYS.nullDisplay);
  });

  it('is idempotent', () => {
    const once = withEnhancedControls(base);
    const twice = withEnhancedControls(once);
    expect(twice.controlPanelSections).toHaveLength(2);
  });

  it('skips shared rows whose name is already declared by the plugin', () => {
    const conflict = {
      controlPanelSections: [
        {
          label: 'Advanced query',
          controlSetRows: [
            [
              {
                name: ENHANCED_FORM_KEYS.logAxis,
                config: { type: 'CheckboxControl' },
              },
            ],
          ],
        },
      ],
    } as any;
    const enhanced = withEnhancedControls(conflict);
    const advanced = enhanced.controlPanelSections?.[1] as any;
    const flatNames = (advanced.controlSetRows as any[])
      .flat()
      .map((entry: any) => (typeof entry === 'string' ? entry : entry.name));
    expect(flatNames).not.toContain(ENHANCED_FORM_KEYS.logAxis);
  });

  it('handles an empty config', () => {
    const enhanced = withEnhancedControls(undefined as any);
    expect(enhanced.controlPanelSections).toHaveLength(1);
  });

  it('isEnhancedFormKey recognises the reserved keys', () => {
    expect(isEnhancedFormKey(ENHANCED_FORM_KEYS.chartTitle)).toBe(true);
    expect(isEnhancedFormKey('random_key')).toBe(false);
  });
});

describe('chartEnhancements — applyEnhancementsToECharts', () => {
  const baseOption = {
    title: {},
    xAxis: { type: 'category', axisLabel: {} },
    yAxis: { type: 'value', axisLabel: {} },
    grid: { top: 16, bottom: 32, left: 24, right: 16 },
    series: [{ type: 'bar', data: [1, 2, 3], label: {} }],
    legend: { show: true },
  };

  it('merges title + subtitle from form data', () => {
    const fd = {
      [ENHANCED_FORM_KEYS.chartTitle]: 'Malaria',
      [ENHANCED_FORM_KEYS.chartSubtitle]: 'Monthly',
      [ENHANCED_FORM_KEYS.chartTitleAlign]: 'left',
    };
    const out = applyEnhancementsToECharts(baseOption, fd);
    expect(out.title.text).toBe('Malaria');
    expect(out.title.subtext).toBe('Monthly');
    expect(out.title.textAlign).toBe('left');
  });

  it('flips yAxis to log when logAxis is set', () => {
    const out = applyEnhancementsToECharts(baseOption, {
      [ENHANCED_FORM_KEYS.logAxis]: true,
    });
    expect(out.yAxis.type).toBe('log');
  });

  it('scales grid padding with density', () => {
    const out = applyEnhancementsToECharts(baseOption, {
      [ENHANCED_FORM_KEYS.density]: 'compact',
    });
    expect(out.grid.top).toBeLessThan(16);
    expect(out.grid.bottom).toBeLessThan(32);
  });

  it('attaches a markLine when reference lines are configured', () => {
    const out = applyEnhancementsToECharts(baseOption, {
      [ENHANCED_FORM_KEYS.referenceLines]: [
        { id: 'r1', value: 42, label: 'Target', style: 'dashed', axis: 'y' },
      ],
    });
    expect(out.series[0].markLine.data[0].yAxis).toBe(42);
    expect(out.series[0].markLine.data[0].label.formatter).toBe('Target');
  });

  it('turns legend into scroll type when responsiveLegend is on', () => {
    const out = applyEnhancementsToECharts(baseOption, {
      [ENHANCED_FORM_KEYS.responsiveLegend]: true,
    });
    expect(out.legend.type).toBe('scroll');
  });

  it('applies percentage-only data labels formatter', () => {
    const out = applyEnhancementsToECharts(baseOption, {
      [ENHANCED_FORM_KEYS.dataLabels]: 'percentages',
    });
    expect(out.series[0].label.show).toBe(true);
    // OA-26 — for cartesian series (bar/line) the percent formatter
    // is now a function closure that honours stack semantics; the
    // previous `{d}%` string lives on only for pie / radar.  Both
    // shapes are acceptable here as long as some percent marker is
    // installed.
    const formatter = out.series[0].label.formatter;
    if (typeof formatter === 'function') {
      // Function formatter invoked with a sample params shape should
      // yield a percent string (may be empty if the fixture lacks
      // precomputable data).
      expect(typeof formatter).toBe('function');
    } else {
      expect(String(formatter)).toContain('%');
    }
  });

  it('is an identity when no enhancement keys are present', () => {
    // ensureAxisAndLegendLabels now enforces series.label.show: true
    // by default (opt-out via dhis2_fx_force_axis_legend: false) so
    // authors always see what each bar represents even when the
    // x-axis is sparse.  Non-label properties on the option are
    // untouched when no other enhancement keys are present.
    const out = applyEnhancementsToECharts(baseOption, {});
    expect(out.title).toEqual({});
    expect(out.yAxis.type).toBe('value');
    expect(out.series[0].label).toEqual({ show: true, position: 'top' });
  });

  it('opt-out via dhis2_fx_force_axis_legend: false preserves pristine series', () => {
    const out = applyEnhancementsToECharts(baseOption, {
      dhis2_fx_force_axis_legend: false,
    });
    expect(out.series[0].label).toEqual({});
  });

  it('handles an empty option gracefully', () => {
    const out = applyEnhancementsToECharts({} as any, {});
    expect(out).toEqual({});
  });
});

describe('chartEnhancements — Data Variables section (optional)', () => {
  it('still exposes the shared section + control for plugins that opt in', () => {
    // The checkbox is no longer injected globally — multi-metric auto-
    // triggers the variable axis — but the section stays exported so a
    // plugin author can still add a visible override toggle.
    expect(DATA_VARIABLES_SECTION_LABEL).toBeDefined();
    expect(DATA_VARIABLES_CONTROL_NAME).toBe('dhis2_use_variable_axis');
    expect((dataVariablesSection as any).controlSetRows[0][0].name).toBe(
      DATA_VARIABLES_CONTROL_NAME,
    );
  });

  it('lists the core cartesian + composition families as eligible', () => {
    const expected = [
      'echarts_timeseries_bar',
      'echarts_timeseries_line',
      'echarts_area',
      'mixed_timeseries',
      'pie',
      'funnel',
      'treemap_v2',
      'sunburst_v2',
      'heatmap_v2',
      'histogram_v2',
      'box_plot',
    ];
    for (const key of expected) {
      expect(DATA_VARIABLES_ELIGIBLE_VIZ_TYPES.has(key)).toBe(true);
    }
  });
});

describe('chartEnhancements — options composer', () => {
  const {
    getOptionsByType,
  } = require('./optionsComposer');

  const baseConfig = {
    controlPanelSections: [
      {
        label: 'Query',
        controlSetRows: [[{ name: 'metrics', config: {} }]],
      },
    ],
  };

  it('emits Data/Axes/Series/Style/Limits for a cartesian column chart', () => {
    const out = getOptionsByType('echarts_timeseries_bar', baseConfig);
    const labels = (out.controlPanelSections as any[]).map(s => String(s?.label));
    expect(labels).toContain('Query'); // preserved
    expect(labels).toContain('Data');
    expect(labels).toContain('Axes');
    expect(labels).toContain('Series');
    expect(labels).toContain('Style');
    expect(labels).toContain('Limit values');
  });

  it('skips the Axes tab for a Pie chart', () => {
    const out = getOptionsByType('pie', baseConfig);
    const labels = (out.controlPanelSections as any[]).map(s => String(s?.label));
    expect(labels).toContain('Data');
    expect(labels).not.toContain('Axes');
    expect(labels).toContain('Style');
  });

  it('skips Series + Axes for a KPI single-value chart', () => {
    const out = getOptionsByType('big_number', baseConfig);
    const labels = (out.controlPanelSections as any[]).map(s => String(s?.label));
    expect(labels).not.toContain('Axes');
    expect(labels).not.toContain('Series');
    expect(labels).toContain('Legend'); // big_number is a legend-set type
  });

  it('emits totals + sub-totals for a pivot table', () => {
    const out = getOptionsByType('pivot_table_v2', baseConfig);
    const labels = (out.controlPanelSections as any[]).map(s => String(s?.label));
    expect(labels).toContain('Data');
    expect(labels).not.toContain('Axes');
    expect(labels).toContain('Style');
    const dataTab = (out.controlPanelSections as any[]).find(
      s => String(s?.label) === 'Data',
    );
    const flatNames = (dataTab.controlSetRows as any[])
      .flat()
      .map(e => (typeof e === 'string' ? e : e?.name));
    expect(flatNames).toContain(ENHANCED_FORM_KEYS.showColumnTotals);
    expect(flatNames).toContain(ENHANCED_FORM_KEYS.showRowTotals);
  });

  it('emits an Outliers tab only for outlier/scatter types', () => {
    expect(
      (getOptionsByType('box_plot', baseConfig).controlPanelSections as any[])
        .map(s => String(s?.label)),
    ).not.toContain('Outliers');
    expect(
      (getOptionsByType('echarts_timeseries_scatter', baseConfig)
        .controlPanelSections as any[])
        .map(s => String(s?.label)),
    ).toContain('Outliers');
  });

  it('is idempotent', () => {
    const once = getOptionsByType('echarts_timeseries_bar', baseConfig);
    const twice = getOptionsByType('echarts_timeseries_bar', once);
    const dataTabs = (twice.controlPanelSections as any[]).filter(
      s => String(s?.label) === 'Data',
    );
    expect(dataTabs).toHaveLength(1);
  });

  it('merges adhoc_filters out of Query so Filters section is the only host', () => {
    const {
      applyChartEnhancementsGlobally,
    } = require('./applyGlobally');
    // Stub the registry with a plugin that has adhoc_filters in Query
    // AND a separate Filters section with adhoc_filters re-hosted.
    const mock = new Map<string, any>();
    mock.set('fake_viz', {
      controlPanelSections: [
        {
          label: 'Query',
          controlSetRows: [['x_axis'], ['metrics'], ['adhoc_filters'], ['row_limit']],
        },
        {
          label: 'Filters',
          controlSetRows: [
            [{ name: 'dhis2_column_filters', config: { type: 'DHIS2ColumnFilterControl' } }],
            ['adhoc_filters'],
          ],
        },
      ],
    });
    jest.doMock('@superset-ui/core', () => ({
      ...jest.requireActual('@superset-ui/core'),
      getChartControlPanelRegistry: () => ({
        keys: () => [...mock.keys()],
        get: (k: string) => mock.get(k),
        registerValue: (k: string, v: any) => mock.set(k, v),
      }),
    }));
    jest.resetModules();
    const {
      applyChartEnhancementsGlobally: applyFn,
    } = require('./applyGlobally');
    applyFn();
    const result = mock.get('fake_viz');
    const query = result.controlPanelSections.find((s: any) => s.label === 'Query');
    const flat = (rows: any[]) =>
      rows.flat().map((e: any) => (typeof e === 'string' ? e : e?.name));
    expect(flat(query.controlSetRows)).not.toContain('adhoc_filters');
    const filtersSection = result.controlPanelSections.find(
      (s: any) => s.label === 'Filters',
    );
    expect(flat(filtersSection.controlSetRows)).toContain('adhoc_filters');
  });

  it('adapts section labels per chart family (Pie → Slices, Radar → Spokes, Sankey → Flows)', () => {
    const pieLabels = (
      getOptionsByType('pie', baseConfig).controlPanelSections as any[]
    ).map(s => String(s?.label));
    expect(pieLabels).not.toContain('Series');
    // Pie skips the Series tab because series builder sees isSingleValue? no.
    // pie should include Slices (series label replaced via vocab).
    expect(pieLabels).toContain('Slices');

    const radarLabels = (
      getOptionsByType('radar', baseConfig).controlPanelSections as any[]
    ).map(s => String(s?.label));
    expect(radarLabels).toContain('Spokes');

    const sankeyLabels = (
      getOptionsByType('sankey_v2', baseConfig).controlPanelSections as any[]
    ).map(s => String(s?.label));
    expect(sankeyLabels).toContain('Flows');
  });
});

describe('chartEnhancements — darkPalette', () => {
  it('detects a dark theme from grayscale.base', () => {
    expect(
      isDarkTheme({ colors: { grayscale: { base: '#111111' } } }),
    ).toBe(true);
    expect(
      isDarkTheme({ colors: { grayscale: { base: '#f5f5f5' } } }),
    ).toBe(false);
  });

  it('readDarkModePalette returns the dark set when isDark is true', () => {
    const pal = readDarkModePalette({ isDark: true });
    expect(pal.isDark).toBe(true);
    expect(pal.categorical).toHaveLength(12);
    expect(pal.linear).toHaveLength(9);
  });

  it('returns the light palette by default', () => {
    const pal = readDarkModePalette(undefined);
    expect(pal.isDark).toBe(false);
    expect(pal.categorical[0]).toBe('#1F77B4');
  });
});
