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
 * OA-43 — Thresholds data model + schema.
 */

import {
  isValidColorString,
  readThresholdSpec,
  resolveThresholdForValue,
  THRESHOLD_FORM_KEYS,
} from './thresholds';
import { deriveCapabilities } from 'src/dhis2/chartCapability';

describe('isValidColorString (OA-43)', () => {
  test('accepts hex 3/6/8', () => {
    expect(isValidColorString('#fff')).toBe(true);
    expect(isValidColorString('#ffffff')).toBe(true);
    expect(isValidColorString('#ffffffff')).toBe(true);
  });
  test('accepts rgb/rgba/hsl/hsla', () => {
    expect(isValidColorString('rgb(0,0,0)')).toBe(true);
    expect(isValidColorString('rgba(0,0,0,0.5)')).toBe(true);
    expect(isValidColorString('hsl(120, 100%, 50%)')).toBe(true);
    expect(isValidColorString('hsla(120, 100%, 50%, 0.5)')).toBe(true);
  });
  test('accepts named colors', () => {
    expect(isValidColorString('red')).toBe(true);
    expect(isValidColorString('cornflowerblue')).toBe(true);
  });
  test('rejects empty, non-strings, malformed', () => {
    expect(isValidColorString('')).toBe(false);
    expect(isValidColorString('   ')).toBe(false);
    expect(isValidColorString(null)).toBe(false);
    expect(isValidColorString(42)).toBe(false);
    expect(isValidColorString('#zzz')).toBe(false);
    expect(isValidColorString('not a color')).toBe(false);
    expect(isValidColorString('nope@color')).toBe(false);
  });
});

describe('readThresholdSpec (OA-43) — defaults', () => {
  test('empty formData → mode=off, direction=higher_is_better, thresholds=[]', () => {
    const spec = readThresholdSpec({});
    expect(spec.mode).toBe('off');
    expect(spec.direction).toBe('higher_is_better');
    expect(spec.thresholds).toEqual([]);
    expect(spec.fallbackColor).toBeUndefined();
  });

  test('unknown mode / direction values collapse to defaults', () => {
    const spec = readThresholdSpec({
      [THRESHOLD_FORM_KEYS.mode]: 'bogus',
      [THRESHOLD_FORM_KEYS.direction]: 'nonsense',
    });
    expect(spec.mode).toBe('off');
    expect(spec.direction).toBe('higher_is_better');
  });

  test('mode accepts off / bands / line_only / point_coloring', () => {
    for (const mode of ['off', 'bands', 'line_only', 'point_coloring']) {
      const spec = readThresholdSpec({ [THRESHOLD_FORM_KEYS.mode]: mode });
      expect(spec.mode).toBe(mode);
    }
  });
});

