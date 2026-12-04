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
 * OA-44 + OA-45 — threshold renderers.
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

  test('non-gauge series are left untouched when not a known type', () => {
    const opt = {
      series: [
        { type: 'gauge', min: 0, max: 100 },
        { type: 'boxplot', data: [[0, 10]] },
      ],
    };
    const otherBefore = opt.series[1];
    applyThresholdsToECharts(opt, GAUGE_FD);
    expect(opt.series[1]).toBe(otherBefore);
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

// --------------------------------------------------------------------
// OA-45 — cartesian (bar / line / scatter)
// --------------------------------------------------------------------

const CART_FD_BANDS = GAUGE_FD;
const CART_FD_POINT = {
  [THRESHOLD_FORM_KEYS.mode]: 'point_coloring',
  [THRESHOLD_FORM_KEYS.thresholds]: [
    { id: 'low', value: 30, color: '#0f0' },
    { id: 'mid', value: 60, color: '#ff0' },
    { id: 'high', value: 80, color: '#f00' },
  ],
};

function verticalBar(): any {
  return {
    xAxis: { type: 'category', data: ['a', 'b', 'c'] },
    yAxis: { type: 'value' },
    series: [
      {
        id: 's',
        type: 'bar',
        data: [['a', 20], ['b', 50], ['c', 90]],
      },
    ],
  };
}

function horizontalBar(): any {
  return {
    xAxis: { type: 'value' },
    yAxis: { type: 'category', data: ['a', 'b', 'c'] },
    series: [
      {
        id: 's',
        type: 'bar',
        data: [[20, 'a'], [50, 'b'], [90, 'c']],
      },
    ],
  };
}

function lineChart(): any {
  return {
    xAxis: { type: 'category', data: ['a', 'b', 'c'] },
    yAxis: { type: 'value' },
    series: [
      { id: 's', type: 'line', data: [['a', 15], ['b', 65], ['c', 95]] },
    ],
  };
}

function scatterChart(): any {
  return {
    xAxis: { type: 'value' },
    yAxis: { type: 'value' },
    series: [
      { id: 's', type: 'scatter', data: [[1, 15], [2, 65], [3, 95]] },
    ],
  };
}

describe('applyThresholdsToECharts — cartesian (OA-45)', () => {
  test('vertical bar bands → markLines on yAxis (orientation-aware)', () => {
    const opt = verticalBar();
    applyThresholdsToECharts(opt, CART_FD_BANDS);
    const data = opt.series[0].markLine.data;
    expect(data).toHaveLength(3);
    for (const entry of data) {
      expect(entry.yAxis).toBeDefined();
      expect(entry.xAxis).toBeUndefined();
      expect(entry.__dhis2DerivedKind).toBe('threshold');
      expect(entry.__dhis2_threshold__).toBeDefined();
    }
  });

  test('horizontal bar with LOG xAxis still routes markLines to xAxis (applyLogAxis runs first)', () => {
    const opt = {
      xAxis: { type: 'log' },
      yAxis: { type: 'category', data: ['a', 'b', 'c'] },
      series: [{ id: 's', type: 'bar', data: [[20, 'a'], [50, 'b'], [90, 'c']] }],
    };
    applyThresholdsToECharts(opt, CART_FD_BANDS);
    const data = opt.series[0].markLine.data;
    expect(data).toHaveLength(3);
    for (const entry of data) {
      expect(entry.xAxis).toBeDefined();
      expect(entry.yAxis).toBeUndefined();
    }
  });

  test('horizontal bar bands → markLines on xAxis', () => {
    const opt = horizontalBar();
    applyThresholdsToECharts(opt, CART_FD_BANDS);
    const data = opt.series[0].markLine.data;
    for (const entry of data) {
      expect(entry.xAxis).toBeDefined();
      expect(entry.yAxis).toBeUndefined();
    }
  });

  test('line chart bands → markLines on value axis', () => {
    const opt = lineChart();
    applyThresholdsToECharts(opt, CART_FD_BANDS);
    expect(opt.series[0].markLine.data).toHaveLength(3);
  });

  test('scatter chart bands → markLines added', () => {
    const opt = scatterChart();
    applyThresholdsToECharts(opt, CART_FD_BANDS);
    expect(opt.series[0].markLine.data).toHaveLength(3);
  });

  test('point_coloring on vertical bar → per-datum itemStyle.color', () => {
    const opt = verticalBar();
    applyThresholdsToECharts(opt, CART_FD_POINT);
    const data = opt.series[0].data;
    // value=20 → no band (below lowest, no fallback) → stays plain tuple
    expect(Array.isArray(data[0])).toBe(true);
    // value=50 → low band '#0f0'
    expect(data[1].itemStyle.color).toBe('#0f0');
    // value=90 → high band '#f00'
    expect(data[2].itemStyle.color).toBe('#f00');
  });

  test('point_coloring on horizontal bar reads obs from datum[0]', () => {
    const opt = horizontalBar();
    applyThresholdsToECharts(opt, CART_FD_POINT);
    const data = opt.series[0].data;
    expect(data[1].itemStyle.color).toBe('#0f0'); // 50 → low
    expect(data[2].itemStyle.color).toBe('#f00'); // 90 → high
  });

  test('point_coloring with fallback paints below-lowest values', () => {
    const opt = verticalBar();
    applyThresholdsToECharts(opt, {
      ...CART_FD_POINT,
      [THRESHOLD_FORM_KEYS.fallbackColor]: '#ccc',
    });
    expect(opt.series[0].data[0].itemStyle.color).toBe('#ccc');
  });

  test('derived overlays (regression / cumulative) are skipped', () => {
    const opt = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        {
          id: 'trend',
          type: 'line',
          data: [[0, 10], [1, 80]],
          __dhis2DerivedKind: 'regression_linear',
        },
      ],
    };
    const before = opt.series[0];
    applyThresholdsToECharts(opt, CART_FD_POINT);
    expect(opt.series[0]).toBe(before);
  });

  test('bands + line_only parity — both add markLines; point_coloring omits them', () => {
    const bands = verticalBar();
    const lineOnly = verticalBar();
    const pointColoring = verticalBar();
    applyThresholdsToECharts(bands, CART_FD_BANDS);
    applyThresholdsToECharts(lineOnly, {
      ...CART_FD_BANDS,
      [THRESHOLD_FORM_KEYS.mode]: 'line_only',
    });
    applyThresholdsToECharts(pointColoring, CART_FD_POINT);
    expect(bands.series[0].markLine.data).toHaveLength(3);
    expect(lineOnly.series[0].markLine.data).toHaveLength(3);
    expect(pointColoring.series[0].markLine).toBeUndefined();
  });

  test('re-apply strips old threshold markLines before appending new', () => {
    const opt = verticalBar();
    applyThresholdsToECharts(opt, CART_FD_BANDS);
    applyThresholdsToECharts(opt, CART_FD_BANDS);
    expect(opt.series[0].markLine.data).toHaveLength(3);
  });
});

