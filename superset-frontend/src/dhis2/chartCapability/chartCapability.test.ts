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
  activeMetric,
  activeMetricIndex,
  activeMetricLabel,
  allMetricLabels,
  attachLayout,
  readLayout,
  bucketCardinality,
  detectComponentOverlap,
  emitTelemetry,
  expandRowsByVariable,
  getCapability,
  getRole,
  isDimensionOption,
  isMeasureOption,
  normalizePeriod,
  describePeriod,
  pivotToVariableAxis,
  preprocessForVariableAxis,
  registerTelemetrySink,
  resolveFactGrain,
  isMixedGrain,
  setActiveMetric,
  summarize,
  summaryToPlainText,
  switchChart,
  emitMapFallbackFlag,
  readMapFallbackState,
  componentSetStableId,
  addComponentSet,
  readComponentSets,
  findComponentSetForSelection,
  emitTruncation,
  readTruncation,
  deriveFromResult,
  describeTruncation,
  mergeSelectedWithDiscovered,
  usesVariableAxis,
  VARIABLE_AXIS_COLUMN,
  VARIABLE_AXIS_VALUE,
} from './index';
import type { EffectiveLayout } from './types';

const sampleLayout: EffectiveLayout = {
  layoutVersion: 1,
  vizType: 'echarts_timeseries_bar',
  metrics: ['Malaria tests performed', 'Malaria tests positive'],
  roles: [
    {
      role: 'category_x',
      included: ['Selected variables'],
      rejected: [],
    },
    {
      role: 'series',
      included: ['district'],
      rejected: [],
    },
    { role: 'panel', included: [], rejected: [] },
    { role: 'filter', included: [], rejected: [] },
  ],
  filters: [{ field: 'period', op: 'IN', value: ['202601'] }],
  factGrain: {
    periodGrain: 'month',
    ouLevel: 3,
    dimensions: ['district', 'period'],
  },
  aggregationPolicies: {
    'Malaria tests performed': {
      method: 'sum',
      additive: true,
      rationale: 'Count metric is additive.',
    },
    'Malaria tests positive': {
      method: 'sum',
      additive: true,
      rationale: 'Count metric is additive.',
    },
  },
};

describe('chartCapability — registry', () => {
  it('exposes Bar and Pie core plugins with DHIS2 flexibility', () => {
    expect(getCapability('echarts_timeseries_bar')?.displayName).toBe('Bar Chart');
    expect(getCapability('pie')?.displayName).toBe('Pie Chart');
  });

  it('allows Selected variables on bar categories', () => {
    const role = getRole('echarts_timeseries_bar', 'category_x');
    expect(role?.allowsSelectedVariables).toBe(true);
    expect(role?.swappableWith).toContain('series');
  });

  it('declares Big Number as single-metric', () => {
    expect(getRole('big_number_total', 'size')?.cardinality).toEqual({
      kind: 'single',
    });
  });
});

describe('chartCapability — layout', () => {
  it('roundtrips through attachLayout and readLayout', () => {
    const fd = attachLayout({ viz_type: 'echarts_timeseries_bar' }, sampleLayout);
    expect(readLayout(fd)?.vizType).toBe('echarts_timeseries_bar');
    expect(readLayout(fd)?.layoutVersion).toBe(1);
  });

  it('returns null on missing layout', () => {
    expect(readLayout({ viz_type: 'bar' })).toBeNull();
  });
});

describe('chartCapability — summary', () => {
  it('summarizes an effective layout', () => {
    const summary = summarize(sampleLayout);
    expect(summary.included.length).toBe(2);
    expect(summary.filters[0]).toContain('period');
    expect(summary.grainLine).toContain('month');
  });

  it('renders plain text', () => {
    const text = summaryToPlainText(summarize(sampleLayout));
    expect(text).toContain('Included:');
    expect(text).toContain('Grain:');
    expect(text).toContain('Aggregation:');
  });
});

