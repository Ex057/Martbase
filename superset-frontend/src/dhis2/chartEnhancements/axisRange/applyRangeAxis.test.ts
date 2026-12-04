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

import { applyEnhancementsToECharts } from '../applyToECharts';

function vertical(): any {
  return {
    xAxis: { type: 'category' },
    yAxis: { type: 'value' },
    series: [{ id: 'A', name: 'A', type: 'bar', data: [[0, 10]] }],
  };
}

function horizontal(): any {
  return {
    xAxis: { type: 'value' },
    yAxis: { type: 'category' },
    series: [{ id: 'A', name: 'A', type: 'bar', data: [[10, 0]] }],
  };
}

describe('applyRangeAxisOverrides (OA-21 / FX-009)', () => {
  // ---- Precedence anchors ----------------------------------------
  test('T12 anchor — shared min=0 wins over native min=10', () => {
    const option = vertical();
    option.yAxis = { type: 'value', min: 10 };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_range_axis_min: 0,
    });
    expect(after.yAxis.min).toBe(0);
  });

  test('T12 anchor — shared unset → native min=10 preserved', () => {
    const option = vertical();
    option.yAxis = { type: 'value', min: 10 };
    const after = applyEnhancementsToECharts(option, {});
    expect(after.yAxis.min).toBe(10);
  });

  // ---- Min/max ---------------------------------------------------
  test('min and max both land on yAxis', () => {
    const after = applyEnhancementsToECharts(vertical(), {
      dhis2_fx_range_axis_min: 5,
      dhis2_fx_range_axis_max: 95,
    });
    expect(after.yAxis.min).toBe(5);
    expect(after.yAxis.max).toBe(95);
  });

  test('negative min preserved exactly', () => {
    const after = applyEnhancementsToECharts(vertical(), {
      dhis2_fx_range_axis_min: -50,
    });
    expect(after.yAxis.min).toBe(-50);
  });

  test('non-finite / null / undefined shared values do NOT override native', () => {
    const option = vertical();
    option.yAxis = { type: 'value', min: 10 };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_range_axis_min: null,
      dhis2_fx_range_axis_max: NaN,
    });
    expect(after.yAxis.min).toBe(10);
    expect(after.yAxis.max).toBeUndefined();
  });

  // ---- Steps -----------------------------------------------------
  test('steps computes tick interval when min + max given', () => {
    const after = applyEnhancementsToECharts(vertical(), {
      dhis2_fx_range_axis_min: 0,
      dhis2_fx_range_axis_max: 100,
      dhis2_fx_range_axis_steps: 5,
    });
    expect(after.yAxis.interval).toBe(20);
  });

  test('steps without matching min/max is ignored (no partial computation)', () => {
    const after = applyEnhancementsToECharts(vertical(), {
      dhis2_fx_range_axis_steps: 5,
    });
    expect(after.yAxis.interval).toBeUndefined();
  });

  // ---- Decimals --------------------------------------------------
  test('decimals installs an axisLabel formatter preserving fixed digits', () => {
    const after = applyEnhancementsToECharts(vertical(), {
      dhis2_fx_range_axis_decimals: 2,
    });
    const fmt = after.yAxis.axisLabel.formatter;
    expect(typeof fmt).toBe('function');
    expect(fmt(1.23456)).toBe('1.23');
    expect(fmt(10)).toBe('10.00');
    expect(fmt(NaN)).toBe('');
  });

  // ---- Titles ----------------------------------------------------
  test('range axis title sets yAxis.name', () => {
    const after = applyEnhancementsToECharts(vertical(), {
      dhis2_fx_range_axis_title: 'Percent (%)',
    });
    expect(after.yAxis.name).toBe('Percent (%)');
  });

  test("titleMode='hidden' clears the yAxis name even when title is set", () => {
    const option = vertical();
    option.yAxis = { type: 'value', name: 'Native title' };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_range_axis_title: 'Ignored',
      dhis2_fx_range_axis_title_mode: 'hidden',
    });
    expect(after.yAxis.name).toBe('');
  });

  test('domain title sets xAxis.name for vertical', () => {
    const after = applyEnhancementsToECharts(vertical(), {
      dhis2_fx_domain_axis_title: 'Period',
    });
    expect(after.xAxis.name).toBe('Period');
  });

  test('empty-string title does not override native', () => {
    const option = vertical();
    option.yAxis = { type: 'value', name: 'Native' };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_range_axis_title: '  ',
    });
    expect(after.yAxis.name).toBe('Native');
  });

  // ---- Horizontal orientation ------------------------------------
  test('horizontal — range axis patches land on xAxis; domain on yAxis', () => {
    const after = applyEnhancementsToECharts(horizontal(), {
      dhis2_fx_range_axis_min: 0,
      dhis2_fx_range_axis_max: 100,
      dhis2_fx_range_axis_title: 'Value',
      dhis2_fx_domain_axis_title: 'Category',
    });
    expect(after.xAxis.min).toBe(0);
    expect(after.xAxis.max).toBe(100);
    expect(after.xAxis.name).toBe('Value');
    expect(after.yAxis.name).toBe('Category');
  });

  // ---- yAxis-as-array (dual axis) --------------------------------
  test('yAxis-as-array — primary (index 0) receives the patch', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: [{ type: 'value' }, { type: 'value' }],
      series: [{ id: 'A', name: 'A', type: 'bar', data: [[0, 10]] }],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_range_axis_min: 0,
      dhis2_fx_range_axis_max: 100,
    });
    expect(after.yAxis[0].min).toBe(0);
    expect(after.yAxis[0].max).toBe(100);
    expect(after.yAxis[1].min).toBeUndefined();
  });

  // ---- Non-existent axis -----------------------------------------
  test('works on a chart with no pre-existing yAxis object', () => {
    const option = {
      xAxis: { type: 'category' },
      series: [{ id: 'A', name: 'A', type: 'bar', data: [[0, 10]] }],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_range_axis_min: 0,
    });
    expect(after.yAxis.min).toBe(0);
  });

  // ---- Idempotent ------------------------------------------------
  test('idempotent — a second pass with same overrides is a no-op', () => {
    const once = applyEnhancementsToECharts(vertical(), {
      dhis2_fx_range_axis_min: 0,
      dhis2_fx_range_axis_max: 100,
    });
    const twice = applyEnhancementsToECharts(once, {
      dhis2_fx_range_axis_min: 0,
      dhis2_fx_range_axis_max: 100,
    });
    expect(twice.yAxis.min).toBe(0);
    expect(twice.yAxis.max).toBe(100);
  });
});
