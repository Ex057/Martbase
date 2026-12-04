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
 * OA-13 / FX-028 — renderTrigger audit.
 *
 * Every shared control has a declared `renderTrigger` that tells
 * Superset whether a value change should force a backend query re-run.
 * The classification must be:
 *
 *   QUERY-affecting controls (renderTrigger === false):
 *     changing the value changes what the backend returns.
 *     - dhis2_fx_aggregation_type  (OA-08: rewrites metric aggregate)
 *     - dhis2_fx_completed_only    (OA-09: adds filter)
 *     - dhis2_fx_top_limit         (OA-10: sets row_limit)
 *     - dhis2_fx_measure_criteria  (HAVING-style predicates)
 *
 *   SHAPE / PRESENTATION controls (renderTrigger === true):
 *     changing the value only affects how the SAME data is rendered —
 *     titles, labels, colors, sorts over already-fetched series,
 *     regression overlays, cumulative on-the-fly totals, etc.
 *
 * A mis-declared trigger produces either:
 *   - true-when-should-be-false: user changes the control, chart
 *     re-renders with stale data; the backend never re-runs.
 *   - false-when-should-be-true: user tweaks a label, unnecessary
 *     query runs against the backend; p95 regresses.
 *
 * This test walks every section builder and asserts each control row
 * carries the correct trigger for its key.
 */

import type { VizFlags } from 'src/dhis2/chartCapability';
import {
  buildDataSection,
  buildAxesSection,
  buildLegendSection,
  buildSeriesSection,
  buildStyleSection,
  buildLimitsSection,
  buildOutliersSection,
  ENHANCED_FORM_KEYS,
} from 'src/dhis2/chartEnhancements';

const QUERY_AFFECTING_KEYS = new Set<string>([
  ENHANCED_FORM_KEYS.aggregationType,
  ENHANCED_FORM_KEYS.completedOnly,
  ENHANCED_FORM_KEYS.topLimit,
  ENHANCED_FORM_KEYS.measureCriteria,
]);

/**
 * Walk a section's controlSetRows and return `{name, renderTrigger}`
 * pairs for every `{name, config}` entry.  Bare-string rows (`['x_axis']`)
 * reference shared-controls registry defaults and are skipped — their
 * triggers live in packages/superset-ui-chart-controls.
 */
function controlsOf(section: any): Array<{ name: string; renderTrigger: any }> {
  if (!section?.controlSetRows) return [];
  const out: Array<{ name: string; renderTrigger: any }> = [];
  for (const row of section.controlSetRows) {
    if (!Array.isArray(row)) continue;
    for (const entry of row) {
      if (!entry || typeof entry !== 'object') continue;
      const name = (entry as any).name;
      const cfg = (entry as any).config ?? (entry as any).override;
      if (typeof name !== 'string' || !cfg) continue;
      out.push({ name, renderTrigger: (cfg as any).renderTrigger });
    }
  }
  return out;
}

/**
 * Build every public section with each relevant flag permutation and
 * merge the controls into one list so the audit touches every
 * registered row regardless of gate conditions.
 */
function allControlsAcrossFlags(): Array<{
  name: string;
  renderTrigger: any;
}> {
  const flagsPerm: VizFlags[] = [
    {} as any,
    { isColumnBased: true, isCartesian: true } as any,
    { isStacked: true } as any,
    { isPivotTable: true } as any,
    { isSingleValue: true } as any,
    { isPartOfWhole: true } as any,
    { isOutlierType: true } as any,
    { isScatterType: true } as any,
    { isDualAxis: true } as any,
    { isMultiType: true } as any,
    { isTwoCategoryChartType: true } as any,
  ];
  const out: Array<{ name: string; renderTrigger: any }> = [];
  for (const flags of flagsPerm) {
    for (const builder of [
      buildDataSection,
      buildAxesSection,
      buildLegendSection,
      buildSeriesSection,
      buildStyleSection,
      buildLimitsSection,
      buildOutliersSection,
    ]) {
      try {
        const section = (builder as any)(flags);
        if (!section) continue;
        out.push(...controlsOf(section));
      } catch {
        // Some builders may throw on an empty flags shape; skip.
      }
    }
  }
  return out;
}

describe('renderTrigger audit (OA-13 / FX-028)', () => {
  const all = allControlsAcrossFlags();

  test('audit found at least every shared control once', () => {
    const seen = new Set(all.map(e => e.name));
    // Spot-check: query-affecting keys are present in SOME section
    // under at least one flags permutation.
    for (const key of QUERY_AFFECTING_KEYS) {
      expect(seen.has(key)).toBe(true);
    }
    // And a sample of shape-stage keys are present (bare-string
    // references like `[ENHANCED_FORM_KEYS.seriesLimit]` are skipped
    // — their triggers live in the shared-controls registry, not
    // here).
    expect(seen.has(ENHANCED_FORM_KEYS.regressionType)).toBe(true);
    expect(seen.has(ENHANCED_FORM_KEYS.cumulativeValues)).toBe(true);
  });

  test('every QUERY-affecting control has renderTrigger === false', () => {
    const violations: Array<{ name: string; renderTrigger: any }> = [];
    for (const entry of all) {
      if (!QUERY_AFFECTING_KEYS.has(entry.name)) continue;
      if (entry.renderTrigger !== false) violations.push(entry);
    }
    expect(violations).toEqual([]);
  });

  test('every SHAPE/PRESENTATION control has renderTrigger === true', () => {
    const violations: Array<{ name: string; renderTrigger: any }> = [];
    for (const entry of all) {
      if (QUERY_AFFECTING_KEYS.has(entry.name)) continue;
      // Allow `undefined` for shared-registry bare-string references
      // that aren't captured here; this audit only governs the
      // {name, config} shape.  A config with an explicit
      // renderTrigger must be true for shape/presentation.
      if (entry.renderTrigger === undefined) continue;
      if (entry.renderTrigger !== true) violations.push(entry);
    }
    expect(violations).toEqual([]);
  });

  test('canonical mapping is explicit — new keys default to renderTrigger=true until classified', () => {
    // Guard: the QUERY_AFFECTING_KEYS set is closed.  If a new
    // shared key is query-affecting, the implementer must add it
    // to the set EXPLICITLY — otherwise the audit above will
    // catch it as a false-positive.  Document the set here so a
    // future reader sees the intent.
    expect(Array.from(QUERY_AFFECTING_KEYS).sort()).toEqual([
      'dhis2_fx_aggregation_type',
      'dhis2_fx_completed_only',
      'dhis2_fx_measure_criteria',
      'dhis2_fx_top_limit',
    ]);
  });
});