describe('chartCapability — grain', () => {
  it('resolves a single period grain', () => {
    const grain = resolveFactGrain({
      periodColumns: [{ extra: { dhis2_period_grain: 'MONTHLY' } }],
      ouColumns: [{ extra: { dhis2_ou_level: 3 } }],
      dimensionColumns: [{ column_name: 'district' }],
    });
    expect(grain.periodGrain).toBe('month');
    expect(grain.ouLevel).toBe(3);
    expect(grain.dimensions).toContain('district');
    expect(isMixedGrain(grain)).toBe(false);
  });

  it('detects mixed period grain', () => {
    const grain = resolveFactGrain({
      periodColumns: [
        { extra: { dhis2_period_grain: 'MONTHLY' } },
        { extra: { dhis2_period_grain: 'YEARLY' } },
      ],
      ouColumns: [],
      dimensionColumns: [],
    });
    expect(grain.periodGrain).toBe('mixed');
    expect(isMixedGrain(grain)).toBe(true);
  });
});

describe('chartCapability — eligibility', () => {
  it('rejects a numeric variable from dimension picker', () => {
    expect(
      isDimensionOption({
        type: 'FLOAT',
        extra: { dhis2_variable_id: 'abc' },
      }),
    ).toBe(false);
  });

  it('accepts a non-DHIS2 numeric column as dimension', () => {
    expect(isDimensionOption({ type: 'INTEGER' })).toBe(true);
  });

  it('identifies a DHIS2 variable as measure', () => {
    expect(
      isMeasureOption({
        type: 'FLOAT',
        extra: { dhis2_variable_id: 'abc' },
      }),
    ).toBe(true);
  });
});

describe('chartCapability — relative period', () => {
  it('parses a LAST_N_MONTHS token', () => {
    const norm = normalizePeriod(['LAST_6_MONTHS']);
    expect(norm.kind).toBe('relative');
    if (norm.kind === 'relative') {
      expect(norm.token).toBe('LAST_N_MONTHS');
      expect(norm.count).toBe(6);
    }
  });

  it('falls back to fixed for literal periods', () => {
    const norm = normalizePeriod(['202601', '202602']);
    expect(norm.kind).toBe('fixed');
    if (norm.kind === 'fixed') {
      expect(norm.values).toEqual(['202601', '202602']);
    }
  });

  it('describes periods', () => {
    expect(describePeriod(normalizePeriod('LAST_MONTH'))).toContain('last');
    expect(describePeriod(normalizePeriod([]))).toBe('All periods');
  });
});

describe('chartCapability — map banner', () => {
  it('reads an emitted fallback state', () => {
    const fd = emitMapFallbackFlag({}, 'missing_metric', 'no metric selected');
    const state = readMapFallbackState(fd);
    expect(state.active).toBe(true);
    expect(state.reason).toBe('missing_metric');
  });

  it('returns a safe default when the flag is absent', () => {
    expect(readMapFallbackState({}).active).toBe(false);
  });
});

describe('chartCapability — truncation', () => {
  it('reads an emitted truncation marker', () => {
    const info = deriveFromResult(1000, 1000, 0, undefined, 'metric_a');
    const fd = emitTruncation({}, info);
    expect(readTruncation(fd)?.hit).toBe(true);
    expect(describeTruncation(info)).toContain('1000 rows');
  });
});

describe('chartCapability — component sets', () => {
  it('finds an author-confirmed set by metric list', () => {
    const fd = addComponentSet(
      {},
      {
        id: componentSetStableId(['a', 'b']),
        label: 'Delivery components',
        metricIds: ['a', 'b'],
        relation: 'partition',
        source: 'author',
      },
    );
    const sets = readComponentSets(fd);
    expect(findComponentSetForSelection(sets, ['b', 'a'])?.label).toBe(
      'Delivery components',
    );
  });
});

describe('chartCapability — switchChart', () => {
  it('maps bar categories to pie slices on switch', () => {
    const result = switchChart(sampleLayout, 'pie');
    const slices = result.layout.roles.find(r => r.role === 'slice');
    expect(slices?.included).toContain('Selected variables');
  });

  it('funnels overflow metrics into metric_selector on single-metric targets', () => {
    const result = switchChart(sampleLayout, 'big_number_total');
    const selector = result.layout.roles.find(
      r => r.role === 'metric_selector',
    );
    expect(selector?.included).toContain('Malaria tests positive');
    // metrics list preserved end-to-end — nothing lost.
    expect(result.layout.metrics).toEqual([
      'Malaria tests performed',
      'Malaria tests positive',
    ]);
    // Non-metric roles (Selected variables, district) have no home on
    // big_number_total — they remain pending for the author to handle.
    expect(result.pending.map(p => p.field)).toEqual(
      expect.arrayContaining(['Selected variables', 'district']),
    );
  });
});

