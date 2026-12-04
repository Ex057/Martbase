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
 * OA-24 / FX-012 — log axis routes to the logical value axis
 * (xAxis for horizontal cartesian, yAxis for vertical) and
 * suppresses itself with a diagnostic when non-positive data is
 * detected.
 */

import { applyEnhancementsToECharts } from './applyToECharts';

describe('applyLogAxis (OA-24 / FX-012)', () => {
  // ---- T13 anchors -----------------------------------------------
  test('T13 — vertical bar + log → yAxis.type=log', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [{ id: 'A', name: 'A', type: 'bar', data: [[0, 10], [1, 20]] }],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_log_axis: true,
    });
    expect(after.yAxis.type).toBe('log');
    expect(after.xAxis.type).toBe('category');
  });

  test('T13 anchor — horizontal bar + log → xAxis.type=log (NOT yAxis)', () => {
    const option = {
      xAxis: { type: 'value' },
      yAxis: { type: 'category' },
      series: [{ id: 'A', name: 'A', type: 'bar', data: [[10, 0], [20, 1]] }],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_log_axis: true,
    });
    expect(after.xAxis.type).toBe('log');
    expect(after.yAxis.type).toBe('category');
  });

  // ---- Positive-domain validation --------------------------------
  test('T13 — non-positive data suppresses log + emits diagnostic', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        { id: 'A', name: 'A', type: 'bar', data: [[0, 10], [1, 0]] },
      ],
    };
    const spy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_log_axis: true,
    });
    expect(after.yAxis.type).toBe('value'); // unchanged
    expect(spy).toHaveBeenCalledWith(
      expect.stringContaining('dhis2_fx_log_axis'),
    );
    spy.mockRestore();
  });

  test('negative data suppresses log too', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [{ id: 'A', name: 'A', type: 'bar', data: [[0, -5]] }],
    };
    const spy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_log_axis: true,
    });
    expect(after.yAxis.type).toBe('value');
    spy.mockRestore();
  });

  test('horizontal + non-positive value in datum[0] suppresses log', () => {
    const option = {
      xAxis: { type: 'value' },
      yAxis: { type: 'category' },
      series: [{ id: 'A', name: 'A', type: 'bar', data: [[0, 0], [20, 1]] }],
    };
    const spy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_log_axis: true,
    });
    expect(after.xAxis.type).toBe('value'); // unchanged
    spy.mockRestore();
  });

  // ---- Disabled / edge cases -------------------------------------
  test('logAxis=false → axis untouched', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [{ id: 'A', name: 'A', type: 'bar', data: [[0, 10]] }],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_log_axis: false,
    });
    expect(after.yAxis.type).toBe('value');
  });

  test('category axis is NEVER converted to log', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'category' },
      series: [{ id: 'A', name: 'A', type: 'bar', data: [[0, 10]] }],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_log_axis: true,
    });
    expect(after.yAxis.type).toBe('category');
  });

  test('time axis is NEVER converted to log', () => {
    const option = {
      xAxis: { type: 'time' },
      yAxis: { type: 'value' },
      series: [{ id: 'A', name: 'A', type: 'bar', data: [[0, 10]] }],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_log_axis: true,
    });
    expect(after.xAxis.type).toBe('time');
    expect(after.yAxis.type).toBe('log');
  });

  // ---- yAxis-as-array (dual axis) --------------------------------
  test('dual-axis vertical — both value axes become log', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: [{ type: 'value' }, { type: 'value' }],
      series: [{ id: 'A', name: 'A', type: 'bar', data: [[0, 10]] }],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_log_axis: true,
    });
    expect(after.yAxis[0].type).toBe('log');
    expect(after.yAxis[1].type).toBe('log');
  });

  // ---- Idempotency -----------------------------------------------
  test('idempotent — a second pass does not re-wrap', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [{ id: 'A', name: 'A', type: 'bar', data: [[0, 10]] }],
    };
    const once = applyEnhancementsToECharts(option, {
      dhis2_fx_log_axis: true,
    });
    const twice = applyEnhancementsToECharts(once, {
      dhis2_fx_log_axis: true,
    });
    expect(twice.yAxis.type).toBe('log');
  });

  // ---- Null data handling ----------------------------------------
  test('null values alone (no non-positive numbers) do NOT suppress log', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [{ id: 'A', name: 'A', type: 'bar', data: [[0, 10], [1, null]] }],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_log_axis: true,
    });
    expect(after.yAxis.type).toBe('log');
  });

  // ---- Scalar data format ----------------------------------------
  test('scalar data format — positive values honored', () => {
    const option = {
      xAxis: { type: 'category', data: ['J', 'F'] },
      yAxis: { type: 'value' },
      series: [{ id: 'A', name: 'A', type: 'bar', data: [10, 20] }],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_log_axis: true,
    });
    expect(after.yAxis.type).toBe('log');
  });

  test('scalar data with a zero value suppresses log', () => {
    const option = {
      xAxis: { type: 'category', data: ['J', 'F'] },
      yAxis: { type: 'value' },
      series: [{ id: 'A', name: 'A', type: 'bar', data: [10, 0] }],
    };
    const spy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_log_axis: true,
    });
    expect(after.yAxis.type).toBe('value');
    spy.mockRestore();
  });
});
