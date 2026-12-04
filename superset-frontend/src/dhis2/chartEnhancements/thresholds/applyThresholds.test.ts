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
 * OA-44 — KPI / Gauge / Bullet threshold renderers.
 */

import {
  applyThresholdsToECharts,
  buildGaugeAxisSegments,
  resolveBigNumberColor,
} from './applyThresholds';
import { readThresholdSpec, THRESHOLD_FORM_KEYS } from './thresholds';

// -- Fixtures --------------------------------------------------------

const KPI_FD = {
  [THRESHOLD_FORM_KEYS.mode]: 'point_coloring',
  [THRESHOLD_FORM_KEYS.thresholds]: [
    { id: 'low', value: 60, color: '#ff0' },
    { id: 'high', value: 80, color: '#f00' },
  ],
  [THRESHOLD_FORM_KEYS.fallbackColor]: '#eee',
};

const GAUGE_FD = {
  [THRESHOLD_FORM_KEYS.mode]: 'bands',
  [THRESHOLD_FORM_KEYS.thresholds]: [
    { id: 'low', value: 30, color: '#0f0' },
    { id: 'mid', value: 60, color: '#ff0' },
    { id: 'high', value: 80, color: '#f00' },
  ],
};

function gaugeOption(min = 0, max = 100): any {
  return {
    series: [{ type: 'gauge', min, max }],
  };
}

function bulletOption(): any {
  return {
    xAxis: { type: 'value' },
    yAxis: { type: 'category', data: ['A'] },
    series: [{ id: 's', name: 's', type: 'bar', data: [[75, 0]] }],
  };
}

// --------------------------------------------------------------------
// resolveBigNumberColor
// --------------------------------------------------------------------

describe('resolveBigNumberColor (OA-44)', () => {
  test('mode=off → undefined', () => {
    expect(resolveBigNumberColor({}, 75)).toBeUndefined();
  });

  test('value=75 with {60:yellow, 80:red} → yellow (T27 anchor)', () => {
    expect(resolveBigNumberColor(KPI_FD, 75)).toBe('#ff0');
  });

  test('value=85 with {60:yellow, 80:red} → red (T27 anchor)', () => {
    expect(resolveBigNumberColor(KPI_FD, 85)).toBe('#f00');
  });

  test('value=55 below lowest → fallbackColor', () => {
    expect(resolveBigNumberColor(KPI_FD, 55)).toBe('#eee');
  });

  test('value=55 below lowest with no fallback → undefined', () => {
    const fd = {
      [THRESHOLD_FORM_KEYS.mode]: 'point_coloring',
      [THRESHOLD_FORM_KEYS.thresholds]: [
        { id: 'low', value: 60, color: '#ff0' },
      ],
    };
    expect(resolveBigNumberColor(fd, 55)).toBeUndefined();
  });

  test('non-finite value → undefined', () => {
    expect(resolveBigNumberColor(KPI_FD, NaN)).toBeUndefined();
    expect(resolveBigNumberColor(KPI_FD, 'not a number')).toBeUndefined();
    expect(resolveBigNumberColor(KPI_FD, null)).toBeUndefined();
  });

  test('value exactly at threshold boundary → that band (>= default)', () => {
    expect(resolveBigNumberColor(KPI_FD, 80)).toBe('#f00');
    expect(resolveBigNumberColor(KPI_FD, 60)).toBe('#ff0');
  });
});

// --------------------------------------------------------------------
// buildGaugeAxisSegments
// --------------------------------------------------------------------

describe('buildGaugeAxisSegments (OA-44)', () => {
  const spec = readThresholdSpec(GAUGE_FD);

  test('mode=off → []', () => {
    const offSpec = readThresholdSpec({});
    expect(buildGaugeAxisSegments(offSpec, 0, 100)).toEqual([]);
  });

  test('min >= max → []', () => {
    expect(buildGaugeAxisSegments(spec, 100, 0)).toEqual([]);
    expect(buildGaugeAxisSegments(spec, 50, 50)).toEqual([]);
  });

  test('3 thresholds across 0..100 → 3 segments ending at 1', () => {
    const segs = buildGaugeAxisSegments(spec, 0, 100);
    // Expected segments (lower-colour per band, ending at NEXT threshold):
    //   [0.60, '#0f0']  (30→60)
    //   [0.80, '#ff0']  (60→80)
    //   [1.00, '#f00']  (80→100)
    expect(segs).toEqual([
      [0.6, '#0f0'],
      [0.8, '#ff0'],
      [1, '#f00'],
    ]);
  });

  test('thresholds below min clip to 0 and are elided', () => {
    const segs = buildGaugeAxisSegments(spec, 50, 100);
    // low@30 is below min → collapses; mid@60 and high@80 remain.
    expect(segs[0][0]).toBeGreaterThan(0);
    expect(segs[segs.length - 1][0]).toBe(1);
  });

  test('thresholds above max clip to 1', () => {
    const segs = buildGaugeAxisSegments(spec, 0, 50);
    // mid@60 and high@80 are above max → clip to 1.
    expect(segs[segs.length - 1][0]).toBe(1);
  });

  test('fallback colour installs a leading segment', () => {
    const fallback = readThresholdSpec({
      ...GAUGE_FD,
      [THRESHOLD_FORM_KEYS.fallbackColor]: '#ccc',
    });
    const segs = buildGaugeAxisSegments(fallback, 0, 100);
    expect(segs[0]).toEqual([0.3, '#ccc']);
    // Then low@30→60 band, etc.
    expect(segs[segs.length - 1][0]).toBe(1);
  });
});