describe('chartCapability — active metric', () => {
  it('reads the active metric from form data', () => {
    const fd = setActiveMetric(
      { metrics: [{ label: 'a' }, { label: 'b' }, { label: 'c' }] },
      2,
    );
    expect(activeMetricIndex(fd)).toBe(2);
    expect(activeMetricLabel(fd)).toBe('c');
    expect(activeMetric(fd)).toEqual({ label: 'c' });
  });

  it('clamps an out-of-range active index', () => {
    const fd = { metrics: [{ label: 'a' }], dhis2_active_metric: 5 };
    expect(activeMetricIndex(fd)).toBe(0);
    expect(activeMetricLabel(fd)).toBe('a');
  });

  it('falls back to the single metric form-data shape', () => {
    const fd = { metric: 'singleton' };
    expect(allMetricLabels(fd)).toEqual(['singleton']);
    expect(activeMetricLabel(fd)).toBe('singleton');
  });
});

describe('chartCapability — Selected variables bridge', () => {
  it('pivots a wide row into one point per metric', () => {
    const points = pivotToVariableAxis(
      { metric_a: 120, metric_b: 40 },
      ['metric_a', 'metric_b'],
    );
    expect(points).toEqual([
      { variable: 'metric_a', value: 120 },
      { variable: 'metric_b', value: 40 },
    ]);
  });

  it('expands rows across variables while preserving series keys', () => {
    const rows = expandRowsByVariable(
      [
        { period: '202601', m1: 10, m2: 20 },
        { period: '202602', m1: 11, m2: 22 },
      ],
      ['m1', 'm2'],
      ['period'],
    );
    expect(rows).toHaveLength(4);
    expect(rows[0]).toEqual({ period: '202601', variable: 'm1', value: 10 });
    expect(rows[3]).toEqual({ period: '202602', variable: 'm2', value: 22 });
  });

  it('usesVariableAxis: opt-in flag still works and takes precedence', () => {
    expect(usesVariableAxis({})).toBe(false);
    expect(usesVariableAxis({ dhis2_use_variable_axis: true })).toBe(true);
    // Explicit opt-out wins over the multi-metric auto-trigger.
    expect(
      usesVariableAxis({
        dhis2_use_variable_axis: false,
        metrics: [{ label: 'a' }, { label: 'b' }],
      }),
    ).toBe(false);
  });

  it('usesVariableAxis: auto-triggers when metrics.length > 1', () => {
    expect(usesVariableAxis({ metrics: [{ label: 'only' }] })).toBe(false);
    expect(
      usesVariableAxis({ metrics: [{ label: 'a' }, { label: 'b' }] }),
    ).toBe(true);
  });

  it('usesVariableAxis: Series dim = "metric names" forces on', () => {
    // Even with the tri-state off and no metrics, the Series role
    // pick is the author's explicit statement.
    expect(
      usesVariableAxis({
        dhis2_series_dimension: '__metric_names__',
        dhis2_use_variable_axis: 'off',
        metrics: [{ label: 'only' }],
      }),
    ).toBe(true);
  });

  it('usesVariableAxis: Series dim = column picks suppress auto', () => {
    // 2+ metrics would normally auto-trigger (no x_axis), but the
    // author's explicit column pick overrides the heuristic.
    expect(
      usesVariableAxis({
        dhis2_series_dimension: 'region',
        metrics: [{ label: 'a' }, { label: 'b' }],
      }),
    ).toBe(false);
  });

  it('usesVariableAxis: Auto-trigger off suppresses the 2+ metrics heuristic', () => {
    expect(
      usesVariableAxis({
        metrics: [{ label: 'a' }, { label: 'b' }],
        dhis2_variable_axis_auto_trigger: false,
      }),
    ).toBe(false);
  });

  it('usesVariableAxis: Auto-trigger off does NOT override explicit On', () => {
    expect(
      usesVariableAxis({
        dhis2_use_variable_axis: 'on',
        metrics: [{ label: 'a' }],
        dhis2_variable_axis_auto_trigger: false,
      }),
    ).toBe(true);
  });

  it('usesVariableAxis: Series dim = "__auto__" falls through to tri-state', () => {
    // Superset fills control defaults into form_data, so every
    // saved chart arrives with ``__auto__`` — treating __auto__
    // as "override tri-state" would silently regress saved
    // tri-state=on charts.  Instead __auto__ falls through to
    // the legacy heuristic so saved charts render identically.
    expect(
      usesVariableAxis({
        dhis2_series_dimension: '__auto__',
        dhis2_use_variable_axis: 'on',
        x_axis: 'period',
        metrics: [{ label: 'a' }, { label: 'b' }],
      }),
    ).toBe(true);
    expect(
      usesVariableAxis({
        dhis2_series_dimension: '__auto__',
        metrics: [{ label: 'a' }, { label: 'b' }],
      }),
    ).toBe(true);
  });

  it('usesVariableAxis: category_mode="metric_names" forces on', () => {
    // CE-002 — Category axis composition is independent of the
    // Break down by dropdown.  Setting the mode to metric_names
    // fires variable-axis regardless of series_dim.
    expect(
      usesVariableAxis({
        dhis2_category_mode: 'metric_names',
        metrics: [{ label: 'only' }],
      }),
    ).toBe(true);
    expect(
      usesVariableAxis({
        dhis2_category_mode: 'metric_names',
        dhis2_series_dimension: '__no_split__',
        x_axis: 'period',
      }),
    ).toBe(true);
  });

  it('usesVariableAxis: category_mode="dimension" never fires', () => {
    // Explicit Dimension = respect it even when 2+ metrics would
    // otherwise auto-trigger.
    expect(
      usesVariableAxis({
        dhis2_category_mode: 'dimension',
        metrics: [{ label: 'a' }, { label: 'b' }],
      }),
    ).toBe(false);
  });

  it('usesVariableAxis: category_mode="auto" falls through to series/tri-state', () => {
    // Legacy behaviour preserved when author hasn't explicitly
    // chosen a category mode.
    expect(
      usesVariableAxis({
        dhis2_category_mode: 'auto',
        dhis2_use_variable_axis: 'on',
      }),
    ).toBe(true);
    expect(
      usesVariableAxis({
        dhis2_category_mode: 'auto',
        metrics: [{ label: 'a' }, { label: 'b' }],
      }),
    ).toBe(true);
  });

  it('usesVariableAxis: Series dim = "__no_split__" forces off', () => {
    // The __no_split__ sentinel is the modern equivalent of the
    // tri-state 'off' value.  hydrateExplore mirrors saved
    // tri-state='off' into this value so the Series/Legend UI
    // shows "No split (metrics stay as series)" and the chart
    // never fires variable-axis mode — regardless of metric count
    // or x_axis state.
    expect(
      usesVariableAxis({
        dhis2_series_dimension: '__no_split__',
        metrics: [{ label: 'a' }, { label: 'b' }],
      }),
    ).toBe(false);
    expect(
      usesVariableAxis({
        dhis2_series_dimension: '__no_split__',
        dhis2_use_variable_axis: 'on',
        metrics: [{ label: 'a' }, { label: 'b' }],
      }),
    ).toBe(false);
  });
});