// --------------------------------------------------------------------
// OA-45 — pie / funnel / treemap / sunburst
// --------------------------------------------------------------------

const PIE_FD = {
  [THRESHOLD_FORM_KEYS.mode]: 'point_coloring',
  [THRESHOLD_FORM_KEYS.thresholds]: [
    { id: 'low', value: 100, color: '#0f0' },
    { id: 'mid', value: 500, color: '#ff0' },
    { id: 'high', value: 1000, color: '#f00' },
  ],
};

describe('applyThresholdsToECharts — pie / funnel (OA-45)', () => {
  test('pie slices get per-slice itemStyle.color by band', () => {
    const opt = {
      series: [
        {
          type: 'pie',
          data: [
            { name: 'a', value: 50 },
            { name: 'b', value: 300 },
            { name: 'c', value: 1200 },
          ],
        },
      ],
    };
    applyThresholdsToECharts(opt, PIE_FD);
    const data = opt.series[0].data;
    // 50 → below low, no fallback → unchanged
    expect(data[0].itemStyle).toBeUndefined();
    // 300 → low band
    expect(data[1].itemStyle.color).toBe('#0f0');
    // 1200 → high band
    expect(data[2].itemStyle.color).toBe('#f00');
  });

  test('pie with scalar data entries normalizes to object + colour', () => {
    const opt = {
      series: [{ type: 'pie', data: [300, 1200] }],
    };
    applyThresholdsToECharts(opt, PIE_FD);
    expect(opt.series[0].data[0].value).toBe(300);
    expect(opt.series[0].data[0].itemStyle.color).toBe('#0f0');
    expect(opt.series[0].data[1].itemStyle.color).toBe('#f00');
  });

  test('funnel works same as pie', () => {
    const opt = {
      series: [{ type: 'funnel', data: [{ name: 'a', value: 300 }] }],
    };
    applyThresholdsToECharts(opt, PIE_FD);
    expect(opt.series[0].data[0].itemStyle.color).toBe('#0f0');
  });

  test('line_only mode leaves pie untouched (bands/point only)', () => {
    const opt = {
      series: [{ type: 'pie', data: [{ name: 'a', value: 300 }] }],
    };
    applyThresholdsToECharts(opt, {
      ...PIE_FD,
      [THRESHOLD_FORM_KEYS.mode]: 'line_only',
    });
    expect(opt.series[0].data[0].itemStyle).toBeUndefined();
  });

  test('pie preserves original itemStyle under cache flag', () => {
    const opt = {
      series: [
        {
          type: 'pie',
          data: [{ name: 'a', value: 300, itemStyle: { color: '#aaa' } }],
        },
      ],
    };
    applyThresholdsToECharts(opt, PIE_FD);
    expect(opt.series[0].data[0].__dhis2ThresholdOriginalColor).toBe('#aaa');
    expect(opt.series[0].data[0].itemStyle.color).toBe('#0f0');
  });
});

