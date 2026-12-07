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
 * OA-28 / FX-016 — responsive legend tri-state (off/on/auto).
 *
 * Audit §3 FX-016: "Responsive legend only sets scroll when
 * existing legend type is unset; explicit plain survives, and
 * false only returns early.  Define off/on/auto and preserve
 * explicit native choices."
 *
 * The audit's "explicit plain survives" is the critical invariant:
 * the applier must NEVER clobber a legend.type the author set
 * deliberately (plain or scroll), regardless of mode.  'off' adds
 * one additional guarantee: don't even TOUCH the legend.
 */

import { readResponsiveLegend } from './readers';
import { applyEnhancementsToECharts } from './applyToECharts';

function wide(seriesCount: number): any {
  return {
    xAxis: { type: 'category' },
    yAxis: { type: 'value' },
    legend: { type: 'plain' },
    series: Array.from({ length: seriesCount }, (_, i) => ({
      id: `s${i}`,
      name: `s${i}`,
      type: 'bar',
      data: [[0, 10]],
    })),
  };
}

describe('readResponsiveLegend (OA-28 / FX-016)', () => {
  test('absent / null / unknown → auto', () => {
    expect(readResponsiveLegend({})).toBe('auto');
    expect(readResponsiveLegend({ dhis2_fx_responsive_legend: null })).toBe(
      'auto',
    );
    expect(
      readResponsiveLegend({ dhis2_fx_responsive_legend: 'bogus' }),
    ).toBe('auto');
  });

  test("'off' / false / 'false' → off", () => {
    expect(readResponsiveLegend({ dhis2_fx_responsive_legend: 'off' })).toBe(
      'off',
    );
    expect(readResponsiveLegend({ dhis2_fx_responsive_legend: false })).toBe(
      'off',
    );
    expect(
      readResponsiveLegend({ dhis2_fx_responsive_legend: 'false' }),
    ).toBe('off');
  });

  test("'on' / true / 'true' → on", () => {
    expect(readResponsiveLegend({ dhis2_fx_responsive_legend: 'on' })).toBe(
      'on',
    );
    expect(readResponsiveLegend({ dhis2_fx_responsive_legend: true })).toBe(
      'on',
    );
    expect(readResponsiveLegend({ dhis2_fx_responsive_legend: 'true' })).toBe(
      'on',
    );
  });
});

describe('applyLegendResponsive (OA-28 / FX-016)', () => {
  // ---- T17 anchors -----------------------------------------------
  test("T17 anchor — 'off' leaves native legend.type='plain' alone", () => {
    const after = applyEnhancementsToECharts(wide(3), {
      dhis2_fx_responsive_legend: 'off',
    });
    expect(after.legend.type).toBe('plain');
  });

  test("T17 anchor — 'on' promotes to scroll even for short series", () => {
    const option = {
      ...wide(3),
      legend: {}, // author left type undeclared
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_responsive_legend: 'on',
    });
    expect(after.legend.type).toBe('scroll');
  });

  test("T17 anchor — 'on' preserves explicit legend.type='plain'", () => {
    const after = applyEnhancementsToECharts(wide(3), {
      dhis2_fx_responsive_legend: 'on',
    });
    expect(after.legend.type).toBe('plain'); // author's choice wins
  });

  // ---- Auto mode -------------------------------------------------
  test("'auto' with few series (≤ 10) keeps legend plain", () => {
    const option = { ...wide(5), legend: {} };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_responsive_legend: 'auto',
    });
    expect(after.legend.type).toBe('plain');
  });

  test("'auto' with many series (>10) promotes to scroll", () => {
    const option = { ...wide(15), legend: {} };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_responsive_legend: 'auto',
    });
    expect(after.legend.type).toBe('scroll');
  });

  test("'auto' preserves explicit author type regardless of series count", () => {
    const after = applyEnhancementsToECharts(wide(15), {
      dhis2_fx_responsive_legend: 'auto',
    });
    expect(after.legend.type).toBe('plain'); // author's explicit plain wins
  });

  // ---- No legend authored ----------------------------------------
  test("'on' + no legend authored → creates one with scroll", () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [{ id: 'A', name: 'A', type: 'bar', data: [[0, 10]] }],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_responsive_legend: 'on',
    });
    expect(after.legend).toEqual({ type: 'scroll' });
  });

  test("'auto' + no legend authored + many series → creates scroll", () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: Array.from({ length: 15 }, (_, i) => ({
        id: `s${i}`,
        name: `s${i}`,
        type: 'bar',
        data: [[0, 10]],
      })),
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_responsive_legend: 'auto',
    });
    // ensureAxisAndLegendLabels adds `show: true`; our applier adds `type`.
    expect(after.legend.type).toBe('scroll');
  });

  test("'off' + no legend authored → still no legend", () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [{ id: 'A', name: 'A', type: 'bar', data: [[0, 10]] }],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_responsive_legend: 'off',
    });
    expect(after.legend).toBeUndefined();
  });

  // ---- Legend-as-array (multi-legend) -----------------------------
  test('legend-as-array — each entry resolved independently', () => {
    const option = {
      ...wide(15),
      legend: [{}, { type: 'plain' }],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_responsive_legend: 'auto',
    });
    expect(after.legend[0].type).toBe('scroll');
    expect(after.legend[1].type).toBe('plain'); // explicit preserved
  });

  // ---- Idempotency -----------------------------------------------
  test('idempotent — a second pass with same mode produces the same shape', () => {
    const option = { ...wide(15), legend: {} };
    const once = applyEnhancementsToECharts(option, {
      dhis2_fx_responsive_legend: 'auto',
    });
    const twice = applyEnhancementsToECharts(once, {
      dhis2_fx_responsive_legend: 'auto',
    });
    // applyEnhancementsToECharts clones `next` each call, so the
    // legend reference is not stable.  Shape stability is what
    // FX-016 demands — the type is picked once per effective mode.
    expect(twice.legend.type).toBe(once.legend.type);
  });
});
