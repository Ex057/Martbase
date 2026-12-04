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
 * OA-46 — table / pivot threshold cell formatting.
 */

import {
  buildCellStyle,
  buildCellStyleFromFormData,
  resolveCellBackgroundColor,
  resolveCellBackgroundColorFromSpec,
} from './resolveCellStyle';
import { readThresholdSpec, THRESHOLD_FORM_KEYS } from './thresholds';

const PIVOT_FD = {
  [THRESHOLD_FORM_KEYS.mode]: 'point_coloring',
  [THRESHOLD_FORM_KEYS.thresholds]: [
    { id: 'low', value: 50, color: '#fee' },
    { id: 'high', value: 80, color: '#fcc' },
  ],
};

describe('resolveCellBackgroundColor (OA-46)', () => {
  test('mode=off → undefined', () => {
    expect(resolveCellBackgroundColor({}, 75)).toBeUndefined();
  });

  test('T28 anchor: 3×3 pivot with [{50:#fee},{80:#fcc}] → correct bg per cell', () => {
    const grid = [
      [10, 30, 45],
      [55, 60, 70],
      [82, 90, 120],
    ];
    const expected = [
      [undefined, undefined, undefined],
      ['#fee', '#fee', '#fee'],
      ['#fcc', '#fcc', '#fcc'],
    ];
    for (let r = 0; r < grid.length; r += 1) {
      for (let c = 0; c < grid[r].length; c += 1) {
        expect(resolveCellBackgroundColor(PIVOT_FD, grid[r][c])).toBe(
          expected[r][c],
        );
      }
    }
  });

  test('value at threshold boundary falls in that band (>= default)', () => {
    expect(resolveCellBackgroundColor(PIVOT_FD, 50)).toBe('#fee');
    expect(resolveCellBackgroundColor(PIVOT_FD, 80)).toBe('#fcc');
  });

  test('operator > excludes the boundary exact value', () => {
    const fd = {
      [THRESHOLD_FORM_KEYS.mode]: 'point_coloring',
      [THRESHOLD_FORM_KEYS.thresholds]: [
        { id: 'strict', value: 50, color: '#fee', operator: '>' },
      ],
    };
    expect(resolveCellBackgroundColor(fd, 50)).toBeUndefined();
    expect(resolveCellBackgroundColor(fd, 51)).toBe('#fee');
  });

  test('numeric strings are coerced (pivot often serializes numbers as strings)', () => {
    expect(resolveCellBackgroundColor(PIVOT_FD, '60')).toBe('#fee');
    expect(resolveCellBackgroundColor(PIVOT_FD, '85')).toBe('#fcc');
  });

  test('non-numeric strings (headers, labels) → undefined', () => {
    expect(resolveCellBackgroundColor(PIVOT_FD, 'Total')).toBeUndefined();
    expect(resolveCellBackgroundColor(PIVOT_FD, '')).toBeUndefined();
    expect(resolveCellBackgroundColor(PIVOT_FD, '   ')).toBeUndefined();
  });

  test('null / undefined cells → undefined', () => {
    expect(resolveCellBackgroundColor(PIVOT_FD, null)).toBeUndefined();
    expect(resolveCellBackgroundColor(PIVOT_FD, undefined)).toBeUndefined();
  });

  test('boolean + object cells → undefined', () => {
    expect(resolveCellBackgroundColor(PIVOT_FD, true)).toBeUndefined();
    expect(resolveCellBackgroundColor(PIVOT_FD, {})).toBeUndefined();
    expect(resolveCellBackgroundColor(PIVOT_FD, [])).toBeUndefined();
  });

  test('NaN / Infinity → undefined', () => {
    expect(resolveCellBackgroundColor(PIVOT_FD, NaN)).toBeUndefined();
    expect(resolveCellBackgroundColor(PIVOT_FD, Infinity)).toBeUndefined();
    expect(resolveCellBackgroundColor(PIVOT_FD, '-Infinity')).toBeUndefined();
  });

  test('below-lowest value with fallbackColor → fallback', () => {
    const fd = { ...PIVOT_FD, [THRESHOLD_FORM_KEYS.fallbackColor]: '#eef' };
    expect(resolveCellBackgroundColor(fd, 10)).toBe('#eef');
    // Still the band colour when inside a band.
    expect(resolveCellBackgroundColor(fd, 60)).toBe('#fee');
  });

  test('below-lowest without fallbackColor → undefined', () => {
    expect(resolveCellBackgroundColor(PIVOT_FD, 10)).toBeUndefined();
  });

  test('direction value is passthrough (colours already encode intent)', () => {
    const higher = { ...PIVOT_FD, [THRESHOLD_FORM_KEYS.direction]: 'higher_is_better' };
    const lower = { ...PIVOT_FD, [THRESHOLD_FORM_KEYS.direction]: 'lower_is_better' };
    // Colours map identically — direction is metadata, not inversion.
    expect(resolveCellBackgroundColor(higher, 60)).toBe(
      resolveCellBackgroundColor(lower, 60),
    );
  });

  test('line_only mode still returns a colour for table surfaces', () => {
    // Table cells don't have a "line" axis, so a non-off mode should
    // still produce a colour.  The spec's mode='off' is the ONLY
    // state that disables cell colouring.
    const fd = { ...PIVOT_FD, [THRESHOLD_FORM_KEYS.mode]: 'line_only' };
    expect(resolveCellBackgroundColor(fd, 60)).toBe('#fee');
  });
});

describe('resolveCellBackgroundColorFromSpec (OA-46)', () => {
  test('accepts a pre-resolved spec — avoids re-reading form_data per cell', () => {
    const spec = readThresholdSpec(PIVOT_FD);
    expect(resolveCellBackgroundColorFromSpec(spec, 60)).toBe('#fee');
    expect(resolveCellBackgroundColorFromSpec(spec, 90)).toBe('#fcc');
  });
});

describe('buildCellStyle (OA-46)', () => {
  const spec = readThresholdSpec(PIVOT_FD);

  test('returns undefined when no colour matches', () => {
    expect(buildCellStyle(spec, 10)).toBeUndefined();
  });

  test('returns { backgroundColor } for a matching cell', () => {
    expect(buildCellStyle(spec, 60)).toEqual({ backgroundColor: '#fee' });
    expect(buildCellStyle(spec, 90)).toEqual({ backgroundColor: '#fcc' });
  });

  test('never sets text properties (text format stays authoritative)', () => {
    const style = buildCellStyle(spec, 60);
    expect(style?.color).toBeUndefined();
    expect(style?.fontWeight).toBeUndefined();
    expect(style?.textAlign).toBeUndefined();
  });

  test('returns undefined for non-numeric value', () => {
    expect(buildCellStyle(spec, 'Total')).toBeUndefined();
  });
});

describe('buildCellStyleFromFormData (OA-46)', () => {
  test('convenience wrapper reads form_data each call', () => {
    expect(buildCellStyleFromFormData(PIVOT_FD, 60)).toEqual({
      backgroundColor: '#fee',
    });
  });

  test('reactive to form_data edits — new spec, new colour', () => {
    const edited = {
      [THRESHOLD_FORM_KEYS.mode]: 'point_coloring',
      [THRESHOLD_FORM_KEYS.thresholds]: [
        { id: 'a', value: 50, color: '#111' },
      ],
    };
    expect(buildCellStyleFromFormData(edited, 60)).toEqual({
      backgroundColor: '#111',
    });
  });
});