describe('applyThresholdsToECharts — treemap / sunburst (OA-45)', () => {
  test('treemap colours every leaf by value', () => {
    const opt = {
      series: [
        {
          type: 'treemap',
          data: [
            {
              name: 'parent',
              value: 1500,
              children: [
                { name: 'c1', value: 50 },
                { name: 'c2', value: 400 },
                { name: 'c3', value: 1200 },
              ],
            },
          ],
        },
      ],
    };
    applyThresholdsToECharts(opt, PIE_FD);
    const kids = opt.series[0].data[0].children;
    expect(kids[1].itemStyle.color).toBe('#0f0');
    expect(kids[2].itemStyle.color).toBe('#f00');
    // Parent itself has value 1500 → high band.
    expect(opt.series[0].data[0].itemStyle.color).toBe('#f00');
  });

  test('sunburst traverses nested children recursively', () => {
    const opt = {
      series: [
        {
          type: 'sunburst',
          data: [
            {
              name: 'root',
              children: [
                {
                  name: 'level1',
                  value: 400,
                  children: [{ name: 'leaf', value: 1200 }],
                },
              ],
            },
          ],
        },
      ],
    };
    applyThresholdsToECharts(opt, PIE_FD);
    const level1 = opt.series[0].data[0].children[0];
    const leaf = level1.children[0];
    expect(level1.itemStyle.color).toBe('#0f0');
    expect(leaf.itemStyle.color).toBe('#f00');
  });
});

// --------------------------------------------------------------------
// OA-45 — heatmap visualMap override
// --------------------------------------------------------------------

