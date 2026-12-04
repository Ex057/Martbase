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
 * OA-26 / FX-014 — explicit percentage denominators per chart
 * shape.  Pie keeps ECharts' built-in {d}; bar/line gets a
 * precomputed formatter that honours stacking.
 */

import { applyEnhancementsToECharts } from '../applyToECharts';
import {
  buildLabelFormatter,
  computePercentages,
} from './computePercents';

describe('computePercentages (OA-26 / FX-014)', () => {
  // ---- Stacked bar: slice / stack total ---------------------------
  test('T16 stacked bar — percent = slice / stack_total per category', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        {
          id: 'A',
          type: 'bar',
          stack: 'total',
          data: [[0, 30], [1, 40]],
        },
        {
          id: 'B',
          type: 'bar',
          stack: 'total',
          data: [[0, 70], [1, 60]],
        },
      ],
    };
    const pcts = computePercentages(option);
    // Cat 0: A=30, B=70 → total=100 → A=30%, B=70%
    expect(pcts.get('0:0')).toBeCloseTo(30);
    expect(pcts.get('1:0')).toBeCloseTo(70);
    // Cat 1: A=40, B=60 → total=100 → A=40%, B=60%
    expect(pcts.get('0:1')).toBeCloseTo(40);
    expect(pcts.get('1:1')).toBeCloseTo(60);
  });

  test('multiple stack groups are independent', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        { type: 'bar', stack: 's1', data: [[0, 25]] },
        { type: 'bar', stack: 's1', data: [[0, 75]] },
        { type: 'bar', stack: 's2', data: [[0, 10]] },
        { type: 'bar', stack: 's2', data: [[0, 40]] },
      ],
    };
    const pcts = computePercentages(option);
    expect(pcts.get('0:0')).toBeCloseTo(25);
    expect(pcts.get('1:0')).toBeCloseTo(75);
    expect(pcts.get('2:0')).toBeCloseTo(20);
    expect(pcts.get('3:0')).toBeCloseTo(80);
  });

  // ---- Non-stacked: series total ---------------------------------
  test('non-stacked bar — percent = obs / series total', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [{ type: 'bar', data: [[0, 10], [1, 30], [2, 60]] }],
    };
    const pcts = computePercentages(option);
    expect(pcts.get('0:0')).toBeCloseTo(10);
    expect(pcts.get('0:1')).toBeCloseTo(30);
    expect(pcts.get('0:2')).toBeCloseTo(60);
  });

  // ---- Null handling ---------------------------------------------
  test('null values excluded from denominator', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        {
          type: 'bar',
          stack: 'total',
          data: [[0, 30], [1, null]],
        },
        {
          type: 'bar',
          stack: 'total',
          data: [[0, 70], [1, 50]],
        },
      ],
    };
    const pcts = computePercentages(option);
    // Cat 1: only B=50 finite → total=50 → B=100%, A=null (missing)
    expect(pcts.get('0:1')).toBeNull();
    expect(pcts.get('1:1')).toBeCloseTo(100);
  });

  test('zero-sum stack returns null percentages', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        { type: 'bar', stack: 's', data: [[0, 0]] },
        { type: 'bar', stack: 's', data: [[0, 0]] },
      ],
    };
    const pcts = computePercentages(option);
    expect(pcts.get('0:0')).toBeNull();
    expect(pcts.get('1:0')).toBeNull();
  });

  // ---- Horizontal orientation ------------------------------------
  test('horizontal orientation — obs at datum[0]', () => {
    const option = {
      xAxis: { type: 'value' },
      yAxis: { type: 'category' },
      series: [
        { type: 'bar', stack: 'total', data: [[30, 0]] },
        { type: 'bar', stack: 'total', data: [[70, 0]] },
      ],
    };
    const pcts = computePercentages(option);
    expect(pcts.get('0:0')).toBeCloseTo(30);
    expect(pcts.get('1:0')).toBeCloseTo(70);
  });

  // ---- Scalar data -----------------------------------------------
  test('scalar data format — non-stacked', () => {
    const option = {
      xAxis: { type: 'category', data: ['J', 'F', 'M'] },
      yAxis: { type: 'value' },
      series: [{ type: 'bar', data: [20, 30, 50] }],
    };
    const pcts = computePercentages(option);
    expect(pcts.get('0:0')).toBeCloseTo(20);
    expect(pcts.get('0:1')).toBeCloseTo(30);
    expect(pcts.get('0:2')).toBeCloseTo(50);
  });
});