describe('readThresholdSpec — parse + validate entries', () => {
  test('JSON string payload parses', () => {
    const spec = readThresholdSpec({
      [THRESHOLD_FORM_KEYS.mode]: 'bands',
      [THRESHOLD_FORM_KEYS.thresholds]: JSON.stringify([
        { id: 'r', value: 90, color: '#f00' },
        { id: 'y', value: 60, color: '#ff0' },
      ]),
    });
    expect(spec.thresholds).toHaveLength(2);
    // Sorted ascending by value.
    expect(spec.thresholds.map(t => t.id)).toEqual(['y', 'r']);
  });

  test('array payload accepted as-is', () => {
    const spec = readThresholdSpec({
      [THRESHOLD_FORM_KEYS.thresholds]: [
        { id: 'a', value: 50, color: '#aaa' },
      ],
    });
    expect(spec.thresholds).toHaveLength(1);
  });

  test('entries without valid color are dropped', () => {
    const spec = readThresholdSpec({
      [THRESHOLD_FORM_KEYS.thresholds]: [
        { id: 'a', value: 50, color: '#aaa' },
        { id: 'b', value: 60, color: '' }, // empty → reject
        { id: 'c', value: 70, color: null as any }, // null → reject
        { id: 'd', value: 80 }, // no color → reject
      ],
    });
    expect(spec.thresholds).toHaveLength(1);
    expect(spec.thresholds[0].id).toBe('a');
  });

  test('entries without a numeric value are dropped', () => {
    const spec = readThresholdSpec({
      [THRESHOLD_FORM_KEYS.thresholds]: [
        { id: 'a', value: 'bad', color: '#aaa' },
        { id: 'b', color: '#bbb' },
        { id: 'c', value: NaN, color: '#ccc' },
      ],
    });
    expect(spec.thresholds).toEqual([]);
  });

  test('operator defaults to >= and accepts > / =', () => {
    const spec = readThresholdSpec({
      [THRESHOLD_FORM_KEYS.thresholds]: [
        { id: 'a', value: 10, color: '#111', operator: '>=' },
        { id: 'b', value: 20, color: '#222', operator: '>' },
        { id: 'c', value: 30, color: '#333', operator: '=' },
        { id: 'd', value: 40, color: '#444', operator: 'bogus' },
      ],
    });
    expect(spec.thresholds.map(t => t.operator)).toEqual(['>=', '>', '=', '>=']);
  });

  test('duplicate ids — first occurrence wins', () => {
    const spec = readThresholdSpec({
      [THRESHOLD_FORM_KEYS.thresholds]: [
        { id: 'a', value: 10, color: '#111' },
        { id: 'a', value: 20, color: '#222' }, // dup id
        { id: 'b', value: 30, color: '#333' },
      ],
    });
    expect(spec.thresholds.map(t => t.id)).toEqual(['a', 'b']);
  });

  test('missing id gets a stable fallback id per index', () => {
    const spec = readThresholdSpec({
      [THRESHOLD_FORM_KEYS.thresholds]: [
        { value: 10, color: '#111' },
        { value: 20, color: '#222' },
      ],
    });
    expect(spec.thresholds.map(t => t.id)).toEqual([
      'threshold-0',
      'threshold-1',
    ]);
  });

  test('thresholds sorted strictly ascending by value', () => {
    const spec = readThresholdSpec({
      [THRESHOLD_FORM_KEYS.thresholds]: [
        { id: 'c', value: 90, color: '#ccc' },
        { id: 'a', value: 10, color: '#aaa' },
        { id: 'b', value: 50, color: '#bbb' },
      ],
    });
    expect(spec.thresholds.map(t => t.value)).toEqual([10, 50, 90]);
  });

  test('round-trip: serialize → read produces identical normalized spec', () => {
    const original = [
      { id: 'a', value: 10, color: '#aaa' },
      { id: 'b', value: 30, color: '#bbb', operator: '>', showLine: true },
    ];
    const spec = readThresholdSpec({
      [THRESHOLD_FORM_KEYS.thresholds]: JSON.stringify(original),
    });
    // All fields survived.
    expect(spec.thresholds[1]).toMatchObject({
      id: 'b',
      value: 30,
      color: '#bbb',
      operator: '>',
      showLine: true,
      derivedKind: 'threshold',
    });
  });

  test('fallbackColor accepts a valid color and rejects invalid', () => {
    expect(
      readThresholdSpec({
        [THRESHOLD_FORM_KEYS.fallbackColor]: '#eee',
      }).fallbackColor,
    ).toBe('#eee');
    expect(
      readThresholdSpec({
        [THRESHOLD_FORM_KEYS.fallbackColor]: '',
      }).fallbackColor,
    ).toBeUndefined();
  });

  test('dual snake + camel read', () => {
    const snake = readThresholdSpec({
      dhis2_fx_threshold_mode: 'bands',
      dhis2_fx_thresholds: [{ id: 'a', value: 10, color: '#aaa' }],
    });
    const camel = readThresholdSpec({
      dhis2FxThresholdMode: 'bands',
      dhis2FxThresholds: [{ id: 'a', value: 10, color: '#aaa' }],
    });
    expect(camel).toEqual(snake);
  });

  test('malformed JSON thresholds payload → empty list, no throw', () => {
    const spec = readThresholdSpec({
      [THRESHOLD_FORM_KEYS.thresholds]: 'not-json',
    });
    expect(spec.thresholds).toEqual([]);
  });
});