// --------------------------------------------------------------------
// applyThresholdsToECharts
// --------------------------------------------------------------------

describe('applyThresholdsToECharts — gauge', () => {
  test('mode=off → no mutation (identity for series array)', () => {
    const opt = gaugeOption();
    const before = opt.series[0];
    applyThresholdsToECharts(opt, {});
    expect(opt.series[0]).toBe(before);
  });

  test('bands mode patches axisLine.lineStyle.color with segments (T27 anchor)', () => {
    const opt = gaugeOption();
    applyThresholdsToECharts(opt, GAUGE_FD);
    const color = opt.series[0].axisLine.lineStyle.color;
    expect(Array.isArray(color)).toBe(true);
    expect(color).toHaveLength(3);
    expect(color[color.length - 1][0]).toBe(1);
  });

  test('preserves existing axisLine options (roundCap etc.)', () => {
    const opt = {
      series: [
        {
          type: 'gauge',
          min: 0,
          max: 100,
          axisLine: { roundCap: true, lineStyle: { width: 20 } },
        },
      ],
    };
    applyThresholdsToECharts(opt, GAUGE_FD);
    expect(opt.series[0].axisLine.roundCap).toBe(true);
    expect(opt.series[0].axisLine.lineStyle.width).toBe(20);
    expect(Array.isArray(opt.series[0].axisLine.lineStyle.color)).toBe(true);
  });

  test('stamps idempotency marker', () => {
    const opt = gaugeOption();
    applyThresholdsToECharts(opt, GAUGE_FD);
    expect(opt.series[0].__dhis2ThresholdApplied).toBe('bands');
  });

  test('applying twice yields identical segments', () => {
    const opt1 = gaugeOption();
    const opt2 = gaugeOption();
    applyThresholdsToECharts(opt1, GAUGE_FD);
    applyThresholdsToECharts(opt1, GAUGE_FD);
    applyThresholdsToECharts(opt2, GAUGE_FD);
    expect(opt1.series[0].axisLine.lineStyle.color).toEqual(
      opt2.series[0].axisLine.lineStyle.color,
    );
  });

  test('non-gauge series are left untouched', () => {
    const opt = {
      series: [
        { type: 'gauge', min: 0, max: 100 },
        { type: 'line', data: [[0, 10]] },
      ],
    };
    const lineBefore = opt.series[1];
    applyThresholdsToECharts(opt, GAUGE_FD);
    expect(opt.series[1]).toBe(lineBefore);
  });
});

describe('applyThresholdsToECharts — bullet (bar with bands)', () => {
  test('bands mode adds markLine entries stamped with __dhis2_threshold__', () => {
    const opt = bulletOption();
    applyThresholdsToECharts(opt, GAUGE_FD);
    const data = opt.series[0].markLine?.data ?? [];
    expect(data).toHaveLength(3);
    expect(data.every((d: any) => d.__dhis2_threshold__)).toBe(true);
  });

  test('line_only mode also adds markLines', () => {
    const opt = bulletOption();
    applyThresholdsToECharts(opt, {
      ...GAUGE_FD,
      [THRESHOLD_FORM_KEYS.mode]: 'line_only',
    });
    expect(opt.series[0].markLine.data).toHaveLength(3);
  });

  test('point_coloring mode leaves bar markLine alone (no band drawing)', () => {
    const opt = bulletOption();
    applyThresholdsToECharts(opt, {
      ...GAUGE_FD,
      [THRESHOLD_FORM_KEYS.mode]: 'point_coloring',
    });
    expect(opt.series[0].markLine).toBeUndefined();
  });

  test('re-applying strips old threshold markLines before appending new', () => {
    const opt = bulletOption();
    applyThresholdsToECharts(opt, GAUGE_FD);
    applyThresholdsToECharts(opt, GAUGE_FD);
    // Still 3 entries, not 6.
    expect(opt.series[0].markLine.data).toHaveLength(3);
  });

  test('threshold markLines coexist with existing non-threshold markLines', () => {
    const opt = {
      xAxis: { type: 'value' },
      yAxis: { type: 'category', data: ['A'] },
      series: [
        {
          id: 's',
          type: 'bar',
          data: [[75, 0]],
          markLine: { data: [{ name: 'existing', xAxis: 42 }] },
        },
      ],
    };
    applyThresholdsToECharts(opt, GAUGE_FD);
    const data = opt.series[0].markLine.data;
    expect(data).toHaveLength(4);
    expect(data.find((d: any) => d.name === 'existing')).toBeDefined();
  });
});

describe('applyThresholdsToECharts — defensive paths', () => {
  test('null option → no-op', () => {
    expect(() => applyThresholdsToECharts(null as any, GAUGE_FD)).not.toThrow();
  });

  test('empty thresholds list → no-op', () => {
    const opt = gaugeOption();
    const before = opt.series[0];
    applyThresholdsToECharts(opt, {
      [THRESHOLD_FORM_KEYS.mode]: 'bands',
      [THRESHOLD_FORM_KEYS.thresholds]: [],
    });
    expect(opt.series[0]).toBe(before);
  });

  test('non-array series → no-op', () => {
    const opt = { series: undefined };
    expect(() => applyThresholdsToECharts(opt as any, GAUGE_FD)).not.toThrow();
  });
});
