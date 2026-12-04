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
  layoutFiresVariableAxis,
  resolveChartLayout,
} from './resolveChartLayout';

const M = { label: 'a' };
const N = { label: 'b' };

describe('resolveChartLayout — canonical role resolver (§6)', () => {
  test('bare form_data → auto / auto / no panels', () => {
    const layout = resolveChartLayout({});
    expect(layout.category.source).toBe('auto');
    expect(layout.series.mode).toBe('auto');
    expect(layout.panels).toEqual([]);
  });

  test('category_mode=metric_names wins over any inferred source', () => {
    const layout = resolveChartLayout({
      dhis2_category_mode: 'metric_names',
      x_axis: 'period',
      metrics: [M],
    });
    expect(layout.category.source).toBe('metric_names');
    expect(layout.category.fields).toEqual([]);
    expect(layout.series.mode).toBe('none');
  });

  test('category_mode=dimension promotes x_axis onto the axis', () => {
    const layout = resolveChartLayout({
      dhis2_category_mode: 'dimension',
      x_axis: 'period',
      metrics: [M, N],
    });
    expect(layout.category.source).toBe('dimension');
    expect(layout.category.fields).toEqual(['period']);
    expect(layout.series.mode).toBe('auto');
  });

  test('auto + 2 metrics + no x_axis → metric_names (§6 autoTrigger)', () => {
    const layout = resolveChartLayout({ metrics: [M, N] });
    expect(layout.category.source).toBe('metric_names');
    expect(layoutFiresVariableAxis(layout)).toBe(true);
  });

  test('auto + x_axis → dimension not metric_names', () => {
    const layout = resolveChartLayout({ x_axis: 'period', metrics: [M, N] });
    expect(layout.category.source).toBe('dimension');
    expect(layout.category.fields).toEqual(['period']);
  });

  test('explicit series split suppresses metric_names auto-promotion', () => {
    // CE-001 — author picked a specific series dim, do NOT silently
    // force the category to metric_names just because there are 2+
    // metrics.
    const layout = resolveChartLayout({
      dhis2_series_dimension: 'country',
      metrics: [M, N],
    });
    expect(layout.category.source).toBe('auto');
    expect(layout.series.mode).toBe('dimension');
    expect(layout.series.fields).toEqual(['country']);
    expect(layoutFiresVariableAxis(layout)).toBe(false);
  });

  test('series dim = __no_split__ overrides legacy tri-state=on', () => {
    // §6.1 — explicit user choice (rule 1) outranks legacy saved
    // configuration (rule 3).
    const layout = resolveChartLayout({
      dhis2_series_dimension: '__no_split__',
      dhis2_use_variable_axis: 'on',
      metrics: [M, N],
    });
    expect(layout.series.mode).toBe('none');
    expect(layoutFiresVariableAxis(layout)).toBe(false);
  });

  test('legacy tri-state=on without explicit series picks → metric_names', () => {
    const layout = resolveChartLayout({
      dhis2_use_variable_axis: 'on',
      x_axis: 'period',
      metrics: [M, N],
    });
    expect(layout.category.source).toBe('metric_names');
  });

  test('legacy tri-state=off suppresses auto-promotion', () => {
    const layout = resolveChartLayout({
      dhis2_use_variable_axis: 'off',
      metrics: [M, N],
    });
    expect(layout.category.source).toBe('auto');
  });

  test('CE-009 — camelCase keys are read identically to snake_case', () => {
    const snake = resolveChartLayout({
      dhis2_category_mode: 'dimension',
      x_axis: 'period',
      dhis2_series_dimension: 'country',
      dhis2_panel_dimension: 'facility',
      metrics: [M],
    });
    const camel = resolveChartLayout({
      dhis2CategoryMode: 'dimension',
      xAxis: 'period',
      dhis2SeriesDimension: 'country',
      dhis2PanelDimension: 'facility',
      metrics: [M],
    });
    expect(camel).toEqual({ ...snake, source: expect.any(Object) });
  });

  test('sentinels never leak into layout.fields', () => {
    // CE-001 — none of __auto__ / __metric_names__ / __no_split__
    // may appear as a literal column name in the layout.
    for (const sentinel of ['__auto__', '__metric_names__', '__no_split__']) {
      const layout = resolveChartLayout({
        dhis2_series_dimension: sentinel,
        metrics: [M],
      });
      expect(layout.series.fields).not.toContain(sentinel);
    }
  });

  test('panels: dhis2_panel_dimension="__none__" falls back to dhis2_panels', () => {
    const layout = resolveChartLayout({
      dhis2_panel_dimension: '__none__',
      dhis2_panels: ['district'],
    });
    expect(layout.panels).toEqual(['district']);
  });

  test('panels: dhis2_panel_dimension overrides dhis2_panels when set', () => {
    const layout = resolveChartLayout({
      dhis2_panel_dimension: 'country',
      dhis2_panels: ['district'],
    });
    expect(layout.panels).toEqual(['country']);
  });

  test('metrics order is preserved', () => {
    const layout = resolveChartLayout({ metrics: [M, N] });
    expect(layout.metrics).toEqual([M, N]);
  });
});
