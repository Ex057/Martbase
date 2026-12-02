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
 * Dark-mode-aware palette resolver.
 *
 * Reads the Superset theme and returns a 12-swatch categorical palette
 * plus a 9-step linear sequence that reads legibly on dark surfaces.
 * When the theme is light or absent, returns the standard Superset
 * palette unchanged so existing light-mode charts stay pixel-identical.
 */

export type DhisPalette = {
  categorical: string[];
  linear: string[];
  isDark: boolean;
};

type ThemeLike = {
  isDark?: boolean;
  colorScheme?: string;
  colors?: Record<string, any>;
};

// Tuned for dark backgrounds — slightly brighter hues than the default
// Superset palette so series stand off the canvas.
const DARK_CATEGORICAL = [
  '#4FC3F7',
  '#FF8A80',
  '#CE93D8',
  '#FFD54F',
  '#A5D6A7',
  '#FFAB91',
  '#80DEEA',
  '#BCAAA4',
  '#F48FB1',
  '#90CAF9',
  '#FFF59D',
  '#B39DDB',
];

const DARK_LINEAR = [
  '#2E3C53',
  '#2F4A72',
  '#305990',
  '#3269AE',
  '#3379CE',
  '#5188D5',
  '#6E97DC',
  '#8CA6E4',
  '#A9B5EB',
];

const LIGHT_CATEGORICAL = [
  '#1F77B4',
  '#FF7F0E',
  '#2CA02C',
  '#D62728',
  '#9467BD',
  '#8C564B',
  '#E377C2',
  '#7F7F7F',
  '#BCBD22',
  '#17BECF',
  '#AEC7E8',
  '#FFBB78',
];

const LIGHT_LINEAR = [
  '#F7FBFF',
  '#DEEBF7',
  '#C6DBEF',
  '#9ECAE1',
  '#6BAED6',
  '#4292C6',
  '#2171B5',
  '#08519C',
  '#08306B',
];

export function isDarkTheme(theme: ThemeLike | undefined): boolean {
  if (!theme) return false;
  if (typeof theme.isDark === 'boolean') return theme.isDark;
  // Heuristic: look at the grayscale.base brightness. If the token is
  // closer to #000 than #fff, assume dark.
  const base = theme.colors?.grayscale?.base;
  if (typeof base === 'string') {
    const hex = base.replace('#', '');
    if (hex.length === 6) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      return r + g + b < 128 * 3;
    }
  }
  return false;
}

export function readDarkModePalette(theme: ThemeLike | undefined): DhisPalette {
  const dark = isDarkTheme(theme);
  return {
    categorical: dark ? DARK_CATEGORICAL : LIGHT_CATEGORICAL,
    linear: dark ? DARK_LINEAR : LIGHT_LINEAR,
    isDark: dark,
  };
}