describe('chartCapability — applyPanelAndSeriesToGroupby', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const {
    applyPanelAndSeriesToGroupby,
    partitionDataByPanel,
    PANEL_DIM_NONE,
  } = require('./panelAndSeriesShaping');

  it('is a no-op for sentinel values', () => {
    const fd = {
      groupby: ['region'],
      dhis2_series_dimension: '__auto__',
      dhis2_panel_dimension: PANEL_DIM_NONE,
    };
    expect(applyPanelAndSeriesToGroupby(fd)).toBe(fd);
  });

  it('explicit Break down by column drops other Dimensions', () => {
    // Break down by = <column> is the sole series authority:
    // Dimensions picks are discarded (they'd silently multiply
    // series via compound columns, which is what was breaking
    // the "always have category + series" guarantee).
    const out = applyPanelAndSeriesToGroupby({
      groupby: ['region'],
      dhis2_series_dimension: 'district',
      dhis2_panel_dimension: 'period',
    });
    expect(out.groupby).toEqual(['period', 'district']);
  });

  it('Auto preserves Dimensions and only adds Panel', () => {
    // Auto has no opinion on series — keep whatever Dimensions
    // the author picked (legacy behaviour).  Panel gets prepended
    // if set so the facet column is in the backend SELECT.
    const out = applyPanelAndSeriesToGroupby({
      groupby: ['region', 'period'],
      dhis2_series_dimension: '__auto__',
      dhis2_panel_dimension: 'district',
    });
    expect(out.groupby).toEqual(['district', 'region', 'period']);
  });

  it('__metric_names__ keeps only the Panel pick', () => {
    // Variable-axis mode consumes metric labels as the series;
    // extra Dimensions would silently multiply the series, so
    // strip them down to just the facet column if any.
    const out = applyPanelAndSeriesToGroupby({
      groupby: ['region'],
      dhis2_series_dimension: '__metric_names__',
      dhis2_panel_dimension: 'period',
    });
    expect(out.groupby).toEqual(['period']);
  });

  it('__no_split__ keeps only the Panel pick', () => {
    // "Each metric as its own series (no split)" — strip
    // Dimensions so the chart renders exactly N metric series,
    // no compound sub-series.
    const out = applyPanelAndSeriesToGroupby({
      groupby: ['region', 'district'],
      dhis2_series_dimension: '__no_split__',
      dhis2_panel_dimension: 'period',
    });
    expect(out.groupby).toEqual(['period']);
    // Without Panel, no_split leaves groupby empty.
    const out2 = applyPanelAndSeriesToGroupby({
      groupby: ['region'],
      dhis2_series_dimension: '__no_split__',
    });
    expect(out2.groupby).toEqual([]);
  });

  it('strips the Category Axis column from groupby in all paths', () => {
    // Slice 165 regression: period was in both x_axis and
    // groupby, producing "Referenced columns not available in
    // DataFrame" at pivot time.
    const out = applyPanelAndSeriesToGroupby({
      x_axis: 'period',
      groupby: ['region', 'period'],
      dhis2_series_dimension: '__auto__',
    });
    expect(out.groupby).toEqual(['region']);
  });

  it('partitionDataByPanel groups by column and preserves order', () => {
    const rows = [
      { region: 'Kampala', value: 10 },
      { region: 'Jinja', value: 7 },
      { region: 'Kampala', value: 12 },
      { region: 'Mbarara', value: 5 },
    ];
    const groups = partitionDataByPanel(rows, 'region');
    expect(groups.map((g: any) => g.facet)).toEqual([
      'Kampala',
      'Jinja',
      'Mbarara',
    ]);
    expect(groups[0].rows).toHaveLength(2);
  });

  it('partitionDataByPanel buckets missing values under ""', () => {
    const rows = [{ value: 1 }, { region: 'Kampala', value: 2 }];
    const groups = partitionDataByPanel(rows, 'region');
    expect(groups.map((g: any) => g.facet)).toEqual(['', 'Kampala']);
  });
});

