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
  resolveStyle,
  resolveStyleWithSource,
} from './resolveStyle';

/**
 * OA-37 / FX-030 — resolveStyle precedence matrix.
 *
 * 16-cell truth table across the 4 layers (dashboard / authored /
 * native / shared), each independently present or absent.  The
 * resolver's contract is "first non-undefined wins; null is
 * explicit absence that still wins over lower layers".
 */
describe('resolveStyle (OA-37 / FX-030) precedence matrix', () => {
  // ---- All four layers present ------------------------------------
  test('all present → dashboard wins', () => {
    expect(
      resolveStyle({
        dashboard: 'd',
        authored: 'a',
        native: 'n',
        shared: 's',
      }),
    ).toBe('d');
  });

  // ---- 3-of-4 present --------------------------------------------
  test('no dashboard → authored wins', () => {
    expect(
      resolveStyle({ authored: 'a', native: 'n', shared: 's' }),
    ).toBe('a');
  });

  test('no authored → dashboard still wins when present', () => {
    expect(
      resolveStyle({ dashboard: 'd', native: 'n', shared: 's' }),
    ).toBe('d');
  });

  test('no native → dashboard still wins when present', () => {
    expect(
      resolveStyle({ dashboard: 'd', authored: 'a', shared: 's' }),
    ).toBe('d');
  });

  test('no shared → dashboard still wins when present', () => {
    expect(
      resolveStyle({ dashboard: 'd', authored: 'a', native: 'n' }),
    ).toBe('d');
  });

  // ---- 2-of-4 present ---------------------------------------------
  test('only authored + native → authored wins', () => {
    expect(resolveStyle({ authored: 'a', native: 'n' })).toBe('a');
  });

  test('only authored + shared → authored wins', () => {
    expect(resolveStyle({ authored: 'a', shared: 's' })).toBe('a');
  });

  test('only native + shared → native wins', () => {
    expect(resolveStyle({ native: 'n', shared: 's' })).toBe('n');
  });

  test('only dashboard + shared → dashboard wins', () => {
    expect(resolveStyle({ dashboard: 'd', shared: 's' })).toBe('d');
  });

  // ---- 1-of-4 present --------------------------------------------
  test('only shared → shared wins', () => {
    expect(resolveStyle({ shared: 's' })).toBe('s');
  });

  test('only native → native wins', () => {
    expect(resolveStyle({ native: 'n' })).toBe('n');
  });

  test('only authored → authored wins', () => {
    expect(resolveStyle({ authored: 'a' })).toBe('a');
  });

  test('only dashboard → dashboard wins', () => {
    expect(resolveStyle({ dashboard: 'd' })).toBe('d');
  });

  // ---- Zero layers ------------------------------------------------
  test('no layers → undefined', () => {
    expect(resolveStyle({})).toBeUndefined();
  });

  // ---- Explicit null ---------------------------------------------
  test('dashboard=null is "explicit absence"; still wins over lower layers', () => {
    expect(
      resolveStyle({
        dashboard: null,
        authored: 'a',
        native: 'n',
        shared: 's',
      }),
    ).toBeNull();
  });

  test('authored=null wins over native + shared', () => {
    expect(
      resolveStyle({
        authored: null,
        native: 'n',
        shared: 's',
      }),
    ).toBeNull();
  });
});

describe('resolveStyleWithSource — same matrix + source attribution', () => {
  test('reports dashboard when dashboard wins', () => {
    expect(
      resolveStyleWithSource({
        dashboard: 'd',
        authored: 'a',
        native: 'n',
        shared: 's',
      }),
    ).toEqual({ value: 'd', source: 'dashboard' });
  });

  test('reports authored when authored wins', () => {
    expect(resolveStyleWithSource({ authored: 'a' })).toEqual({
      value: 'a',
      source: 'authored',
    });
  });

  test('reports native when native wins', () => {
    expect(resolveStyleWithSource({ native: 'n', shared: 's' })).toEqual({
      value: 'n',
      source: 'native',
    });
  });

  test('reports shared when shared wins', () => {
    expect(resolveStyleWithSource({ shared: 's' })).toEqual({
      value: 's',
      source: 'shared',
    });
  });

  test("reports 'none' when no layer set", () => {
    expect(resolveStyleWithSource({})).toEqual({
      value: undefined,
      source: 'none',
    });
  });

  test("null still reports the originating source", () => {
    expect(
      resolveStyleWithSource({ authored: null, native: 'n' }),
    ).toEqual({ value: null, source: 'authored' });
  });
});

describe('resolveStyle generic type support', () => {
  test('works with number values', () => {
    expect(resolveStyle<number>({ native: 42, shared: 1 })).toBe(42);
  });

  test('works with object values', () => {
    const dashObj = { font: 'serif', size: 14 };
    const nativeObj = { font: 'sans', size: 12 };
    expect(
      resolveStyle<{ font: string; size: number }>({
        dashboard: dashObj,
        native: nativeObj,
      }),
    ).toBe(dashObj);
  });

  test('works with boolean values — false is treated as explicit (not fallthrough)', () => {
    // `false` is NOT undefined, so it wins over lower layers.
    expect(
      resolveStyle<boolean>({
        authored: false,
        native: true,
      }),
    ).toBe(false);
  });

  test('works with empty-string values — "" is explicit', () => {
    expect(resolveStyle<string>({ authored: '', native: 'n' })).toBe('');
  });

  test('works with zero values — 0 is explicit', () => {
    expect(resolveStyle<number>({ authored: 0, native: 10 })).toBe(0);
  });
});
