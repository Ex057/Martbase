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
  formatFullPrecision,
  pickValueFormatter,
} from './formatPrecision';
import { applyEnhancementsToECharts } from '../applyToECharts';
import { DERIVED_KIND_MARKER } from '../derivedSeries';

describe('formatFullPrecision (OA-18 / FX-005)', () => {
  test('preserves every significant digit of a decimal value', () => {
    expect(formatFullPrecision(1.234567)).toBe('1.234567');
  });
  test('integer values render without a decimal point', () => {
    expect(formatFullPrecision(42)).toBe('42');
  });
  test('zero and negative values intact', () => {
    expect(formatFullPrecision(0)).toBe('0');
    expect(formatFullPrecision(-3.14)).toBe('-3.14');
  });
  test('null / undefined → empty string', () => {
    expect(formatFullPrecision(null)).toBe('');
    expect(formatFullPrecision(undefined)).toBe('');
  });
  test('non-finite values → empty string', () => {
    expect(formatFullPrecision(Number.NaN)).toBe('');
    expect(formatFullPrecision(Infinity)).toBe('');
    expect(formatFullPrecision(-Infinity)).toBe('');
  });
});

describe('pickValueFormatter (OA-18)', () => {
  test('skipRounding=true always returns the full-precision formatter', () => {
    const fallback = jest.fn(() => 'rounded');
    const formatter = pickValueFormatter(true, fallback);
    expect(formatter(1.234567)).toBe('1.234567');
    expect(fallback).not.toHaveBeenCalled();
  });
  test('skipRounding=false falls back when a fallback is provided', () => {
    const fallback = jest.fn(() => 'rounded');
    const formatter = pickValueFormatter(false, fallback);
    expect(formatter(1.234567)).toBe('rounded');
    expect(fallback).toHaveBeenCalledWith(1.234567);
  });
  test('skipRounding=false with no fallback uses String(value)', () => {
    const formatter = pickValueFormatter(false);
    expect(formatter(1.234567)).toBe('1.234567');
    expect(formatter(null)).toBe('');
  });
});

describe('applySkipRounding — ECharts integration (OA-18)', () => {
  function baseOption(): any {
    return {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        { id: 'A', name: 'A', type: 'bar', data: [[0, 1.234567], [1, 2.345678]] },
      ],
    };
  }

  test('T09 happy path — value 1.234567 preserved in tooltip formatter', () => {
    const after = applyEnhancementsToECharts(baseOption(), {
      dhis2_fx_skip_rounding: true,
    });
    const fmt = after.tooltip.valueFormatter;
    expect(typeof fmt).toBe('function');
    expect(fmt(1.234567)).toBe('1.234567');
  });

  test('underlying datum stays untouched', () => {
    const option = baseOption();
    const original = option.series[0].data[0][1];
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_skip_rounding: true,
    });
    expect(after.series[0].data[0][1]).toBe(original);
    expect(after.series[0].data[0][1]).toBe(1.234567);
  });

  test('disabled → tooltip untouched, no label.formatter added', () => {
    const option = baseOption();
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_skip_rounding: false,
    });
    expect(after.tooltip?.valueFormatter).toBeUndefined();
    expect(after.series[0].label?.formatter).toBeUndefined();
  });

  test('label.formatter installed when skipRounding on + label shown', () => {
    const option = baseOption();
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_skip_rounding: true,
    });
    const label = after.series[0].label;
    expect(label).toBeTruthy();
    expect(typeof label.formatter).toBe('function');
    // params.value = [x, y] pair.
    expect(label.formatter({ value: [0, 1.234567] })).toBe('1.234567');
    expect(label.formatter({ value: 42 })).toBe('42');
  });

  test('label.show=false respected — no formatter override', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        {
          id: 'A',
          name: 'A',
          type: 'bar',
          label: { show: false },
          data: [[0, 1.234567]],
        },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_skip_rounding: true,
    });
    expect(after.series[0].label.show).toBe(false);
    expect(after.series[0].label.formatter).toBeUndefined();
  });

  test('author-supplied label.formatter wins over the applier', () => {
    const custom = () => 'custom';
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        {
          id: 'A',
          name: 'A',
          type: 'bar',
          label: { show: true, formatter: custom },
          data: [[0, 1.234567]],
        },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_skip_rounding: true,
    });
    expect(after.series[0].label.formatter).toBe(custom);
  });

  test('author-supplied tooltip.valueFormatter is preserved', () => {
    const custom = () => 'custom';
    const option = {
      ...baseOption(),
      tooltip: { valueFormatter: custom },
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_skip_rounding: true,
    });
    expect(after.tooltip.valueFormatter).toBe(custom);
  });

  test('derived series skip the label-formatter install', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        { id: 'A', name: 'A', type: 'bar', data: [[0, 1.234567]] },
        {
          id: 'A-trend',
          name: 'A — Linear trend',
          type: 'line',
          [DERIVED_KIND_MARKER]: 'regression_linear',
          data: [[0, 1.234567]],
        },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_skip_rounding: true,
    });
    expect(after.series[0].label).toBeTruthy();
    // Trend overlay keeps its label config (set elsewhere to show=false).
    expect(after.series[1].label?.formatter).toBeUndefined();
  });

  test('idempotent — a second pass does not wrap the formatter again', () => {
    const once = applyEnhancementsToECharts(baseOption(), {
      dhis2_fx_skip_rounding: true,
    });
    const firstFormatter = once.series[0].label.formatter;
    const twice = applyEnhancementsToECharts(once, {
      dhis2_fx_skip_rounding: true,
    });
    expect(twice.series[0].label.formatter).toBe(firstFormatter);
  });

  test('tooltip-as-array variant — every entry gets a valueFormatter', () => {
    const option = {
      ...baseOption(),
      tooltip: [{ trigger: 'axis' }, { trigger: 'item' }],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_skip_rounding: true,
    });
    expect(after.tooltip).toHaveLength(2);
    for (const tt of after.tooltip) {
      expect(typeof tt.valueFormatter).toBe('function');
      expect(tt.valueFormatter(1.234567)).toBe('1.234567');
    }
  });
});