describe('chartCapability — preprocessForVariableAxis', () => {
  const chartPropsFactory = (role: 'category_x' | 'row' | 'slice' | 'stage') => ({
    formData: {
      dhis2_use_variable_axis: true,
      metrics: [{ label: 'tests_performed' }, { label: 'tests_positive' }],
      groupby: ['district'],
      x_axis: 'period',
    },
    queriesData: [
      {
        data: [
          { district: 'Kampala', tests_performed: 120, tests_positive: 40 },
          { district: 'Jinja', tests_performed: 80, tests_positive: 20 },
        ],
      },
    ],
    role,
  });

  it('rewrites x_axis for category_x and produces WIDE shape per groupby', () => {
    const { formData, queriesData } = preprocessForVariableAxis(
      chartPropsFactory('category_x') as any,
      'category_x',
    );
    expect(formData.x_axis).toBe(VARIABLE_AXIS_COLUMN);
    // Must NOT be in groupby — otherwise ECharts builds (ownership ×
    // metric) compound series and renders phantom "total" bars.
    expect(formData.groupby).not.toContain(VARIABLE_AXIS_COLUMN);
    // The original dimension is preserved as the series key.
    expect(formData.groupby).toEqual(['district']);
    // WIDE shape: one row per metric name, each district is a column.
    expect(queriesData[0].data).toHaveLength(2);
    expect(queriesData[0].data[0]).toMatchObject({
      [VARIABLE_AXIS_COLUMN]: 'tests_performed',
      Kampala: 120,
      Jinja: 80,
    });
    expect(queriesData[0].data[1]).toMatchObject({
      [VARIABLE_AXIS_COLUMN]: 'tests_positive',
      Kampala: 40,
      Jinja: 20,
    });
    // colnames reflect the WIDE shape
    expect(queriesData[0].colnames).toEqual([
      VARIABLE_AXIS_COLUMN,
      'Kampala',
      'Jinja',
    ]);
  });

  it('appends __variable to groupbyRows for row role', () => {
    const { formData } = preprocessForVariableAxis(
      chartPropsFactory('row') as any,
      'row',
    );
    expect(formData.groupbyRows).toContain(VARIABLE_AXIS_COLUMN);
    expect(formData.groupby).toContain(VARIABLE_AXIS_COLUMN);
  });

  it('is a no-op when the flag is explicitly off', () => {
    const props = {
      ...chartPropsFactory('category_x'),
      formData: {
        ...chartPropsFactory('category_x').formData,
        dhis2_use_variable_axis: false,
      },
    };
    const result = preprocessForVariableAxis(props as any, 'category_x');
    expect(result).toBe(props);
  });

  it('auto-triggers for multi-metric charts without the flag', () => {
    const props = {
      formData: {
        // no dhis2_use_variable_axis flag — relies on auto-trigger
        metrics: [{ label: 'tests_performed' }, { label: 'tests_positive' }],
        groupby: ['district'],
      },
      queriesData: [
        {
          data: [{ district: 'Kampala', tests_performed: 120, tests_positive: 40 }],
        },
      ],
    };
    const { formData, queriesData } = preprocessForVariableAxis(
      props as any,
      'category_x',
    );
    expect(formData.x_axis).toBe(VARIABLE_AXIS_COLUMN);
    expect(queriesData[0].data).toHaveLength(2);
  });

  it('respects autoTrigger=false even with multi-metric', () => {
    const props = {
      formData: {
        metrics: [{ label: 'a' }, { label: 'b' }],
        groupby: ['district'],
      },
      queriesData: [{ data: [{ district: 'Kampala', a: 1, b: 2 }] }],
    };
    const result = preprocessForVariableAxis(props as any, 'category_x', {
      autoTrigger: false,
    });
    expect(result).toBe(props);
  });

  it('is a no-op when only one metric is selected', () => {
    const props = {
      formData: {
        dhis2_use_variable_axis: true,
        metrics: [{ label: 'alone' }],
        groupby: ['district'],
      },
      queriesData: [{ data: [{ district: 'Kampala', alone: 10 }] }],
    };
    const result = preprocessForVariableAxis(props as any, 'category_x');
    expect(result).toBe(props);
  });

  it('replaces metrics with a single synthetic __dhis2_value metric', () => {
    const { formData } = preprocessForVariableAxis(
      chartPropsFactory('category_x') as any,
      'category_x',
    );
    expect(formData.metrics).toHaveLength(1);
    expect(formData.metrics[0].label).toBe(VARIABLE_AXIS_VALUE);
    expect(formData.metric.label).toBe(VARIABLE_AXIS_VALUE);
  });

  it('respects dhis2_use_variable_axis=off even when the host plugin strips the flag from formData — reads from rawFormData', () => {
    // Superset's runtime drops non-declared fields from formData. The
    // real payload survives on rawFormData. Without the merge the flag
    // defaults to "auto" and multi-metric charts pivot into
    // variable-axis mode when the author explicitly set Off.
    const props = {
      formData: {
        metrics: [{ label: 'a' }, { label: 'b' }],
      },
      rawFormData: {
        dhis2_use_variable_axis: 'off',
        x_axis: 'period',
        metrics: [{ label: 'a' }, { label: 'b' }],
      },
      queriesData: [{ data: [{ period: '202501', a: 1, b: 2 }] }],
    };
    const result = preprocessForVariableAxis(props as any, 'category_x');
    expect(result).toBe(props);
  });

  it('un-pivots backend compound columns ("<metric>, <dim>") and reshapes into one metric-row with dim columns when Data Variables is ON', () => {
    // Slice 165 shape: backend ran GROUP BY (period, region) with 2
    // metrics and pivoted → 1 row with 4 compound columns + period.
    // With ON, we want metric names on the category axis and dim
    // values as series, so the WIDE reshape produces one row per
    // metric name with each region projected into its own column.
    const props = {
      formData: {
        metrics: [
          { label: 'Confirmed Malaria' },
          { label: 'Microscopy Positive' },
        ],
      },
      rawFormData: {
        dhis2_use_variable_axis: 'on',
        x_axis: 'period',
        groupby: ['region'],
        metrics: [
          { label: 'Confirmed Malaria' },
          { label: 'Microscopy Positive' },
        ],
      },
      queriesData: [
        {
          data: [
            {
              period: '202611',
              'Confirmed Malaria, Acholi': 2030,
              'Confirmed Malaria, Ankole': 1364,
              'Microscopy Positive, Acholi': 50,
              'Microscopy Positive, Ankole': 73,
            },
          ],
        },
      ],
    };
    const result = preprocessForVariableAxis(props as any, 'category_x');
    const resultQD = (result as any).queriesData[0];
    expect(resultQD.data).toHaveLength(2);
    const byVariable = (resultQD.data as any[]).reduce<Record<string, any>>(
      (acc, row) => ({ ...acc, [row[VARIABLE_AXIS_COLUMN]]: row }),
      {},
    );
    expect(byVariable['Confirmed Malaria'].Acholi).toBe(2030);
    expect(byVariable['Confirmed Malaria'].Ankole).toBe(1364);
    expect(byVariable['Microscopy Positive'].Acholi).toBe(50);
    expect(byVariable['Microscopy Positive'].Ankole).toBe(73);
  });
});