describe('resolveThresholdForValue (OA-43)', () => {
  const spec = readThresholdSpec({
    [THRESHOLD_FORM_KEYS.mode]: 'bands',
    [THRESHOLD_FORM_KEYS.thresholds]: [
      { id: 'low', value: 30, color: '#ff0' },
      { id: 'high', value: 80, color: '#f00' },
    ],
  });

  test('value below lowest threshold → undefined', () => {
    expect(resolveThresholdForValue(spec, 10)).toBeUndefined();
  });

  test('value at lowest threshold → low band', () => {
    expect(resolveThresholdForValue(spec, 30)?.id).toBe('low');
  });

  test('value between thresholds → lower band', () => {
    expect(resolveThresholdForValue(spec, 50)?.id).toBe('low');
  });

  test('value at upper threshold → high band', () => {
    expect(resolveThresholdForValue(spec, 80)?.id).toBe('high');
  });

  test('value above all thresholds → highest band', () => {
    expect(resolveThresholdForValue(spec, 200)?.id).toBe('high');
  });

  test("operator '>' excludes exact matches", () => {
    const strict = readThresholdSpec({
      [THRESHOLD_FORM_KEYS.thresholds]: [
        { id: 't', value: 50, color: '#111', operator: '>' },
      ],
    });
    expect(resolveThresholdForValue(strict, 50)).toBeUndefined();
    expect(resolveThresholdForValue(strict, 51)?.id).toBe('t');
  });

  test("operator '=' matches ONLY exact value", () => {
    const point = readThresholdSpec({
      [THRESHOLD_FORM_KEYS.thresholds]: [
        { id: 'p', value: 50, color: '#111', operator: '=' },
      ],
    });
    expect(resolveThresholdForValue(point, 50)?.id).toBe('p');
    expect(resolveThresholdForValue(point, 49)).toBeUndefined();
    expect(resolveThresholdForValue(point, 51)).toBeUndefined();
  });

  test('non-finite value → undefined', () => {
    expect(resolveThresholdForValue(spec, NaN)).toBeUndefined();
    expect(resolveThresholdForValue(spec, Infinity)).toBeUndefined();
  });
});

describe('supportsThresholds capability matrix (OA-43)', () => {
  // Spec-pinned subset: KPI point_coloring, Gauge bands, Pie
  // point_coloring, Heatmap bands, Box line_only, Table
  // point_coloring, Control Chart off, Filter off, Sankey off.
  const cases: Array<[string, string]> = [
    ['big_number', 'point_coloring'],
    ['big_number_total', 'point_coloring'],
    ['comparison_kpi', 'point_coloring'],
    ['summary', 'point_coloring'],
    ['gauge_chart', 'bands'],
    ['bullet', 'bands'],
    ['marquee_kpi', 'bands'],
    ['echarts_timeseries_bar', 'bands'],
    ['echarts_timeseries_line', 'bands'],
    ['echarts_area', 'bands'],
    ['mixed_timeseries', 'bands'],
    ['waterfall', 'bands'],
    ['echarts_timeseries_scatter', 'bands'],
    ['pie', 'point_coloring'],
    ['funnel', 'point_coloring'],
    ['treemap_v2', 'point_coloring'],
    ['sunburst_v2', 'point_coloring'],
    ['radar', 'bands'],
    ['box_plot', 'line_only'],
    ['histogram_v2', 'line_only'],
    ['violin_distribution', 'line_only'],
    ['heatmap_v2', 'bands'],
    ['cal_heatmap', 'bands'],
    ['table', 'point_coloring'],
    ['pivot_table_v2', 'point_coloring'],
    ['ag-grid-table', 'point_coloring'],
    ['dhis2_map', 'point_coloring'],
    ['country_map', 'point_coloring'],
    ['world_map', 'point_coloring'],
    ['age_sex_pyramid', 'point_coloring'],
    ['stock_status', 'point_coloring'],
    ['cohort_cascade', 'point_coloring'],
    ['ranked_variance', 'point_coloring'],
    ['control_chart', 'off'],
    ['echarts_sankey', 'off'],
    ['echarts_graph', 'off'],
    ['echarts_tree', 'off'],
    ['word_cloud', 'off'],
    ['handlebars', 'off'],
    ['filter_select', 'off'],
    ['something_totally_made_up', 'off'],
  ];
  for (const [vizType, expected] of cases) {
    test(`supportsThresholds[${vizType}] = '${expected}'`, () => {
      expect(deriveCapabilities(vizType).supportsThresholds).toBe(expected);
    });
  }
});
