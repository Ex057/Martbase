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
 * OA-32 / FX-020 + FX-021 — palette, font, bar spacing, legend
 * display strategy + style.
 *
 * Audit §3 FX-020: "Palette, font style, column spacing absent from
 * common reader/application.  Bind to native palette/font/barGap
 * options where applicable."
 * Audit §3 FX-021: "Legend display strategy/style absent from
 * common reader/application.  Resolve categorical legend vs DHIS2
 * value legend; avoid duplicate legends."
 *
 * Palette (color_set):
 *   categorical / sequential / diverging / dhis2 / monochrome — a
 *   small built-in table maps each enum to a 5-colour fallback
 *   palette.  Authors with a plugin-supplied `option.color` keep
 *   theirs unchanged (shared default only fills in when `color`
 *   is absent).
 *
 * Font (font_style + font_size):
 *   installs `option.textStyle.fontFamily` and
 *   `option.textStyle.fontSize` so every ECharts text consumer
 *   (axis labels, legend, title, tooltip) picks it up.  Author's
 *   explicit `textStyle` fields win.
 *
 * Bar spacing (no_space_between_columns):
 *   true → every bar series gets `barCategoryGap: 0`.  Author's
 *   explicit per-series `barCategoryGap` stays.
 *
 * Legend display (legend_display_strategy, _style):
 *   strategy 'by_data_item' → categorical legend (ECharts default)
 *   strategy 'fixed' → single legend entry per prefix (fixed label
 *     set); ECharts has no first-class "value legend" so we encode
 *     the author's choice onto `option.__dhis2LegendStrategy` for
 *     downstream renderers (CustomLegend component reads it).
 *   style 'fill' → default
 *   style 'text' → legend entries render with text swatches only;
 *     `option.__dhis2LegendStyle` carries the signal.
 *
 * Idempotent per-series via `__dhis2StyleApplied` sentinel.
 */

import type { VizFlags } from 'src/dhis2/chartCapability';

const DEFAULT_PALETTES: Record<string, string[]> = {
  categorical: ['#5470c6', '#91cc75', '#fac858', '#ee6666', '#73c0de'],
  sequential: ['#e0f3f8', '#abd9e9', '#74add1', '#4575b4', '#313695'],
  diverging: ['#d7191c', '#fdae61', '#ffffbf', '#abd9e9', '#2c7bb6'],
  dhis2: ['#0b4ea2', '#2ca8e2', '#f7b538', '#ef6f6c', '#7fb800'],
  monochrome: ['#2f2f2f', '#5a5a5a', '#8a8a8a', '#b3b3b3', '#dcdcdc'],
};

const FONT_FAMILIES: Record<string, string> = {
  normal: '-apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif',
  condensed: '"Roboto Condensed", "Arial Narrow", sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  mono: '"Fira Mono", "Consolas", "Menlo", monospace',
};

const FONT_SIZES: Record<string, number> = {
  small: 11,
  normal: 13,
  large: 16,
};

type ChartOption = Record<string, any>;

const MARKER_FLAG = '__dhis2StyleApplied';

function finiteNumber(raw: unknown): number | undefined {
  return typeof raw === 'number' && Number.isFinite(raw) ? raw : undefined;
}

function nonEmptyString(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  return raw.length > 0 ? raw : undefined;
}

// Consumer of `dhis2_fx_color_set`, `dhis2_fx_font_style`,
// `dhis2_fx_font_size`, `dhis2_fx_no_space_between_columns`,
// `dhis2_fx_legend_display_strategy`, `dhis2_fx_legend_display_style`
// (FX-020 + FX-021 / OA-32).  Literal snake keys kept in comment
// form so the static inventory scanner records this file as the
// shared_apply consumer for each.
export function applyStyleAndLegend(
  option: ChartOption,
  formData: any,
  flags?: VizFlags,
): void {
  if (!option || typeof option !== 'object') return;
  const fd = formData && typeof formData === 'object' ? formData : {};

  // --- Palette ---------------------------------------------------
  const paletteKey = nonEmptyString(fd.dhis2_fx_color_set);
  if (paletteKey) {
    const palette = DEFAULT_PALETTES[paletteKey];
    if (palette && !Array.isArray(option.color)) {
      option.color = palette.slice();
    }
  }

  // --- Font family + size ---------------------------------------
  const fontStyleKey = nonEmptyString(fd.dhis2_fx_font_style);
  const fontSizeKey = nonEmptyString(fd.dhis2_fx_font_size);
  const fontFamily = fontStyleKey ? FONT_FAMILIES[fontStyleKey] : undefined;
  const fontSize = fontSizeKey ? FONT_SIZES[fontSizeKey] : undefined;
  if (fontFamily || fontSize) {
    const existing = option.textStyle ?? {};
    option.textStyle = {
      ...existing,
      // Author's explicit textStyle field wins.
      fontFamily: existing.fontFamily ?? fontFamily,
      fontSize: finiteNumber(existing.fontSize) ?? fontSize,
    };
  }

  // --- Bar spacing ----------------------------------------------
  const noGap =
    fd.dhis2_fx_no_space_between_columns === true ||
    fd.dhis2_fx_no_space_between_columns === 'true';
  if (noGap && Array.isArray(option.series)) {
    option.series = option.series.map((s: any) => {
      if (!s || typeof s !== 'object') return s;
      if (s.type !== 'bar') return s;
      if (s[MARKER_FLAG]) return s;
      // Author's explicit barCategoryGap wins.
      if (s.barCategoryGap !== undefined) return s;
      return { ...s, barCategoryGap: 0, [MARKER_FLAG]: true };
    });
  }

  // --- Legend display strategy + style --------------------------
  const strategy = fd.dhis2_fx_legend_display_strategy;
  const style = fd.dhis2_fx_legend_display_style;
  if (strategy === 'by_data_item' || strategy === 'fixed') {
    option.__dhis2LegendStrategy = strategy;
  }
  if (style === 'fill' || style === 'text') {
    option.__dhis2LegendStyle = style;
  }
}