describe('chartCapability — overlap detection', () => {
  it('flags selection that mixes total with a component', () => {
    const columns = [
      {
        column_name: 'tests_total',
        extra: { dhis2_is_total: true, dhis2_total_of: ['tests_positive'] },
      },
      {
        column_name: 'tests_positive',
        extra: { dhis2_component_of: 'tests_total' },
      },
    ];
    const overlap = detectComponentOverlap(columns, [
      'tests_total',
      'tests_positive',
    ]);
    expect(overlap?.total).toBe('tests_total');
    expect(overlap?.components).toContain('tests_positive');
  });

  it('returns null for safe selection', () => {
    expect(detectComponentOverlap([], ['a'])).toBeNull();
  });
});

describe('chartCapability — telemetry', () => {
  it('bucketCardinality maps to the right bucket', () => {
    expect(bucketCardinality(50)).toBe('small');
    expect(bucketCardinality(5000)).toBe('medium');
    expect(bucketCardinality(50000)).toBe('large');
    expect(bucketCardinality(500000)).toBe('overflow');
  });

  it('emits events through a registered sink', () => {
    const events: unknown[] = [];
    registerTelemetrySink(event => events.push(event));
    emitTelemetry({
      kind: 'rejected_combination',
      vizType: 'pie',
      role: 'slice',
      field: 'x',
      reason: 'test',
    });
    expect(events).toHaveLength(1);
    registerTelemetrySink(() => {});
  });
});

describe('chartCapability — option discovery merge', () => {
  it('keeps selected values first even if not on the current page', () => {
    const merged = mergeSelectedWithDiscovered(
      [
        { value: 'd1', label: 'District 1' },
        { value: 'd2', label: 'District 2' },
      ],
      ['d3', 'd1'],
    );
    expect(merged[0]).toEqual({ value: 'd3', label: 'd3', selected: true });
    expect(merged[1]).toEqual({
      value: 'd1',
      label: 'District 1',
      selected: true,
    });
    expect(merged[2].value).toBe('d2');
    expect(merged[2].selected).toBe(false);
  });
});