describe('buildLabelFormatter (OA-26 / FX-014)', () => {
  const pcts = new Map<string, number | null>([
    ['0:0', 30],
    ['0:1', null],
  ]);

  test("mode='percent' renders 'NN.N%'", () => {
    const fmt = buildLabelFormatter('percent', pcts);
    expect(fmt({ seriesIndex: 0, dataIndex: 0, value: [0, 30] })).toBe('30.0%');
  });

  test("mode='both' renders '<value> (NN.N%)'", () => {
    const fmt = buildLabelFormatter('both', pcts);
    // value shape [x, y]: observed value lives at index 1.
    expect(fmt({ seriesIndex: 0, dataIndex: 0, value: [0, 30] })).toBe(
      '30 (30.0%)',
    );
    // Scalar value fallback.
    expect(fmt({ seriesIndex: 0, dataIndex: 0, value: 30 })).toBe('30 (30.0%)');
  });

  test('null percent → empty string (no misleading 0%)', () => {
    const fmt = buildLabelFormatter('percent', pcts);
    expect(fmt({ seriesIndex: 0, dataIndex: 1, value: [1, null] })).toBe('');
  });

  test('missing key → empty string', () => {
    const fmt = buildLabelFormatter('percent', pcts);
    expect(fmt({ seriesIndex: 99, dataIndex: 99 })).toBe('');
  });
});

describe('applyDataLabels percent integration (OA-26)', () => {
  test('cartesian stacked bar + percent → function formatter installed', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        { id: 'A', name: 'A', type: 'bar', stack: 'total', data: [[0, 30]] },
        { id: 'B', name: 'B', type: 'bar', stack: 'total', data: [[0, 70]] },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_data_labels: 'percent',
    });
    for (const s of after.series) {
      expect(typeof s.label.formatter).toBe('function');
    }
    // Invoke the formatter — should return the stack-share percent.
    const aFmt = after.series[0].label.formatter;
    expect(aFmt({ seriesIndex: 0, dataIndex: 0, value: [0, 30] })).toBe(
      '30.0%',
    );
  });

  test('pie + percent → built-in {d}% formatter (NOT the function closure)', () => {
    const option = {
      series: [
        {
          type: 'pie',
          data: [
            { name: 'a', value: 10 },
            { name: 'b', value: 20 },
          ],
        },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_data_labels: 'percent',
    });
    expect(after.series[0].label.formatter).toBe('{d}%');
  });

  test('non-stacked cartesian + percent → function formatter uses series total', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        { id: 'A', name: 'A', type: 'bar', data: [[0, 20], [1, 30], [2, 50]] },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_data_labels: 'percent',
    });
    const fmt = after.series[0].label.formatter;
    expect(fmt({ seriesIndex: 0, dataIndex: 1, value: [1, 30] })).toBe('30.0%');
  });

  test("mode='value' → no formatter, just show=true", () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [{ type: 'bar', stack: 'total', data: [[0, 30]] }],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_data_labels: 'value',
    });
    expect(after.series[0].label.formatter).toBeUndefined();
    expect(after.series[0].label.show).toBe(true);
  });

  test('idempotent — a second pass yields the same formatted output', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        { id: 'A', name: 'A', type: 'bar', stack: 'total', data: [[0, 25]] },
        { id: 'B', name: 'B', type: 'bar', stack: 'total', data: [[0, 75]] },
      ],
    };
    const once = applyEnhancementsToECharts(option, {
      dhis2_fx_data_labels: 'percent',
    });
    const fmt1 = once.series[0].label.formatter;
    const twice = applyEnhancementsToECharts(once, {
      dhis2_fx_data_labels: 'percent',
    });
    const fmt2 = twice.series[0].label.formatter;
    expect(fmt1({ seriesIndex: 0, dataIndex: 0, value: [0, 25] })).toBe('25.0%');
    expect(fmt2({ seriesIndex: 0, dataIndex: 0, value: [0, 25] })).toBe('25.0%');
  });
});
