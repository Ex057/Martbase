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
 * OA-27 / FX-015 — multi-axis reference-line routing.
 *
 * Before OA-27 every reference line was attached to series[0] no
 * matter which axis the line targeted.  For dual-axis charts that
 * meant lines rendered against the wrong scale.  OA-27 buckets
 * lines by axisIndex and attaches each bucket to the first series
 * on that axis (falling back to series[0] when none exists).
 */

import { applyEnhancementsToECharts } from '../applyToECharts';

function dualAxisVertical(): any {
  return {
    xAxis: { type: 'category' },
    yAxis: [{ type: 'value' }, { type: 'value' }],
    series: [
      {
        id: 'L',
        name: 'Left',
        type: 'bar',
        yAxisIndex: 0,
        data: [[0, 10]],
      },
      {
        id: 'R',
        name: 'Right',
        type: 'line',
        yAxisIndex: 1,
        data: [[0, 100]],
      },
    ],
  };
}

describe('applyReferenceLines — OA-27 multi-axis routing', () => {
  // ---- T14 extended anchor ---------------------------------------
  test('T14 — dual-axis chart with primary + secondary ref line, each on its home axis', () => {
    const after = applyEnhancementsToECharts(dualAxisVertical(), {
      dhis2_fx_reference_lines: [
        { value: 50, label: 'primary', axis: 'y', axisIndex: 0 },
        { value: 150, label: 'secondary', axis: 'y', axisIndex: 1 },
      ],
    });
    const leftMark = after.series[0].markLine?.data ?? [];
    const rightMark = after.series[1].markLine?.data ?? [];
    expect(leftMark).toHaveLength(1);
    expect(rightMark).toHaveLength(1);
    expect(leftMark[0].name).toBe('primary');
    expect(leftMark[0].yAxis).toBe(50);
    expect(rightMark[0].name).toBe('secondary');
    expect(rightMark[0].yAxis).toBe(150);
  });

  test('T14 — idempotent across 3 re-renders in dual-axis mode', () => {
    const fd = {
      dhis2_fx_reference_lines: [
        { value: 50, label: 'primary', axisIndex: 0 },
        { value: 150, label: 'secondary', axisIndex: 1 },
      ],
    };
    let option = applyEnhancementsToECharts(dualAxisVertical(), fd);
    option = applyEnhancementsToECharts(option, fd);
    option = applyEnhancementsToECharts(option, fd);
    expect(option.series[0].markLine.data).toHaveLength(1);
    expect(option.series[1].markLine.data).toHaveLength(1);
  });

  // ---- Single-axis fallback --------------------------------------
  test('single-axis chart — secondary-marked line falls back to series[0]', () => {
    const single = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [{ id: 'A', name: 'A', type: 'bar', data: [[0, 10]] }],
    };
    const after = applyEnhancementsToECharts(single, {
      dhis2_fx_reference_lines: [
        { value: 50, label: 'secondary', axisIndex: 1 },
      ],
    });
    // No series lives on axis 1; falls back to series[0].
    expect(after.series[0].markLine.data).toHaveLength(1);
  });

  // ---- Default axisIndex = 0 -------------------------------------
  test('line without axisIndex defaults to axis 0 and lands on left series', () => {
    const after = applyEnhancementsToECharts(dualAxisVertical(), {
      dhis2_fx_reference_lines: [{ value: 50, label: 'default' }],
    });
    expect(after.series[0].markLine?.data).toHaveLength(1);
    expect(after.series[1].markLine?.data ?? []).toEqual([]);
  });

  // ---- Target + base lines -------------------------------------
  test('target + base lines (axisIndex default 0) land on primary-axis series', () => {
    const after = applyEnhancementsToECharts(dualAxisVertical(), {
      dhis2_fx_target_line_value: 90,
      dhis2_fx_base_line_value: 0,
    });
    expect(after.series[0].markLine.data).toHaveLength(2);
    expect(after.series[1].markLine?.data ?? []).toEqual([]);
  });

  // ---- Horizontal orientation ------------------------------------
  test('horizontal dual-axis — routes via xAxisIndex', () => {
    const option = {
      xAxis: [{ type: 'value' }, { type: 'value' }],
      yAxis: { type: 'category' },
      series: [
        {
          id: 'L',
          name: 'Left',
          type: 'bar',
          xAxisIndex: 0,
          data: [[10, 0]],
        },
        {
          id: 'R',
          name: 'Right',
          type: 'bar',
          xAxisIndex: 1,
          data: [[100, 0]],
        },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_reference_lines: [
        { value: 50, label: 'primary', axisIndex: 0 },
        { value: 150, label: 'secondary', axisIndex: 1 },
      ],
    });
    expect(after.series[0].markLine.data[0].name).toBe('primary');
    expect(after.series[1].markLine.data[0].name).toBe('secondary');
  });

  // ---- Series without explicit axis index ------------------------
  test('series without yAxisIndex defaults to axis 0 and receives primary lines', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: [{ type: 'value' }, { type: 'value' }],
      series: [
        { id: 'A', name: 'A', type: 'bar', data: [[0, 10]] }, // no yAxisIndex
        { id: 'B', name: 'B', type: 'bar', yAxisIndex: 1, data: [[0, 100]] },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_reference_lines: [
        { value: 50, axisIndex: 0 },
        { value: 150, axisIndex: 1 },
      ],
    });
    expect(after.series[0].markLine.data).toHaveLength(1);
    expect(after.series[1].markLine.data).toHaveLength(1);
  });

  // ---- Reader preservation ---------------------------------------
  test('reader preserves axisIndex from the authored entry', async () => {
    const { readReferenceLines } = await import('../readers');
    const lines = readReferenceLines({
      dhis2_fx_reference_lines: [
        { value: 50, axisIndex: 0 },
        { value: 150, axisIndex: 1 },
        { value: 10 }, // defaults to 0
        { value: 20, axisIndex: 7 }, // invalid → defaults to 0
      ],
    });
    expect(lines.map(l => l.axisIndex)).toEqual([0, 1, 0, 0]);
  });
});
