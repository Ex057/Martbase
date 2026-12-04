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
 * OA-23 / FX-011 — target_line / base_line merged into the unified
 * referenceLines model; one applier, stable IDs, no duplicate
 * append on repeated enhancement.
 */

import { applyEnhancementsToECharts } from '../applyToECharts';
import { readAllReferenceLines } from '../readers';

function base(): any {
  return {
    xAxis: { type: 'category' },
    yAxis: { type: 'value' },
    series: [{ id: 'A', name: 'A', type: 'bar', data: [[0, 10]] }],
  };
}

describe('readAllReferenceLines (OA-23 / FX-011)', () => {
  test('merges generic list + target_line + base_line entries', () => {
    const lines = readAllReferenceLines({
      dhis2_fx_reference_lines: [
        { value: 50, label: 'half', axis: 'y' },
      ],
      dhis2_fx_target_line_value: 90,
      dhis2_fx_target_line_label: 'Target',
      dhis2_fx_base_line_value: 0,
      dhis2_fx_base_line_label: 'Baseline',
    });
    const ids = lines.map(l => l.id);
    expect(ids).toContain('__dhis2_target_line__');
    expect(ids).toContain('__dhis2_base_line__');
    expect(ids.some(id => /^ref-50/.test(id))).toBe(true);
    const target = lines.find(l => l.id === '__dhis2_target_line__')!;
    expect(target.value).toBe(90);
    expect(target.label).toBe('Target');
    expect(target.style).toBe('dashed');
    const baseLine = lines.find(l => l.id === '__dhis2_base_line__')!;
    expect(baseLine.value).toBe(0);
    expect(baseLine.label).toBe('Baseline');
    expect(baseLine.style).toBe('solid');
  });

  test('target_line without a value is skipped', () => {
    const lines = readAllReferenceLines({
      dhis2_fx_target_line_value: null,
      dhis2_fx_target_line_label: 'noop',
    });
    expect(lines).toEqual([]);
  });

  test('empty-string label collapses to undefined', () => {
    const lines = readAllReferenceLines({
      dhis2_fx_base_line_value: 0,
      dhis2_fx_base_line_label: '   ',
    });
    expect(lines[0].label).toBeUndefined();
  });

  test('zero target/base values ARE emitted (not filtered as falsy)', () => {
    const lines = readAllReferenceLines({
      dhis2_fx_target_line_value: 0,
      dhis2_fx_base_line_value: 0,
    });
    expect(lines).toHaveLength(2);
    expect(lines.every(l => l.value === 0)).toBe(true);
  });
});

describe('applyReferenceLines — unified target/base pipeline (OA-23)', () => {
  test('T14 anchor — target=90 and base=0 land as two markLines on yAxis', () => {
    const after = applyEnhancementsToECharts(base(), {
      dhis2_fx_target_line_value: 90,
      dhis2_fx_target_line_label: 'Target',
      dhis2_fx_base_line_value: 0,
      dhis2_fx_base_line_label: 'Baseline',
    });
    const markData = after.series[0].markLine.data;
    expect(markData).toHaveLength(2);
    const target = markData.find((d: any) => d.name === 'Target')!;
    const baseLine = markData.find((d: any) => d.name === 'Baseline')!;
    expect(target.yAxis).toBe(90);
    expect(target.lineStyle.type).toBe('dashed');
    expect(baseLine.yAxis).toBe(0);
    expect(baseLine.lineStyle.type).toBe('solid');
  });

  test('T14 — generic reference_lines + target + base all merged', () => {
    const after = applyEnhancementsToECharts(base(), {
      dhis2_fx_reference_lines: [{ value: 50, label: 'half', axis: 'y' }],
      dhis2_fx_target_line_value: 90,
      dhis2_fx_base_line_value: 0,
    });
    const markData = after.series[0].markLine.data;
    expect(markData).toHaveLength(3);
    const labels = markData.map((d: any) => d.name).sort();
    // target/base have no explicit labels in this fixture → names
    // fall back to the generic `ref-${value}` shape.
    expect(labels).toEqual(['half', 'ref-0', 'ref-90']);
  });

  test('idempotent — 3 re-renders still emit exactly 2 markLines', () => {
    const fd = {
      dhis2_fx_target_line_value: 90,
      dhis2_fx_target_line_label: 'Target',
      dhis2_fx_base_line_value: 0,
      dhis2_fx_base_line_label: 'Baseline',
    };
    let option = applyEnhancementsToECharts(base(), fd);
    option = applyEnhancementsToECharts(option, fd);
    option = applyEnhancementsToECharts(option, fd);
    expect(option.series[0].markLine.data).toHaveLength(2);
  });

  test('removing target line in a re-render drops it from the markLine data', () => {
    const on = applyEnhancementsToECharts(base(), {
      dhis2_fx_target_line_value: 90,
      dhis2_fx_base_line_value: 0,
    });
    expect(on.series[0].markLine.data).toHaveLength(2);

    const off = applyEnhancementsToECharts(on, {
      dhis2_fx_base_line_value: 0,
      // target line deleted
    });
    expect(off.series[0].markLine.data).toHaveLength(1);
    expect(off.series[0].markLine.data[0].yAxis).toBe(0);
  });

  test('all lines removed → markLine.data empty but structure preserved', () => {
    const on = applyEnhancementsToECharts(base(), {
      dhis2_fx_target_line_value: 90,
    });
    const off = applyEnhancementsToECharts(on, {});
    // The strip pass clears every __dhis2_refline__-stamped entry.
    expect(off.series[0].markLine?.data ?? []).toEqual([]);
  });

  test('author-supplied non-DHIS2 markLine entries are preserved', () => {
    // A plugin may install its OWN markLine data (not stamped with
    // __dhis2_refline__).  OA-23 must not strip those.
    const option: any = base();
    option.series[0].markLine = {
      symbol: 'none',
      data: [{ yAxis: 42, name: 'plugin-own-line' }],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_target_line_value: 90,
    });
    const data = after.series[0].markLine.data;
    const pluginLine = data.find((d: any) => d.name === 'plugin-own-line');
    expect(pluginLine).toBeDefined();
    const target = data.find((d: any) => d.name === 'ref-90');
    expect(target).toBeDefined();
  });

  test('every emitted markLine entry carries the __dhis2_refline__ dedup stamp', () => {
    const after = applyEnhancementsToECharts(base(), {
      dhis2_fx_target_line_value: 90,
      dhis2_fx_base_line_value: 0,
    });
    for (const entry of after.series[0].markLine.data) {
      expect(typeof entry.__dhis2_refline__).toBe('string');
    }
  });

  test('empty chart series — applier is a no-op (no crash)', () => {
    const option = { xAxis: {}, yAxis: {}, series: [] };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_target_line_value: 90,
    });
    expect(after.series).toEqual([]);
  });
});
