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
 * OA-25 / FX-013 — data labels tri-state.
 *
 * Audit §3 FX-013: "Data labels None returns early, rather than
 * explicitly disabling labels.  Later defaulting may enable
 * unspecified labels.  Distinguish unset/explicit off/native
 * preference."
 *
 * Before OA-25 the applier returned early for 'none' and the
 * later `ensureAxisAndLegendLabels` pass force-enabled labels on
 * every series without `label.show === false`.  Net effect: an
 * author's 'none' was silently ignored.  OA-25 reads a tri-state
 * and stamps `__dhis2DataLabelsForced` on the option so the ensure
 * pass stays out of the way.
 */

import { readDataLabels } from './readers';
import { applyEnhancementsToECharts } from './applyToECharts';

const base = () => ({
  xAxis: { type: 'category' },
  yAxis: { type: 'value' },
  series: [
    { id: 'A', name: 'A', type: 'bar', data: [[0, 10]] },
    { id: 'B', name: 'B', type: 'bar', data: [[0, 20]] },
  ],
});

describe('readDataLabels (OA-25 / FX-013)', () => {
  test('absent / null / empty → unset', () => {
    expect(readDataLabels({})).toBe('unset');
    expect(readDataLabels({ dhis2_fx_data_labels: null })).toBe('unset');
    expect(readDataLabels({ dhis2_fx_data_labels: '' })).toBe('unset');
  });

  test("'none' and 'off' both → off", () => {
    expect(readDataLabels({ dhis2_fx_data_labels: 'none' })).toBe('off');
    expect(readDataLabels({ dhis2_fx_data_labels: 'off' })).toBe('off');
  });

  test('legacy and canonical values map correctly', () => {
    expect(readDataLabels({ dhis2_fx_data_labels: 'values' })).toBe('value');
    expect(readDataLabels({ dhis2_fx_data_labels: 'value' })).toBe('value');
    expect(readDataLabels({ dhis2_fx_data_labels: 'percentages' })).toBe(
      'percent',
    );
    expect(readDataLabels({ dhis2_fx_data_labels: 'percent' })).toBe('percent');
    expect(readDataLabels({ dhis2_fx_data_labels: 'both' })).toBe('both');
  });

  test('unknown string → unset (fail closed)', () => {
    expect(readDataLabels({ dhis2_fx_data_labels: 'invalid' })).toBe('unset');
  });
});

describe('applyDataLabels tri-state (OA-25 / FX-013)', () => {
  // ---- T16 anchors -----------------------------------------------
  test('T16 — unset → native default (ensure... still fires)', () => {
    const after = applyEnhancementsToECharts(base(), {});
    // ensureAxisAndLegendLabels enables labels by default.
    expect(after.series[0].label.show).toBe(true);
    // No sentinel because dataLabels is unset.
    expect((after as any).__dhis2DataLabelsForced).toBeUndefined();
  });

  test("T16 anchor — 'off' → label.show=false on EVERY series, sentinel stamped", () => {
    const after = applyEnhancementsToECharts(base(), {
      dhis2_fx_data_labels: 'off',
    });
    for (const s of after.series) {
      expect(s.label.show).toBe(false);
    }
    expect((after as any).__dhis2DataLabelsForced).toBe('off');
  });

  test("T16 anchor — 'value' → label.show=true (no percent formatter)", () => {
    const after = applyEnhancementsToECharts(base(), {
      dhis2_fx_data_labels: 'value',
    });
    for (const s of after.series) {
      expect(s.label.show).toBe(true);
      expect(s.label.formatter).toBeUndefined();
    }
    expect((after as any).__dhis2DataLabelsForced).toBe('value');
  });

  test("'percent' installs a function formatter on cartesian series (OA-26)", () => {
    // OA-26 — for bar/line charts we now install a function
    // formatter that computes the correct denominator per chart
    // shape (series total vs stack total).  Pie still gets the
    // ECharts built-in `{d}%` since its default IS slice-of-total.
    const after = applyEnhancementsToECharts(base(), {
      dhis2_fx_data_labels: 'percent',
    });
    for (const s of after.series) {
      expect(s.label.show).toBe(true);
      expect(typeof s.label.formatter).toBe('function');
    }
  });

  test("'both' installs a function formatter on cartesian series (OA-26)", () => {
    const after = applyEnhancementsToECharts(base(), {
      dhis2_fx_data_labels: 'both',
    });
    for (const s of after.series) {
      expect(s.label.show).toBe(true);
      expect(typeof s.label.formatter).toBe('function');
    }
  });

  test("legacy 'none' maps to off (not unset)", () => {
    const after = applyEnhancementsToECharts(base(), {
      dhis2_fx_data_labels: 'none',
    });
    for (const s of after.series) {
      expect(s.label.show).toBe(false);
    }
  });

  test("legacy 'values' and 'percentages' still work", () => {
    const afterV = applyEnhancementsToECharts(base(), {
      dhis2_fx_data_labels: 'values',
    });
    expect(afterV.series[0].label.show).toBe(true);
    const afterP = applyEnhancementsToECharts(base(), {
      dhis2_fx_data_labels: 'percentages',
    });
    // Cartesian base → function formatter (OA-26).
    expect(typeof afterP.series[0].label.formatter).toBe('function');
  });

  test('explicit off survives the ensure... re-defaulting pass', () => {
    // The whole FX-013 point: before OA-25, `ensureAxisAndLegendLabels`
    // would force show=true on every series without an EXPLICIT
    // show=false on `s.label`.  The applier used to not set it for
    // 'none'.  OA-25 stamps `__dhis2DataLabelsForced='off'` AND
    // writes show=false; ensure... sees the marker and short-
    // circuits, so off truly means off.
    const after = applyEnhancementsToECharts(base(), {
      dhis2_fx_data_labels: 'off',
    });
    for (const s of after.series) {
      expect(s.label.show).toBe(false);
    }
  });

  test('author-supplied label.show=false on a series is respected', () => {
    const option = base();
    option.series[0].label = { show: false };
    const after = applyEnhancementsToECharts(option, {});
    expect(after.series[0].label.show).toBe(false);
    // Other series get the default force (unset dataLabels + no
    // existing label).
    expect(after.series[1].label.show).toBe(true);
  });

  test('idempotent — a second pass with same value is a no-op', () => {
    const once = applyEnhancementsToECharts(base(), {
      dhis2_fx_data_labels: 'value',
    });
    const twice = applyEnhancementsToECharts(once, {
      dhis2_fx_data_labels: 'value',
    });
    for (const s of twice.series) {
      expect(s.label.show).toBe(true);
    }
  });

  test('switching off → value drops the show=false and re-enables', () => {
    const off = applyEnhancementsToECharts(base(), {
      dhis2_fx_data_labels: 'off',
    });
    const on = applyEnhancementsToECharts(off, {
      dhis2_fx_data_labels: 'value',
    });
    for (const s of on.series) {
      expect(s.label.show).toBe(true);
    }
  });

  test('empty series array — no crash, no marker', () => {
    const option = { xAxis: {}, yAxis: {}, series: [] };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_data_labels: 'off',
    });
    expect(after.series).toEqual([]);
  });
});
