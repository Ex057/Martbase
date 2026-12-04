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

import {
  mapPivotAliases,
  wrapPivotTransformForTesting,
} from './applyPivotAliases';

describe('mapPivotAliases (OA-33 / FX-023)', () => {
  // ---- Direct aliasing -------------------------------------------
  test('T20 anchor — show_row_totals=true projects onto native rowTotals', () => {
    const out = mapPivotAliases({ dhis2_fx_show_row_totals: true });
    expect(out.rowTotals).toBe(true);
  });

  test('every alias key maps to its native camelCase target', () => {
    const out = mapPivotAliases({
      dhis2_fx_show_row_totals: true,
      dhis2_fx_show_column_totals: true,
      dhis2_fx_show_row_subtotals: false,
      dhis2_fx_show_column_subtotals: true,
    });
    expect(out.rowTotals).toBe(true);
    expect(out.colTotals).toBe(true);
    expect(out.rowSubTotals).toBe(false);
    expect(out.colSubTotals).toBe(true);
  });

  test("string 'true' / 'false' are coerced to booleans", () => {
    const out = mapPivotAliases({
      dhis2_fx_show_row_totals: 'true',
      dhis2_fx_show_column_subtotals: 'false',
    });
    expect(out.rowTotals).toBe(true);
    expect(out.colSubTotals).toBe(false);
  });

  // ---- Author native value wins ----------------------------------
  test('author-set native rowTotals wins over the DHIS2 alias', () => {
    const out = mapPivotAliases({
      dhis2_fx_show_row_totals: true,
      rowTotals: false, // explicit author choice
    });
    expect(out.rowTotals).toBe(false);
  });

  test('author-set native key preserved even when DHIS2 alias disagrees', () => {
    const out = mapPivotAliases({
      dhis2_fx_show_column_totals: false,
      colTotals: true,
    });
    expect(out.colTotals).toBe(true);
  });

  // ---- No-op ------------------------------------------------------
  test('absent DHIS2 keys → formData passed through verbatim', () => {
    const fd = { some_other_key: 'value' };
    expect(mapPivotAliases(fd)).toBe(fd);
  });

  test('null / empty raw value → no native key injected', () => {
    const out = mapPivotAliases({ dhis2_fx_show_row_totals: null });
    expect(out.rowTotals).toBeUndefined();
  });

  test('undefined formData → empty object', () => {
    expect(mapPivotAliases(undefined)).toEqual({});
  });

  // ---- Immutability ----------------------------------------------
  test('input formData never mutated', () => {
    const fd: Record<string, unknown> = {
      dhis2_fx_show_row_totals: true,
    };
    const snapshot = { ...fd };
    const out = mapPivotAliases(fd);
    expect(fd).toEqual(snapshot);
    expect(out).not.toBe(fd);
  });

  // ---- Unrelated keys pass through -------------------------------
  test('hide_empty / show_hierarchy / density pass through unchanged', () => {
    const fd = {
      dhis2_fx_hide_empty_rows: true,
      dhis2_fx_show_hierarchy: true,
      dhis2_fx_display_density: 'compact',
      dhis2_fx_show_row_totals: true,
    };
    const out = mapPivotAliases(fd);
    // These keys aren't aliased yet — passthrough until a follow-up
    // milestone threads them into the pivot render component.
    expect(out.dhis2_fx_hide_empty_rows).toBe(true);
    expect(out.dhis2_fx_show_hierarchy).toBe(true);
    expect(out.dhis2_fx_display_density).toBe('compact');
    expect(out.rowTotals).toBe(true);
  });
});

describe('wrapPivotTransformForTesting (OA-33 integration)', () => {
  // Simulated pivot transform that reports what native keys it saw.
  const spyTransform = (chartProps: any) => ({
    nativeFlags: {
      rowTotals: chartProps.formData?.rowTotals,
      colTotals: chartProps.formData?.colTotals,
      rowSubTotals: chartProps.formData?.rowSubTotals,
      colSubTotals: chartProps.formData?.colSubTotals,
    },
  });

  test('wrapped transform receives mapped formData', () => {
    const wrapped = wrapPivotTransformForTesting(spyTransform as any);
    const result = wrapped({
      formData: { dhis2_fx_show_row_totals: true, dhis2_fx_show_column_totals: true },
    } as any);
    expect(result.nativeFlags.rowTotals).toBe(true);
    expect(result.nativeFlags.colTotals).toBe(true);
  });

  test('wrapper does not mutate the input chartProps', () => {
    const wrapped = wrapPivotTransformForTesting(spyTransform as any);
    const chartProps = {
      formData: { dhis2_fx_show_row_totals: true },
    };
    const snapshot = JSON.stringify(chartProps);
    wrapped(chartProps as any);
    expect(JSON.stringify(chartProps)).toBe(snapshot);
  });

  test('both formData and rawFormData receive the mapped shape', () => {
    const wrapped = wrapPivotTransformForTesting(
      ((chartProps: any) => ({
        formData: chartProps.formData,
        rawFormData: chartProps.rawFormData,
      })) as any,
    );
    const result: any = wrapped({
      formData: { dhis2_fx_show_row_totals: true },
      rawFormData: { dhis2_fx_show_row_totals: true },
    } as any);
    expect(result.formData.rowTotals).toBe(true);
    expect(result.rawFormData.rowTotals).toBe(true);
  });

  test('transform passes through verbatim when no DHIS2 alias is set', () => {
    const originalChartProps = { formData: { metric: 'x' } };
    const wrapped = wrapPivotTransformForTesting(
      ((chartProps: any) => chartProps) as any,
    );
    const result: any = wrapped(originalChartProps as any);
    expect(result).toBe(originalChartProps);
  });
});
