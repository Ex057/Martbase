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
 * OA-47 — Threshold lifecycle + interactions.
 *
 * Covers the four plan contracts:
 *   1. Save/reload preserves threshold IDs.
 *   2. Dashboard cross-filter still works on threshold-coloured data.
 *   3. CSV export carries NO synthetic threshold columns.
 *   4. Removing all thresholds reverts to baseline.
 */

import { applyThresholdsToECharts } from './applyThresholds';
import { readThresholdSpec, THRESHOLD_FORM_KEYS } from './thresholds';

const THREE_THRESHOLDS = [
  { id: 'low', value: 30, color: '#0f0' },
  { id: 'mid', value: 60, color: '#ff0' },
  { id: 'high', value: 80, color: '#f00' },
];

// --------------------------------------------------------------------
// 1 — Save / reload ID preservation.
// --------------------------------------------------------------------

describe('OA-47 — save / reload preserves threshold IDs', () => {
  test('3 thresholds survive JSON round-trip with IDs intact', () => {
    const authored = {
      [THRESHOLD_FORM_KEYS.mode]: 'bands',
      [THRESHOLD_FORM_KEYS.thresholds]: THREE_THRESHOLDS,
    };
    // Simulate save: form_data is serialized when written to Superset's
    // slice table and read back on reload.
    const serialized = JSON.stringify(authored);
    const reloaded = JSON.parse(serialized);
    const spec = readThresholdSpec(reloaded);
    expect(spec.thresholds).toHaveLength(3);
    expect(spec.thresholds.map(t => t.id)).toEqual(['low', 'mid', 'high']);
  });

  test('IDs survive even when thresholds authored as JSON STRING (UI form)', () => {
    const fd = {
      [THRESHOLD_FORM_KEYS.mode]: 'bands',
      [THRESHOLD_FORM_KEYS.thresholds]: JSON.stringify(THREE_THRESHOLDS),
    };
    const spec = readThresholdSpec(fd);
    expect(spec.thresholds.map(t => t.id)).toEqual(['low', 'mid', 'high']);
  });

  test('reorder in-place preserves IDs (sort ascending by value)', () => {
    const scrambled = [
      { id: 'high', value: 80, color: '#f00' },
      { id: 'low', value: 30, color: '#0f0' },
      { id: 'mid', value: 60, color: '#ff0' },
    ];
    const spec = readThresholdSpec({
      [THRESHOLD_FORM_KEYS.thresholds]: scrambled,
    });
    expect(spec.thresholds.map(t => t.id)).toEqual(['low', 'mid', 'high']);
  });

  test('duplicate IDs across edits — first wins, second dropped', () => {
    const dup = [
      { id: 'a', value: 30, color: '#0f0' },
      { id: 'a', value: 60, color: '#ff0' },
    ];
    const spec = readThresholdSpec({
      [THRESHOLD_FORM_KEYS.thresholds]: dup,
    });
    expect(spec.thresholds).toHaveLength(1);
    expect(spec.thresholds[0].id).toBe('a');
    expect(spec.thresholds[0].value).toBe(30);
  });
});

// --------------------------------------------------------------------
// 2 — Dashboard cross-filter compatibility.
// --------------------------------------------------------------------

