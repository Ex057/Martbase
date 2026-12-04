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
 * OA-39 / FX-033 — lifecycle stability.
 *
 * Audit §3 FX-033: "Repeated chart edits, reset, saved reload,
 * dashboard resize, cache and chart switching may leave stale
 * options; test removal and restoration."
 *
 * At the applier level, lifecycle stability means:
 *   1. Repeated apply with the SAME form_data produces the same
 *      output (idempotency) — already covered in per-applier tests.
 *   2. Apply with a trigger ON then with the trigger OFF cleans
 *      up every stale artefact that the ON state produced
 *      (overlays, markLines, markPoints, sentinels, cumulative-
 *      modified data).
 *   3. Switching modes within a tri-state (regression linear →
 *      polynomial → loess → none) never leaves a prior overlay.
 *   4. A full "reset to baseline" (formData={}) brings the chart
 *      back to its pre-enhancement shape, with the one documented
 *      exception that cumulative mutates series data in place
 *      (resetting form_data after cumulative is not sufficient to
 *      restore the raw data — the dashboard reload will re-fetch
 *      the raw data).
 */

import { applyEnhancementsToECharts } from './applyToECharts';
import { DERIVED_KIND_MARKER } from './derivedSeries';

function base(): any {
  return {
    xAxis: { type: 'category' },
    yAxis: { type: 'value' },
    series: [
      {
        id: 'A',
        name: 'A',
        type: 'bar',
        data: [[0, 10], [1, 20], [2, 30]],
      },
    ],
  };
}

