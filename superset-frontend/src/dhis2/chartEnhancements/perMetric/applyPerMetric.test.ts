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
 * OA-31 / FX-019 — per-metric colors + formatters bound to metric
 * identity.
 */

import { applyEnhancementsToECharts } from '../applyToECharts';
import { DERIVED_KIND_MARKER } from '../derivedSeries';

function fixture(seriesNames: string[]): any {
  return {
    xAxis: { type: 'category' },
    yAxis: { type: 'value' },
    series: seriesNames.map((name, i) => ({
      id: name,
      name,
      type: 'bar',
      data: [[0, 10 + i]],
    })),
  };
}

describe('applyPerMetric (OA-31 / FX-019)', () => {
  // ---- T18 anchor -------------------------------------------------
  test("T18 anchor — 3 metrics with colors stick to identity, not position", () => {
    const colors = [
      { metricKey: 'A', colour: '#111' },
      { metricKey: 'B', colour: '#222' },
      { metricKey: 'C', colour: '#333' },
    ];
    // Reorder: C, A, B (compared to A, B, C).
    const after = applyEnhancementsToECharts(fixture(['C', 'A', 'B']), {
      dhis2_fx_per_metric_colors: colors,
    });
    const colorById = new Map(
      after.series.map((s: any) => [s.id, s.itemStyle?.color]),
    );
    expect(colorById.get('A')).toBe('#111');
    expect(colorById.get('B')).toBe('#222');
    expect(colorById.get('C')).toBe('#333');
  });

  test('match by series.name when id is absent', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [{ name: 'metric_a', type: 'bar', data: [[0, 10]] }],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_per_metric_colors: [
        { metricKey: 'metric_a', colour: '#f00' },
      ],
    });
    expect(after.series[0].itemStyle.color).toBe('#f00');
    expect(after.series[0].lineStyle.color).toBe('#f00');
  });

  test('no-match metric — series unchanged', () => {
    const after = applyEnhancementsToECharts(fixture(['A', 'B']), {
      dhis2_fx_per_metric_colors: [{ metricKey: 'Z', colour: '#f00' }],
    });
    expect(after.series[0].itemStyle?.color).toBeUndefined();
    expect(after.series[1].itemStyle?.color).toBeUndefined();
  });

  // ---- Per-metric formatters --------------------------------------
  test('prefix + suffix wrap the rendered value', () => {
    const after = applyEnhancementsToECharts(fixture(['A']), {
      dhis2_fx_per_metric_formatters: [
        { metricKey: 'A', prefix: '$', suffix: ' USD' },
      ],
    });
    const fmt = after.series[0].label?.formatter;
    expect(typeof fmt).toBe('function');
    expect(fmt({ value: [0, 42] })).toBe('$42 USD');
  });

  test("numberFormat='integer' rounds the raw value", () => {
    const after = applyEnhancementsToECharts(fixture(['A']), {
      dhis2_fx_per_metric_formatters: [
        { metricKey: 'A', numberFormat: 'integer' },
      ],
    });
    const fmt = after.series[0].label.formatter;
    expect(fmt({ value: [0, 3.7] })).toBe('4');
    expect(fmt({ value: [0, -2.5] })).toBe('-2');
  });

  test("numberFormat='d:N' fixes N decimal digits", () => {
    const after = applyEnhancementsToECharts(fixture(['A']), {
      dhis2_fx_per_metric_formatters: [
        { metricKey: 'A', numberFormat: 'd:3' },
      ],
    });
    const fmt = after.series[0].label.formatter;
    expect(fmt({ value: [0, 1.234567] })).toBe('1.235');
  });

  test('currencyFormat wraps the toFixed(2) value with the configured prefix', () => {
    const after = applyEnhancementsToECharts(fixture(['A']), {
      dhis2_fx_per_metric_formatters: [
        { metricKey: 'A', currencyFormat: '€', suffix: '' },
      ],
    });
    const fmt = after.series[0].label.formatter;
    expect(fmt({ value: [0, 12.5] })).toBe('€12.50');
  });

  test('null value renders empty string (not NaN%)', () => {
    const after = applyEnhancementsToECharts(fixture(['A']), {
      dhis2_fx_per_metric_formatters: [
        { metricKey: 'A', prefix: '$' },
      ],
    });
    const fmt = after.series[0].label.formatter;
    expect(fmt({ value: [0, null] })).toBe('');
  });

  // ---- Derived series excluded ------------------------------------
  test('derived overlays (trend lines, forecast bands) do NOT get overrides', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        { id: 'A', name: 'A', type: 'bar', data: [[0, 10]] },
        {
          id: 'A-trend',
          name: 'A — Linear trend',
          type: 'line',
          [DERIVED_KIND_MARKER]: 'regression_linear',
          data: [[0, 10]],
          itemStyle: { color: '#inherited' },
        },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_per_metric_colors: [{ metricKey: 'A', colour: '#f00' }],
    });
    expect(after.series[0].itemStyle.color).toBe('#f00');
    // Derived overlay keeps its inherited color — not overridden.
    expect(after.series[1].itemStyle.color).toBe('#inherited');
  });

  // ---- Both overrides combined ------------------------------------
  test('color + formatter on same metric → both applied', () => {
    const after = applyEnhancementsToECharts(fixture(['A']), {
      dhis2_fx_per_metric_colors: [{ metricKey: 'A', colour: '#f00' }],
      dhis2_fx_per_metric_formatters: [
        { metricKey: 'A', prefix: '$', suffix: '%' },
      ],
    });
    expect(after.series[0].itemStyle.color).toBe('#f00');
    expect(after.series[0].label.formatter({ value: [0, 42] })).toBe('$42%');
  });

  // ---- Idempotency ------------------------------------------------
  test('idempotent — a second pass yields the same output shape', () => {
    const fd = {
      dhis2_fx_per_metric_colors: [{ metricKey: 'A', colour: '#f00' }],
    };
    const once = applyEnhancementsToECharts(fixture(['A']), fd);
    const twice = applyEnhancementsToECharts(once, fd);
    expect(twice.series[0].itemStyle.color).toBe('#f00');
  });

  // ---- Reader round-trip ------------------------------------------
  test('reader rejects malformed per-metric entries', async () => {
    const { readPerMetricColors } = await import('../readers');
    const colors = readPerMetricColors({
      dhis2_fx_per_metric_colors: [
        { metricKey: 'A', colour: '#111' },
        { metricKey: '', colour: '#222' }, // empty key — rejected
        { colour: '#333' }, // missing metricKey — rejected
        null,
        { metricKey: 'B', colour: '#444' },
      ],
    });
    expect(colors).toEqual([
      { metricKey: 'A', colour: '#111' },
      { metricKey: 'B', colour: '#444' },
    ]);
  });
});