describe('OA-47 — cross-filter compatibility', () => {
  test('threshold-coloured pie slices keep name + value for click handlers', () => {
    const opt = {
      series: [
        {
          type: 'pie',
          data: [
            { name: 'Kampala', value: 50 },
            { name: 'Gulu', value: 90 },
          ],
        },
      ],
    };
    applyThresholdsToECharts(opt, {
      [THRESHOLD_FORM_KEYS.mode]: 'point_coloring',
      [THRESHOLD_FORM_KEYS.thresholds]: [
        { id: 'high', value: 80, color: '#f00' },
      ],
    });
    // Original name + value survive — cross-filter emitter still picks them up.
    expect(opt.series[0].data[0].name).toBe('Kampala');
    expect(opt.series[0].data[0].value).toBe(50);
    expect(opt.series[0].data[1].name).toBe('Gulu');
    expect(opt.series[0].data[1].value).toBe(90);
  });

  test('threshold-coloured cartesian series keeps series id for legend / cross-filter', () => {
    const opt = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        { id: 'enrollment', name: 'Enrollment', type: 'bar', data: [['a', 90]] },
      ],
    };
    applyThresholdsToECharts(opt, {
      [THRESHOLD_FORM_KEYS.mode]: 'point_coloring',
      [THRESHOLD_FORM_KEYS.thresholds]: [
        { id: 'high', value: 80, color: '#f00' },
      ],
    });
    expect(opt.series[0].id).toBe('enrollment');
    expect(opt.series[0].name).toBe('Enrollment');
  });

  test('markLines do NOT get a series id — they live under markLine.data', () => {
    // A threshold markLine must NOT register as a filterable series.
    const opt = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [{ id: 's', type: 'bar', data: [['a', 90]] }],
    };
    applyThresholdsToECharts(opt, {
      [THRESHOLD_FORM_KEYS.mode]: 'bands',
      [THRESHOLD_FORM_KEYS.thresholds]: THREE_THRESHOLDS,
    });
    expect(opt.series).toHaveLength(1);
    expect(opt.series[0].id).toBe('s');
    expect(Array.isArray(opt.series[0].markLine.data)).toBe(true);
  });
});

// --------------------------------------------------------------------
// 3 — CSV export shape: no synthetic threshold columns.
// --------------------------------------------------------------------

describe('OA-47 — CSV export carries NO threshold columns', () => {
  test('pie data entries carry only {name, value, itemStyle, cache} — no __threshold__ column', () => {
    const opt = {
      series: [
        {
          type: 'pie',
          data: [
            { name: 'A', value: 50 },
            { name: 'B', value: 90 },
          ],
        },
      ],
    };
    applyThresholdsToECharts(opt, {
      [THRESHOLD_FORM_KEYS.mode]: 'point_coloring',
      [THRESHOLD_FORM_KEYS.thresholds]: THREE_THRESHOLDS,
    });
    for (const entry of opt.series[0].data) {
      const keys = Object.keys(entry);
      // No sentinel ever bleeds into CSV-queryable fields.
      expect(keys).not.toContain('__dhis2_threshold__');
      expect(keys).not.toContain('__threshold__');
      expect(keys).not.toContain('derivedKind');
    }
  });

  test('cartesian data arrays do NOT grow extra columns — threshold colour only decorates itemStyle', () => {
    const opt = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        {
          id: 's',
          type: 'bar',
          data: [['a', 50], ['b', 90]],
        },
      ],
    };
    applyThresholdsToECharts(opt, {
      [THRESHOLD_FORM_KEYS.mode]: 'point_coloring',
      [THRESHOLD_FORM_KEYS.thresholds]: THREE_THRESHOLDS,
    });
    for (const entry of opt.series[0].data) {
      if (Array.isArray(entry)) {
        expect(entry.length).toBeLessThanOrEqual(2);
        continue;
      }
      // Normalized object form — value still at `.value`, plus itemStyle only.
      const keys = Object.keys(entry).sort();
      expect(keys).toEqual(['itemStyle', 'value']);
    }
  });

  test('threshold markLines carry the sentinel ONLY inside markLine.data — not as sibling of series data', () => {
    const opt = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [{ id: 's', type: 'bar', data: [['a', 50]] }],
    };
    applyThresholdsToECharts(opt, {
      [THRESHOLD_FORM_KEYS.mode]: 'bands',
      [THRESHOLD_FORM_KEYS.thresholds]: THREE_THRESHOLDS,
    });
    for (const entry of opt.series[0].data) {
      if (Array.isArray(entry)) continue;
      expect(entry).not.toHaveProperty('__dhis2_threshold__');
    }
    for (const line of opt.series[0].markLine.data) {
      expect(line.__dhis2_threshold__).toBeDefined();
    }
  });
});

