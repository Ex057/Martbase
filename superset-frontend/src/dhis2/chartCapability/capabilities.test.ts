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
 * OA-19 / FX-006 + FX-008 — positive capability matrix.
 *
 * The exit criterion names these cells explicitly:
 *   - Filter plugin → every analytical cap false
 *   - Table        → supportsLimits=true, supportsRegression=false
 *   - Map          → supportsCompletionFilter=true, supportsNumericAxis=false
 *
 * This file pins those AND a broader matrix so any future
 * capability-derivation change surfaces as a visible regression.
 */

import {
  deriveCapabilities,
  getCapabilitiesForVizType,
  isFilterPluginVizType,
  isTemplateVizType,
  type VizCapabilities,
} from './capabilities';

describe('deriveCapabilities (OA-19 / FX-006 + FX-008)', () => {
  test('filter plugin → every analytical cap FALSE (T33 anchor)', () => {
    const caps = getCapabilitiesForVizType('filter_select');
    const expected: VizCapabilities = {
      supportsRegression: false,
      supportsCumulative: false,
      supportsLimits: false,
      supportsNumericAxis: false,
      supportsCompletionFilter: false,
      supportsThresholds: 'off',
    };
    expect(caps).toEqual(expected);
  });

  test('every declared filter-plugin viz_type fails closed', () => {
    for (const vt of [
      'filter_select',
      'filter_range',
      'filter_time',
      'filter_timegrain',
      'filter_timecolumn',
    ]) {
      const caps = getCapabilitiesForVizType(vt);
      expect(caps.supportsRegression).toBe(false);
      expect(caps.supportsCumulative).toBe(false);
      expect(caps.supportsLimits).toBe(false);
      expect(caps.supportsNumericAxis).toBe(false);
      expect(caps.supportsCompletionFilter).toBe(false);
      expect(isFilterPluginVizType(vt)).toBe(true);
    }
  });

  test('unknown viz_type → every cap FALSE (OA-16 fail-closed contract)', () => {
    const caps = getCapabilitiesForVizType('some_future_chart_v3');
    expect(caps.supportsRegression).toBe(false);
    expect(caps.supportsCumulative).toBe(false);
    expect(caps.supportsLimits).toBe(false);
    expect(caps.supportsNumericAxis).toBe(false);
    expect(caps.supportsCompletionFilter).toBe(false);
  });

  test('table → supportsLimits=true, supportsRegression=false (T33 anchor)', () => {
    const caps = getCapabilitiesForVizType('table');
    expect(caps.supportsLimits).toBe(true);
    expect(caps.supportsRegression).toBe(false);
  });

  test('pivot table → supportsLimits=true, no axes, no regression', () => {
    const caps = getCapabilitiesForVizType('pivot_table_v2');
    expect(caps.supportsLimits).toBe(true);
    expect(caps.supportsRegression).toBe(false);
    expect(caps.supportsNumericAxis).toBe(false);
  });

  test('map → supportsCompletionFilter=true, supportsNumericAxis=false (T33 anchor)', () => {
    const caps = getCapabilitiesForVizType('dhis2_map');
    expect(caps.supportsCompletionFilter).toBe(true);
    expect(caps.supportsNumericAxis).toBe(false);
    expect(caps.supportsRegression).toBe(false);
  });

  test('big_number → supportsCumulative=false, supportsLimits=false (single value)', () => {
    const caps = getCapabilitiesForVizType('big_number');
    expect(caps.supportsCumulative).toBe(false);
    expect(caps.supportsLimits).toBe(false);
    expect(caps.supportsRegression).toBe(false);
    // Big Number can still filter by completion metadata.
    expect(caps.supportsCompletionFilter).toBe(true);
  });

  test('timeseries bar → every analytical cap TRUE', () => {
    const caps = getCapabilitiesForVizType('echarts_timeseries_bar');
    expect(caps.supportsRegression).toBe(true);
    expect(caps.supportsCumulative).toBe(true);
    expect(caps.supportsLimits).toBe(true);
    expect(caps.supportsNumericAxis).toBe(true);
    expect(caps.supportsCompletionFilter).toBe(true);
  });

  test('pie → no regression / cumulative, still supports limits + completion', () => {
    const caps = getCapabilitiesForVizType('pie');
    expect(caps.supportsRegression).toBe(false);
    expect(caps.supportsCumulative).toBe(false);
    expect(caps.supportsLimits).toBe(true);
    expect(caps.supportsCompletionFilter).toBe(true);
    // Pie has no cartesian axes.
    expect(caps.supportsNumericAxis).toBe(false);
  });

  test('scatter → no regression fit (its own analysis path), still numeric axis', () => {
    const caps = getCapabilitiesForVizType('echarts_timeseries_scatter');
    expect(caps.supportsRegression).toBe(false);
    expect(caps.supportsCumulative).toBe(false);
    expect(caps.supportsNumericAxis).toBe(true);
    expect(caps.supportsLimits).toBe(true);
  });

  test('radar → no regression (angular axes, not time-ordered)', () => {
    const caps = getCapabilitiesForVizType('radar');
    expect(caps.supportsRegression).toBe(false);
    expect(caps.supportsCumulative).toBe(false);
  });

  test('handlebars template → only completion filter', () => {
    const caps = getCapabilitiesForVizType('handlebars');
    expect(isTemplateVizType('handlebars')).toBe(true);
    expect(caps.supportsCompletionFilter).toBe(true);
    expect(caps.supportsRegression).toBe(false);
    expect(caps.supportsCumulative).toBe(false);
    expect(caps.supportsLimits).toBe(false);
    expect(caps.supportsNumericAxis).toBe(false);
  });

  test('deriveCapabilities accepts pre-resolved flags as 2nd arg', () => {
    const derived = deriveCapabilities('echarts_timeseries_bar', {
      isColumnBased: true,
    });
    expect(derived.supportsRegression).toBe(true);
    expect(derived.supportsCumulative).toBe(true);
  });
});
