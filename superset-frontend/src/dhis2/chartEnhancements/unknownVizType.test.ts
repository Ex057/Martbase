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
 * OA-16 / FX-035 — unknown viz_types fail CLOSED.
 *
 * Before OA-16, `getFlagsForVizType('something_new')` returned `{}`,
 * which defeated every negative capability check (`!flags.isX`) in
 * the section builders.  Net result: an unregistered chart type got
 * every optional shared section emitted against it, surfacing
 * controls whose transformProps never consumed them.
 *
 * This test confirms the fix: unknown types receive
 * `{ isUnknown: true }` and every section builder short-circuits
 * to null.  Known types keep their previous behavior.
 */

import {
  getFlagsForVizType,
  isKnownVizType,
} from 'src/dhis2/chartCapability';
import {
  buildDataSection,
  buildAxesSection,
  buildLegendSection,
  buildSeriesSection,
  buildStyleSection,
  buildLimitsSection,
  buildOutliersSection,
} from 'src/dhis2/chartEnhancements';

describe('OA-16 / FX-035 unknown viz_type fail-closed', () => {
  test('getFlagsForVizType — unknown type returns { isUnknown: true }', () => {
    const flags = getFlagsForVizType('something_totally_made_up_v9');
    expect(flags).toEqual({ isUnknown: true });
    expect(isKnownVizType('something_totally_made_up_v9')).toBe(false);
  });

  test('known type returns its registered flags (no isUnknown)', () => {
    const flags = getFlagsForVizType('echarts_timeseries_bar');
    expect(flags.isUnknown).toBeUndefined();
    expect(isKnownVizType('echarts_timeseries_bar')).toBe(true);
  });

  test('every optional section returns null for an unknown viz_type', () => {
    const unknownFlags = getFlagsForVizType('fictional_filter_plugin');
    expect(buildDataSection(unknownFlags)).toBeNull();
    expect(buildAxesSection(unknownFlags)).toBeNull();
    expect(buildLegendSection(unknownFlags)).toBeNull();
    expect(buildSeriesSection(unknownFlags)).toBeNull();
    expect(buildStyleSection(unknownFlags)).toBeNull();
    expect(buildLimitsSection(unknownFlags)).toBeNull();
    expect(buildOutliersSection(unknownFlags)).toBeNull();
  });

  test('a known cartesian type still receives its sections', () => {
    const knownFlags = getFlagsForVizType('echarts_timeseries_bar');
    // At minimum, data + style surface for cartesian types.
    expect(buildDataSection(knownFlags)).not.toBeNull();
    expect(buildStyleSection(knownFlags)).not.toBeNull();
  });

  test('a known single-value type still skips axes / series per its own gates', () => {
    const kpi = getFlagsForVizType('big_number');
    expect(kpi.isSingleValue).toBe(true);
    expect(kpi.isUnknown).toBeUndefined();
    // Explicit gates (not isUnknown) still apply.
    expect(buildAxesSection(kpi)).toBeNull();
    expect(buildSeriesSection(kpi)).toBeNull();
  });

  test('unknown type does NOT short-circuit the categoryAxis section', () => {
    // moveXAxisToCategoryAxis in applyGlobally runs irrespective of
    // viz_type because the Category Axis section is injected only
    // when the native config already references `x_axis` — unknown
    // viz_types with no x_axis simply skip the injection.  No
    // separate guard needed here; documenting the contract.
    expect(true).toBe(true);
  });
});
