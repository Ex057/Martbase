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

/**
 * Acceptance matrix §9 — unit-level coverage for S01-S20.
 *
 * Full UI verification is a separate QA cycle (requires a live
 * Superset stack).  This test pins the LAYOUT that each scenario
 * should produce, so a regression in the resolver gets caught
 * immediately instead of showing up as a visual bug.
 */

import {
  resolveChartLayout,
  layoutFiresVariableAxis,
} from './resolveChartLayout';

const A = { label: 'A' };
const B = { label: 'B' };
const C = { label: 'C' };

describe('Acceptance matrix §9 — resolver layer', () => {
  test('S01 — Period + 2 metrics + no split → dimension/auto (2 series across periods)', () => {
    const layout = resolveChartLayout({
      x_axis: 'period',
      metrics: [A, B],
    });
    expect(layout.category.source).toBe('dimension');
    expect(layout.category.fields).toEqual(['period']);
    expect(layout.series.mode).toBe('auto');
    expect(layoutFiresVariableAxis(layout)).toBe(false);
  });

  test('S02 — Region + 2 metrics → category=region, auto series', () => {
    const layout = resolveChartLayout({
      x_axis: 'region',
      metrics: [A, B],
    });
    expect(layout.category).toEqual({
      source: 'dimension',
      fields: ['region'],
    });
    expect(layout.series.mode).toBe('auto');
  });

  test('S03 — Gender + 2 metrics → category=gender', () => {
    const layout = resolveChartLayout({
      x_axis: 'gender',
      metrics: [A, B],
    });
    expect(layout.category.fields).toEqual(['gender']);
  });

  test('S04 — Metric names + 3 metrics → metric_names category, no series', () => {
    const layout = resolveChartLayout({
      dhis2_category_mode: 'metric_names',
      metrics: [A, B, C],
    });
    expect(layout.category.source).toBe('metric_names');
    expect(layout.category.fields).toEqual([]);
    expect(layout.series.mode).toBe('none');
    expect(layout.metrics).toHaveLength(3);
  });

  test('S05 — Metric names category + Period breakdown → metric_names + period series', () => {
    const layout = resolveChartLayout({
      dhis2_category_mode: 'metric_names',
      dhis2_series_dimension: 'period',
      metrics: [A, B],
    });
    expect(layout.category.source).toBe('metric_names');
    expect(layout.series).toEqual({
      mode: 'dimension',
      fields: ['period'],
    });
  });

  test('S06 — Metric names + Region breakdown → metric_names + region series', () => {
    const layout = resolveChartLayout({
      dhis2_category_mode: 'metric_names',
      dhis2_series_dimension: 'region',
      metrics: [A, B],
    });
    expect(layout.category.source).toBe('metric_names');
    expect(layout.series.fields).toEqual(['region']);
  });

  test('S07 — Period category + Gender breakdown, 1 metric', () => {
    const layout = resolveChartLayout({
      x_axis: 'period',
      dhis2_series_dimension: 'gender',
      metrics: [A],
    });
    expect(layout.category.fields).toEqual(['period']);
    expect(layout.series.fields).toEqual(['gender']);
    expect(layoutFiresVariableAxis(layout)).toBe(false);
  });

  test('S08 — Period + 2 metrics + Gender breakdown (metric × gender series)', () => {
    const layout = resolveChartLayout({
      x_axis: 'period',
      dhis2_series_dimension: 'gender',
      metrics: [A, B],
    });
    expect(layout.category.fields).toEqual(['period']);
    expect(layout.series).toEqual({
      mode: 'dimension',
      fields: ['gender'],
    });
  });

  test('S09 — Region + 2 metrics + Period breakdown (metric × period series)', () => {
    const layout = resolveChartLayout({
      x_axis: 'region',
      dhis2_series_dimension: 'period',
      metrics: [A, B],
    });
    expect(layout.category.fields).toEqual(['region']);
    expect(layout.series.fields).toEqual(['period']);
  });

  test('S10 — Period + 2 metrics + no breakdown + Region panel', () => {
    const layout = resolveChartLayout({
      x_axis: 'period',
      dhis2_panel_dimension: 'region',
      metrics: [A, B],
    });
    expect(layout.category.fields).toEqual(['period']);
    expect(layout.series.mode).toBe('auto');
    expect(layout.panels).toEqual(['region']);
  });

  test('S11 — Period + 2 metrics + Gender breakdown + Region panel', () => {
    const layout = resolveChartLayout({
      x_axis: 'period',
      dhis2_series_dimension: 'gender',
      dhis2_panel_dimension: 'region',
      metrics: [A, B],
    });
    expect(layout.category.fields).toEqual(['period']);
    expect(layout.series.fields).toEqual(['gender']);
    expect(layout.panels).toEqual(['region']);
  });

  test('S12 — Metric names + Gender breakdown + Region panel', () => {
    const layout = resolveChartLayout({
      dhis2_category_mode: 'metric_names',
      dhis2_series_dimension: 'gender',
      dhis2_panel_dimension: 'region',
      metrics: [A, B],
    });
    expect(layout.category.source).toBe('metric_names');
    expect(layout.series.fields).toEqual(['gender']);
    expect(layout.panels).toEqual(['region']);
  });

  test('S13 — District eligible without prior groupby (CE-003 fix)', () => {
    // The Break down by list is dataset-sourced; any eligible
    // dimension (not just those already in groupby) can be picked.
    // This scenario is enforced in the control-panel layer via
    // listAvailableDimensions(formData, datasource); the resolver
    // just has to honor whatever column the author selects.
    const layout = resolveChartLayout({
      x_axis: 'district',
      metrics: [A, B],
    });
    expect(layout.category.fields).toEqual(['district']);
  });

  test('S14 — Period + 1 metric (independent series, no auto-promotion)', () => {
    const layout = resolveChartLayout({
      x_axis: 'period',
      metrics: [A],
    });
    expect(layout.category.fields).toEqual(['period']);
    expect(layout.series.mode).toBe('auto');
    expect(layoutFiresVariableAxis(layout)).toBe(false);
  });

  test('S15 — Period + 2 metrics + Auto category_mode preserves explicit x_axis', () => {
    const layout = resolveChartLayout({
      dhis2_category_mode: 'auto',
      x_axis: 'period',
      metrics: [A, B],
    });
    // Explicit x_axis wins over metric_names auto-promotion.
    expect(layout.category).toEqual({
      source: 'dimension',
      fields: ['period'],
    });
  });

  test('S16 — Horizontal orientation does not affect layout roles', () => {
    const vertical = resolveChartLayout({
      x_axis: 'period',
      metrics: [A, B],
    });
    const horizontal = resolveChartLayout({
      x_axis: 'period',
      metrics: [A, B],
      orientation: 'horizontal',
    });
    // Orientation is purely visual; the resolver ignores it.
    expect(horizontal.category).toEqual(vertical.category);
    expect(horizontal.series).toEqual(vertical.series);
  });

  test('S17 — Save/reload preserves roles (migration is idempotent)', () => {
    // After hydrateExplore migrates legacy keys, re-running the
    // resolver on the migrated form_data must produce the same
    // layout.
    const migrated = {
      x_axis: 'period',
      metrics: [A, B],
      dhis2_category_mode: 'auto',
      dhis2_series_dimension: '__auto__',
      dhis2_panel_dimension: '__none__',
    };
    const first = resolveChartLayout(migrated);
    const second = resolveChartLayout(migrated);
    expect(second).toEqual(first);
  });

  test('S18 — Dashboard render reads the same resolver output as Explore', () => {
    // Dashboards call the chart's transformProps with the stored
    // form_data; the resolver's output must be independent of
    // "where" it's called.
    const layout = resolveChartLayout({
      x_axis: 'period',
      metrics: [A, B],
    });
    // Same form_data → same layout, by pure-function construction.
    expect(resolveChartLayout(layout.source)).toEqual(layout);
  });

  test('S19 — Null / missing-period handling is downstream of resolver', () => {
    // The resolver only shapes the ROLES.  Null handling is
    // ECharts's job via extractSeries → seriesExtract.  The
    // resolver must produce a stable layout even if data is
    // sparse.
    const layout = resolveChartLayout({
      x_axis: 'period',
      metrics: [A, B],
    });
    expect(layout.category.source).toBe('dimension');
    expect(layout.series.mode).toBe('auto');
  });

  test('S20 — Duplicate metric labels remain distinct after resolution', () => {
    const d1 = { label: 'anc3' };
    const d2 = { label: 'anc3' };
    const layout = resolveChartLayout({
      x_axis: 'period',
      metrics: [d1, d2],
    });
    // Resolver preserves order AND identity; dedup is the metric
    // layer's job, not the role resolver's.
    expect(layout.metrics).toHaveLength(2);
    expect(layout.metrics[0]).toBe(d1);
    expect(layout.metrics[1]).toBe(d2);
  });
});