describe('applyThresholdsToECharts — heatmap (OA-45)', () => {
  const HEAT_FD = {
    [THRESHOLD_FORM_KEYS.mode]: 'bands',
    [THRESHOLD_FORM_KEYS.thresholds]: [
      { id: 'low', value: 50, color: '#fee' },
      { id: 'high', value: 80, color: '#fcc' },
    ],
  };

  test('bands mode replaces visualMap with piecewise pieces', () => {
    const opt = {
      visualMap: { type: 'continuous', min: 0, max: 100 },
      series: [{ type: 'heatmap', data: [] }],
    };
    applyThresholdsToECharts(opt, HEAT_FD);
    expect(opt.visualMap.type).toBe('piecewise');
    expect(opt.visualMap.pieces).toHaveLength(2);
    expect(opt.visualMap.pieces[0].color).toBe('#fee');
    expect(opt.visualMap.pieces[1].color).toBe('#fcc');
    // Original visualMap preserved for restore.
    expect(opt.__dhis2OriginalVisualMap.type).toBe('continuous');
  });

  test('point_coloring mode leaves heatmap visualMap alone', () => {
    const opt = {
      visualMap: { type: 'continuous', min: 0, max: 100 },
      series: [{ type: 'heatmap', data: [] }],
    };
    const before = opt.visualMap;
    applyThresholdsToECharts(opt, {
      ...HEAT_FD,
      [THRESHOLD_FORM_KEYS.mode]: 'point_coloring',
    });
    expect(opt.visualMap).toBe(before);
  });

  test('fallbackColor prepends an lt piece', () => {
    const opt = {
      series: [{ type: 'heatmap', data: [] }],
    };
    applyThresholdsToECharts(opt, {
      ...HEAT_FD,
      [THRESHOLD_FORM_KEYS.fallbackColor]: '#eef',
    });
    expect(opt.visualMap.pieces).toHaveLength(3);
    expect(opt.visualMap.pieces[0].lt).toBe(50);
    expect(opt.visualMap.pieces[0].color).toBe('#eef');
  });

  test('operator > emits gt piece; default emits gte', () => {
    const opt = {
      series: [{ type: 'heatmap', data: [] }],
    };
    applyThresholdsToECharts(opt, {
      [THRESHOLD_FORM_KEYS.mode]: 'bands',
      [THRESHOLD_FORM_KEYS.thresholds]: [
        { id: 'strict', value: 50, color: '#fee', operator: '>' },
      ],
    });
    expect(opt.visualMap.pieces[0].gt).toBe(50);
    expect(opt.visualMap.pieces[0].gte).toBeUndefined();
  });

  test('no heatmap in series → visualMap untouched', () => {
    const opt = {
      visualMap: { type: 'continuous' },
      series: [{ type: 'bar', data: [] }],
    };
    const before = opt.visualMap;
    applyThresholdsToECharts(opt, HEAT_FD);
    expect(opt.visualMap).toBe(before);
  });
});

// --------------------------------------------------------------------
// OA-45 — map choropleth / bubble
// --------------------------------------------------------------------

describe('applyThresholdsToECharts — map (OA-45)', () => {
  test('country_map-style series:map gets visualMap pieces', () => {
    const opt = {
      series: [{ type: 'map', data: [] }],
    };
    applyThresholdsToECharts(opt, {
      [THRESHOLD_FORM_KEYS.mode]: 'point_coloring',
      [THRESHOLD_FORM_KEYS.thresholds]: [
        { id: 'a', value: 10, color: '#aaa' },
      ],
    });
    expect(opt.visualMap.type).toBe('piecewise');
    expect(opt.visualMap.pieces[0].color).toBe('#aaa');
  });

  test('bubble map (effectScatter) also gets visualMap pieces', () => {
    const opt = {
      series: [{ type: 'effectScatter', data: [] }],
    };
    applyThresholdsToECharts(opt, {
      [THRESHOLD_FORM_KEYS.mode]: 'bands',
      [THRESHOLD_FORM_KEYS.thresholds]: [
        { id: 'a', value: 10, color: '#aaa' },
      ],
    });
    expect(opt.visualMap.pieces).toHaveLength(1);
  });
});
