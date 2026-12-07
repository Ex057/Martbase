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
 * OA-29 / FX-017 — axis-label density defaults.
 *
 * Audit §3 FX-017: "Axis-label defaults change native auto interval
 * to 0 and disable hideOverlap (320–367), potentially defeating
 * intentional automatic density.  Honor authored settings; test
 * responsive behavior."
 *
 * Contract: patch `axisLabel.interval` only when the author
 * truly didn't set it (undefined).  Explicit `'auto'`, `null`,
 * or any numeric value is a deliberate choice that must survive.
 * Same rule for `hideOverlap`: only patch when undefined.
 */

import { applyEnhancementsToECharts } from './applyToECharts';

function base(axisPatch?: Record<string, unknown>): any {
  return {
    xAxis: { type: 'category', ...(axisPatch ?? {}) },
    yAxis: { type: 'value' },
    series: [{ id: 'A', name: 'A', type: 'bar', data: [[0, 10]] }],
  };
}

describe('axis-label density defaults (OA-29 / FX-017)', () => {
  // ---- Authored survival anchors ---------------------------------
  test("T17 anchor — authored axisLabel.interval='auto' survives", () => {
    const after = applyEnhancementsToECharts(
      base({ axisLabel: { interval: 'auto' } }),
      {},
    );
    expect(after.xAxis.axisLabel.interval).toBe('auto');
  });

  test('authored numeric interval survives (e.g. 2)', () => {
    const after = applyEnhancementsToECharts(
      base({ axisLabel: { interval: 2 } }),
      {},
    );
    expect(after.xAxis.axisLabel.interval).toBe(2);
  });

  test('authored interval=0 survives (equivalent to our default but explicit)', () => {
    const after = applyEnhancementsToECharts(
      base({ axisLabel: { interval: 0 } }),
      {},
    );
    expect(after.xAxis.axisLabel.interval).toBe(0);
  });

  test('authored hideOverlap=true survives (sparse-labels preference)', () => {
    const after = applyEnhancementsToECharts(
      base({ axisLabel: { hideOverlap: true } }),
      {},
    );
    expect(after.xAxis.axisLabel.hideOverlap).toBe(true);
  });

  test('authored hideOverlap=false survives explicitly', () => {
    const after = applyEnhancementsToECharts(
      base({ axisLabel: { hideOverlap: false } }),
      {},
    );
    expect(after.xAxis.axisLabel.hideOverlap).toBe(false);
  });

  test('authored rotate survives alongside default hideOverlap', () => {
    const after = applyEnhancementsToECharts(
      base({ axisLabel: { rotate: 45 } }),
      {},
    );
    // rotate is authored — stays 45 (not clobbered to 30)
    expect(after.xAxis.axisLabel.rotate).toBe(45);
  });

  // ---- Default behavior (unset) ----------------------------------
  test('unset interval → defaults to 0 (every tick labelled)', () => {
    const after = applyEnhancementsToECharts(base(), {});
    expect(after.xAxis.axisLabel.interval).toBe(0);
  });

  test('unset hideOverlap → defaults to false + rotate=30', () => {
    const after = applyEnhancementsToECharts(base(), {});
    expect(after.xAxis.axisLabel.hideOverlap).toBe(false);
    expect(after.xAxis.axisLabel.rotate).toBe(30);
  });

  // ---- Independence ----------------------------------------------
  test('authored interval + unset hideOverlap → interval preserved, hideOverlap defaulted', () => {
    const after = applyEnhancementsToECharts(
      base({ axisLabel: { interval: 'auto' } }),
      {},
    );
    expect(after.xAxis.axisLabel.interval).toBe('auto');
    expect(after.xAxis.axisLabel.hideOverlap).toBe(false);
  });

  test('unset interval + authored hideOverlap → interval defaulted, hideOverlap preserved', () => {
    const after = applyEnhancementsToECharts(
      base({ axisLabel: { hideOverlap: true } }),
      {},
    );
    expect(after.xAxis.axisLabel.interval).toBe(0);
    expect(after.xAxis.axisLabel.hideOverlap).toBe(true);
  });

  // ---- Non-category axis -----------------------------------------
  test('time axis is NOT touched (keeps its smart interval)', () => {
    const option: any = {
      xAxis: { type: 'time' },
      yAxis: { type: 'value' },
      series: [{ id: 'A', name: 'A', type: 'line', data: [[0, 10]] }],
    };
    const after = applyEnhancementsToECharts(option, {});
    // No axisLabel.interval set (time axes get ECharts' auto).
    expect(after.xAxis.axisLabel?.interval).toBeUndefined();
  });

  // ---- Opt-out ---------------------------------------------------
  test('dhis2_fx_force_axis_legend=false short-circuits the applier', () => {
    const after = applyEnhancementsToECharts(base(), {
      dhis2_fx_force_axis_legend: false,
    });
    // The whole promoteAxis block is skipped; axisLabel stays as authored (undefined).
    expect(after.xAxis.axisLabel).toBeUndefined();
  });

  // ---- Idempotency -----------------------------------------------
  test('idempotent — a second pass leaves authored interval unchanged', () => {
    const option = base({ axisLabel: { interval: 'auto' } });
    const once = applyEnhancementsToECharts(option, {});
    const twice = applyEnhancementsToECharts(once, {});
    expect(twice.xAxis.axisLabel.interval).toBe('auto');
  });
});