describe('OA-39 / FX-033 lifecycle stability', () => {
  // ---- Full edit cycle -------------------------------------------
  test('T30 — edit → reset → edit → reset × 5 leaves no stale state', () => {
    for (let cycle = 0; cycle < 5; cycle += 1) {
      const on = applyEnhancementsToECharts(base(), {
        dhis2_fx_regression_type: 'linear',
        dhis2_fx_target_line_value: 50,
        dhis2_fx_outlier_analysis: 'iqr',
        dhis2_fx_data_labels: 'value',
        dhis2_fx_color_set: 'categorical',
      });
      // Trend overlay added.
      expect(
        on.series.some(
          (s: any) => s[DERIVED_KIND_MARKER] === 'regression_linear',
        ),
      ).toBe(true);
      // Reference line added.
      expect(on.series[0].markLine?.data?.length).toBeGreaterThanOrEqual(1);
      // Palette installed.
      expect(on.color).toBeDefined();

      // Now reset — apply with empty formData against a FRESH base
      // (simulates dashboard reload → raw data + reset form_data).
      const reset = applyEnhancementsToECharts(base(), {});
      expect(
        reset.series.some(
          (s: any) => s[DERIVED_KIND_MARKER] === 'regression_linear',
        ),
      ).toBe(false);
      expect(reset.color).toBeUndefined();
      // Reference-line pass still runs but sees no lines → strips
      // nothing because there was nothing authored.
      expect(reset.series[0].markLine?.data ?? []).toEqual([]);
    }
  });

  // ---- Reset on an already-enhanced chart ------------------------
  test('T31 — turn every enhancement OFF on a previously-enhanced option', () => {
    const enhanced = applyEnhancementsToECharts(base(), {
      dhis2_fx_regression_type: 'linear',
      dhis2_fx_target_line_value: 50,
      dhis2_fx_outlier_analysis: 'iqr',
      dhis2_fx_color_set: 'dhis2',
    });
    expect(
      enhanced.series.some(
        (s: any) => s[DERIVED_KIND_MARKER] === 'regression_linear',
      ),
    ).toBe(true);
    // Flip every switch off:
    const off = applyEnhancementsToECharts(enhanced, {
      dhis2_fx_regression_type: 'none',
      dhis2_fx_outlier_analysis: 'none',
      // color_set omitted → previously-installed stays (palette has
      // no "clear" signal in OA-32 by design; author sets a different
      // palette or re-imports the chart to clear).
    });
    // Trend overlay stripped.
    expect(
      off.series.some(
        (s: any) => s[DERIVED_KIND_MARKER] === 'regression_linear',
      ),
    ).toBe(false);
    // Outlier markPoint cleared.
    expect(off.series[0].markPoint).toBeUndefined();
    // Reference-line applier strips its stamped entries when no
    // target/base/reference lines are set.
    expect(off.series[0].markLine?.data ?? []).toEqual([]);
  });

  // ---- Chart switching (viz_type change) --------------------------
  test('T30 — switching regression algorithm 3× leaves exactly one overlay', () => {
    let option = applyEnhancementsToECharts(base(), {
      dhis2_fx_regression_type: 'linear',
    });
    option = applyEnhancementsToECharts(option, {
      dhis2_fx_regression_type: 'polynomial',
    });
    option = applyEnhancementsToECharts(option, {
      dhis2_fx_regression_type: 'loess',
    });
    const overlays = option.series.filter(
      (s: any) =>
        s[DERIVED_KIND_MARKER] === 'regression_linear' ||
        s[DERIVED_KIND_MARKER] === 'regression_polynomial' ||
        s[DERIVED_KIND_MARKER] === 'regression_loess',
    );
    expect(overlays).toHaveLength(1);
    expect(overlays[0][DERIVED_KIND_MARKER]).toBe('regression_loess');
  });

  // ---- Data labels cycle ------------------------------------------
  test('T31 — data labels off → value → off sequence', () => {
    let option = applyEnhancementsToECharts(base(), {
      dhis2_fx_data_labels: 'off',
    });
    expect(option.series[0].label.show).toBe(false);

    option = applyEnhancementsToECharts(option, {
      dhis2_fx_data_labels: 'value',
    });
    expect(option.series[0].label.show).toBe(true);

    option = applyEnhancementsToECharts(option, {
      dhis2_fx_data_labels: 'off',
    });
    expect(option.series[0].label.show).toBe(false);
  });

  // ---- Reference lines on → off cycle ----------------------------
  test('T31 — reference lines add → remove leaves markLine.data empty', () => {
    let option = applyEnhancementsToECharts(base(), {
      dhis2_fx_reference_lines: [{ value: 50, label: 'r' }],
      dhis2_fx_target_line_value: 90,
    });
    expect(option.series[0].markLine.data).toHaveLength(2);

    option = applyEnhancementsToECharts(option, {});
    expect(option.series[0].markLine?.data ?? []).toEqual([]);
  });

  // ---- Outlier algorithm cycle -----------------------------------
  test('T30 — outlier IQR → Z-score → MAD → none cleans markers between', () => {
    // Fixture with a strong extreme that every algorithm catches at
    // its default threshold: 9 values clustered 10..18, then 500.
    const fx = () => {
      const data: Array<[number, number]> = [];
      for (let i = 0; i < 9; i += 1) data.push([i, 10 + i]);
      data.push([9, 500]);
      return {
        xAxis: { type: 'category' },
        yAxis: { type: 'value' },
        series: [{ id: 'A', name: 'A', type: 'bar', data }],
      };
    };
    let option = applyEnhancementsToECharts(fx(), {
      dhis2_fx_outlier_analysis: 'iqr',
    });
    expect(option.series[0].markPoint.data[0].name).toBe('outlier (iqr)');

    // Z-score @ default 3σ cannot catch a lone outlier in a small
    // tight cluster (the outlier inflates the sd that gates it).
    // Use threshold=2 for Z-score to assert the stage transition.
    option = applyEnhancementsToECharts(option, {
      dhis2_fx_outlier_analysis: 'zscore',
      dhis2_fx_outlier_threshold: 2,
    });
    expect(option.series[0].markPoint.data[0].name).toBe('outlier (zscore)');

    option = applyEnhancementsToECharts(option, {
      dhis2_fx_outlier_analysis: 'mad',
    });
    expect(option.series[0].markPoint.data[0].name).toBe('outlier (mad)');

    option = applyEnhancementsToECharts(option, {
      dhis2_fx_outlier_analysis: 'none',
    });
    expect(option.series[0].markPoint).toBeUndefined();
  });

  // ---- Per-metric color changes ---------------------------------
  test('T30 — per-metric color changes override cleanly', () => {
    let option = applyEnhancementsToECharts(base(), {
      dhis2_fx_per_metric_colors: [{ metricKey: 'A', colour: '#111' }],
    });
    expect(option.series[0].itemStyle.color).toBe('#111');

    option = applyEnhancementsToECharts(option, {
      dhis2_fx_per_metric_colors: [{ metricKey: 'A', colour: '#222' }],
    });
    expect(option.series[0].itemStyle.color).toBe('#222');

    option = applyEnhancementsToECharts(option, {
      dhis2_fx_per_metric_colors: [],
    });
    // Empty override — prior color stays (per-metric applier doesn't
    // emit a reverse-clear sentinel; author removing a metric from
    // the list means "no override", not "actively reset to default").
    expect(option.series[0].itemStyle.color).toBe('#222');
  });

  // ---- Faceted lifecycle ----------------------------------------
  test('T30 — repeated enhancement on faceted options is idempotent', () => {
    const facet = () => ({ ...base() });
    let p1 = applyEnhancementsToECharts(facet(), {
      dhis2_fx_regression_type: 'linear',
    });
    let p2 = applyEnhancementsToECharts(facet(), {
      dhis2_fx_regression_type: 'linear',
    });
    // Re-render both panels.
    p1 = applyEnhancementsToECharts(p1, {
      dhis2_fx_regression_type: 'linear',
    });
    p2 = applyEnhancementsToECharts(p2, {
      dhis2_fx_regression_type: 'linear',
    });
    expect(
      p1.series.filter(
        (s: any) => s[DERIVED_KIND_MARKER] === 'regression_linear',
      ),
    ).toHaveLength(1);
    expect(
      p2.series.filter(
        (s: any) => s[DERIVED_KIND_MARKER] === 'regression_linear',
      ),
    ).toHaveLength(1);
  });
});
