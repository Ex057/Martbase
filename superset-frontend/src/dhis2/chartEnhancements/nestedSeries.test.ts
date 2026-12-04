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
 * OA-30 / FX-018 — nested compound-series identity.
 *
 * Audit §3 FX-018: "Nested compound-series grouping rewrites display
 * names/legend/tooltip; verify stable identity, duplicate labels,
 * legend toggles, cross-filter, exports."
 *
 * Contract:
 *   - Every renamed series has a stable, unique `id` so legend
 *     toggles and cross-filter target the right series despite the
 *     display name collapsing to the prefix.
 *   - Exact-duplicate compound series (same prefix + same dim) are
 *     deduped; first occurrence wins; a console.info diagnostic
 *     surfaces each drop.
 *   - Author-supplied `id` is preserved when present (saved-chart
 *     form_data IDs round-trip).
 */

import { applyEnhancementsToECharts } from './applyToECharts';

function compound(
  entries: Array<{ name: string; id?: string }>,
): any {
  return {
    xAxis: { type: 'category' },
    yAxis: { type: 'value' },
    series: entries.map((e, i) => ({
      ...(e.id ? { id: e.id } : {}),
      name: e.name,
      type: 'bar',
      data: [[0, 10 + i]],
    })),
  };
}

describe('nested compound series identity (OA-30 / FX-018)', () => {
  // ---- Stable identity -------------------------------------------
  test('T19 anchor — series sharing a prefix get unique stable ids', () => {
    const after = applyEnhancementsToECharts(
      compound([
        { name: 'anc_coverage, DistrictA' },
        { name: 'anc_coverage, DistrictB' },
        { name: 'anc_coverage, DistrictC' },
        { name: 'tb_cases, DistrictA' },
      ]),
      {},
    );
    const ids = after.series.map((s: any) => s.id);
    const uniq = new Set(ids);
    expect(uniq.size).toBe(ids.length);
    expect(ids).toEqual([
      '__dhis2_compound__/anc_coverage/DistrictA',
      '__dhis2_compound__/anc_coverage/DistrictB',
      '__dhis2_compound__/anc_coverage/DistrictC',
      '__dhis2_compound__/tb_cases/DistrictA',
    ]);
  });

  test('display name collapses to the prefix (legend grouping)', () => {
    const after = applyEnhancementsToECharts(
      compound([
        { name: 'anc_coverage, DistrictA' },
        { name: 'anc_coverage, DistrictB' },
        { name: 'tb_cases, DistrictA' },
      ]),
      {},
    );
    const names = after.series.map((s: any) => s.name);
    expect(names).toEqual(['anc_coverage', 'anc_coverage', 'tb_cases']);
  });

  test('dim is stashed on __dhis2DimLabel', () => {
    const after = applyEnhancementsToECharts(
      compound([
        { name: 'anc_coverage, DistrictA' },
        { name: 'anc_coverage, DistrictB' },
        { name: 'tb_cases, DistrictA' },
      ]),
      {},
    );
    expect(after.series.map((s: any) => s.__dhis2DimLabel)).toEqual([
      'DistrictA',
      'DistrictB',
      'DistrictA',
    ]);
  });

  test('author-supplied id round-trips (saved-chart form_data IDs preserved)', () => {
    const after = applyEnhancementsToECharts(
      compound([
        { name: 'anc_coverage, DistrictA', id: 'authored-series-1' },
        { name: 'anc_coverage, DistrictB' },
        { name: 'tb_cases, DistrictA' },
      ]),
      {},
    );
    expect(after.series[0].id).toBe('authored-series-1');
    expect(after.series[1].id).toBe(
      '__dhis2_compound__/anc_coverage/DistrictB',
    );
  });

  // ---- Duplicate dedup -------------------------------------------
  test('T19 — exact-duplicate compound series dropped; first occurrence wins', () => {
    const spy = jest.spyOn(console, 'info').mockImplementation(() => {});
    const after = applyEnhancementsToECharts(
      compound([
        { name: 'anc_coverage, DistrictA' },
        { name: 'anc_coverage, DistrictA' }, // exact dup
        { name: 'anc_coverage, DistrictB' },
        { name: 'tb_cases, DistrictA' },
      ]),
      {},
    );
    expect(after.series).toHaveLength(3);
    const ids = after.series.map((s: any) => s.id);
    expect(ids).toEqual([
      '__dhis2_compound__/anc_coverage/DistrictA',
      '__dhis2_compound__/anc_coverage/DistrictB',
      '__dhis2_compound__/tb_cases/DistrictA',
    ]);
    expect(spy).toHaveBeenCalledWith(
      expect.stringContaining('dropped duplicate compound series'),
      expect.arrayContaining([
        expect.objectContaining({ key: 'anc_coverage|DistrictA' }),
      ]),
    );
    spy.mockRestore();
  });

  test('duplicate of a DIFFERENT metric is independently flagged', () => {
    const spy = jest.spyOn(console, 'info').mockImplementation(() => {});
    const after = applyEnhancementsToECharts(
      compound([
        { name: 'anc_coverage, DistrictA' },
        { name: 'anc_coverage, DistrictB' },
        { name: 'tb_cases, DistrictA' },
        { name: 'tb_cases, DistrictA' }, // dup within tb_cases
      ]),
      {},
    );
    expect(after.series).toHaveLength(3);
    spy.mockRestore();
  });

  test('different dims of the same prefix are NOT treated as duplicates', () => {
    const after = applyEnhancementsToECharts(
      compound([
        { name: 'anc_coverage, DistrictA' },
        { name: 'anc_coverage, DistrictB' },
        { name: 'anc_coverage, DistrictC' },
        { name: 'tb_cases, DistrictA' },
      ]),
      {},
    );
    expect(after.series).toHaveLength(4);
  });

  // ---- Opt-out + edge cases ---------------------------------------
  test('opt-out via dhis2_fx_nest_compound_series=false keeps original names', () => {
    const after = applyEnhancementsToECharts(
      compound([
        { name: 'anc_coverage, DistrictA' },
        { name: 'anc_coverage, DistrictB' },
        { name: 'tb_cases, DistrictA' },
      ]),
      { dhis2_fx_nest_compound_series: false },
    );
    expect(after.series[0].name).toBe('anc_coverage, DistrictA');
    expect(after.series[0].id).toBeUndefined();
  });

  test('< 2 series with shared prefix → no grouping, original names retained', () => {
    const after = applyEnhancementsToECharts(
      compound([
        { name: 'anc_coverage, DistrictA' },
        { name: 'tb_cases, DistrictA' },
      ]),
      {},
    );
    // Only one series per prefix — grouping not worth; names stay.
    expect(after.series[0].name).toBe('anc_coverage, DistrictA');
  });

  test('non-compound series (no "metric, dim" shape) are left alone', () => {
    const after = applyEnhancementsToECharts(
      {
        xAxis: { type: 'category' },
        yAxis: { type: 'value' },
        series: [
          { id: 'A', name: 'A', type: 'bar', data: [[0, 10]] },
          { id: 'B', name: 'B', type: 'bar', data: [[0, 20]] },
        ],
      },
      {},
    );
    expect(after.series[0].name).toBe('A');
    expect(after.series[1].name).toBe('B');
  });

  // ---- Idempotency ------------------------------------------------
  test('idempotent — a second pass over already-nested series is stable', () => {
    const once = applyEnhancementsToECharts(
      compound([
        { name: 'anc_coverage, DistrictA' },
        { name: 'anc_coverage, DistrictB' },
        { name: 'tb_cases, DistrictA' },
      ]),
      {},
    );
    // A re-run would see short names again (no comma) — grouping
    // detection returns false, no further rewrite.  IDs persist.
    const twice = applyEnhancementsToECharts(once, {});
    expect(twice.series.map((s: any) => s.id)).toEqual(
      once.series.map((s: any) => s.id),
    );
  });

  // ---- Export / tooltip hook --------------------------------------
  test("tooltip formatter surfaces the dim label alongside the prefix", () => {
    const after = applyEnhancementsToECharts(
      compound([
        { name: 'anc_coverage, DistrictA' },
        { name: 'anc_coverage, DistrictB' },
        { name: 'tb_cases, DistrictA' },
      ]),
      {},
    );
    expect(typeof after.tooltip?.formatter).toBe('function');
    const html = after.tooltip.formatter([
      {
        seriesId: '__dhis2_compound__/anc_coverage/DistrictA',
        seriesName: 'anc_coverage',
        __dhis2DimLabel: 'DistrictA',
        value: [0, 10],
        axisValueLabel: 'Jan',
      },
    ]);
    expect(html).toContain('anc_coverage / DistrictA');
  });
});