// --------------------------------------------------------------------
// 4 — Remove-all → baseline restoration.
// --------------------------------------------------------------------

describe('OA-47 — remove-all reverts to baseline', () => {
  test('gauge: apply then clear → axisLine.lineStyle.color restored from cache', () => {
    const originalColor = [[0.3, '#eee'], [1, '#999']];
    const opt = {
      series: [
        {
          type: 'gauge',
          min: 0,
          max: 100,
          axisLine: { lineStyle: { color: originalColor, width: 20 } },
        },
      ],
    };
    applyThresholdsToECharts(opt, {
      [THRESHOLD_FORM_KEYS.mode]: 'bands',
      [THRESHOLD_FORM_KEYS.thresholds]: THREE_THRESHOLDS,
    });
    // Mid-cycle: coloured segments installed.
    expect(opt.series[0].axisLine.lineStyle.color).not.toBe(originalColor);
    // Author removes all thresholds (mode -> off, thresholds -> []).
    applyThresholdsToECharts(opt, {
      [THRESHOLD_FORM_KEYS.mode]: 'off',
      [THRESHOLD_FORM_KEYS.thresholds]: [],
    });
    expect(opt.series[0].axisLine.lineStyle.color).toEqual(originalColor);
    // Width preserved too.
    expect(opt.series[0].axisLine.lineStyle.width).toBe(20);
    // Sentinels wiped.
    expect(opt.series[0].__dhis2ThresholdApplied).toBeUndefined();
    expect(opt.series[0].__dhis2OriginalAxisLineColor).toBeUndefined();
  });

  test('cartesian markLines: apply then clear → threshold entries stripped', () => {
    const opt = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        {
          id: 's',
          type: 'bar',
          data: [['a', 50]],
          markLine: { data: [{ name: 'existing', xAxis: 42 }] },
        },
      ],
    };
    applyThresholdsToECharts(opt, {
      [THRESHOLD_FORM_KEYS.mode]: 'bands',
      [THRESHOLD_FORM_KEYS.thresholds]: THREE_THRESHOLDS,
    });
    expect(opt.series[0].markLine.data).toHaveLength(4);
    applyThresholdsToECharts(opt, {
      [THRESHOLD_FORM_KEYS.mode]: 'off',
      [THRESHOLD_FORM_KEYS.thresholds]: [],
    });
    // Author's existing markLine survives; threshold entries gone.
    expect(opt.series[0].markLine.data).toHaveLength(1);
    expect(opt.series[0].markLine.data[0].name).toBe('existing');
  });

  test('pie: apply then clear → itemStyle.color restored from cache', () => {
    const opt = {
      series: [
        {
          type: 'pie',
          data: [
            { name: 'A', value: 50, itemStyle: { color: '#aaa', opacity: 0.5 } },
          ],
        },
      ],
    };
    applyThresholdsToECharts(opt, {
      [THRESHOLD_FORM_KEYS.mode]: 'point_coloring',
      [THRESHOLD_FORM_KEYS.thresholds]: THREE_THRESHOLDS,
    });
    expect(opt.series[0].data[0].itemStyle.color).toBe('#0f0');
    applyThresholdsToECharts(opt, {
      [THRESHOLD_FORM_KEYS.mode]: 'off',
      [THRESHOLD_FORM_KEYS.thresholds]: [],
    });
    expect(opt.series[0].data[0].itemStyle.color).toBe('#aaa');
    expect(opt.series[0].data[0].itemStyle.opacity).toBe(0.5);
    expect(opt.series[0].data[0].__dhis2ThresholdOriginalColor).toBeUndefined();
  });

  test('pie: apply then clear removes itemStyle entirely when no original existed', () => {
    const opt = {
      series: [
        { type: 'pie', data: [{ name: 'A', value: 50 }] },
      ],
    };
    applyThresholdsToECharts(opt, {
      [THRESHOLD_FORM_KEYS.mode]: 'point_coloring',
      [THRESHOLD_FORM_KEYS.thresholds]: THREE_THRESHOLDS,
    });
    expect(opt.series[0].data[0].itemStyle.color).toBe('#0f0');
    applyThresholdsToECharts(opt, {
      [THRESHOLD_FORM_KEYS.mode]: 'off',
      [THRESHOLD_FORM_KEYS.thresholds]: [],
    });
    expect(opt.series[0].data[0].itemStyle).toBeUndefined();
  });

  test('heatmap: apply then clear → original visualMap restored', () => {
    const original = { type: 'continuous', min: 0, max: 100 };
    const opt = {
      visualMap: original,
      series: [{ type: 'heatmap', data: [] }],
    };
    applyThresholdsToECharts(opt, {
      [THRESHOLD_FORM_KEYS.mode]: 'bands',
      [THRESHOLD_FORM_KEYS.thresholds]: THREE_THRESHOLDS,
    });
    expect(opt.visualMap.type).toBe('piecewise');
    applyThresholdsToECharts(opt, {
      [THRESHOLD_FORM_KEYS.mode]: 'off',
      [THRESHOLD_FORM_KEYS.thresholds]: [],
    });
    expect(opt.visualMap).toEqual(original);
    expect(opt.__dhis2OriginalVisualMap).toBeUndefined();
  });

  test('heatmap without prior visualMap: apply then clear → visualMap dropped entirely', () => {
    const opt = { series: [{ type: 'heatmap', data: [] }] };
    applyThresholdsToECharts(opt, {
      [THRESHOLD_FORM_KEYS.mode]: 'bands',
      [THRESHOLD_FORM_KEYS.thresholds]: THREE_THRESHOLDS,
    });
    expect(opt.visualMap).toBeDefined();
    applyThresholdsToECharts(opt, {
      [THRESHOLD_FORM_KEYS.mode]: 'off',
      [THRESHOLD_FORM_KEYS.thresholds]: [],
    });
    expect(opt.visualMap).toBeUndefined();
  });

  test('UNSET keys stay a no-op — cleanup requires explicit author intent', () => {
    // A chart that happens to have a dashboard-authored visualMap must
    // not be clobbered when the author never touched the threshold
    // capability.
    const original = { type: 'continuous', min: 0, max: 100 };
    const opt = {
      visualMap: original,
      series: [{ type: 'heatmap', data: [] }],
    };
    applyThresholdsToECharts(opt, {}); // no threshold keys at all
    expect(opt.visualMap).toBe(original);
  });

  test('repeated apply-then-clear across 3 cycles stays stable (lifecycle idempotency)', () => {
    const originalColor = [[0.3, '#eee'], [1, '#999']];
    const gauge = (): any => ({
      series: [
        {
          type: 'gauge',
          min: 0,
          max: 100,
          axisLine: { lineStyle: { color: originalColor } },
        },
      ],
    });
    const opt = gauge();
    for (let cycle = 0; cycle < 3; cycle += 1) {
      applyThresholdsToECharts(opt, {
        [THRESHOLD_FORM_KEYS.mode]: 'bands',
        [THRESHOLD_FORM_KEYS.thresholds]: THREE_THRESHOLDS,
      });
      applyThresholdsToECharts(opt, {
        [THRESHOLD_FORM_KEYS.mode]: 'off',
        [THRESHOLD_FORM_KEYS.thresholds]: [],
      });
    }
    expect(opt.series[0].axisLine.lineStyle.color).toEqual(originalColor);
    expect(opt.series[0].__dhis2OriginalAxisLineColor).toBeUndefined();
  });
});
