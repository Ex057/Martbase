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
 */

import { applyEnhancementsToECharts } from '../applyToECharts';

function barOption(): any {
  return {
    xAxis: { type: 'category' },
    yAxis: { type: 'value' },
    series: [
      { id: 'A', name: 'A', type: 'bar', data: [[0, 10]] },
      { id: 'B', name: 'B', type: 'bar', data: [[0, 20]] },
    ],
  };
}

describe('applyStyleAndLegend (OA-32 / FX-020 + FX-021)', () => {
  // ---- Palette ---------------------------------------------------
  test('T18 palette anchor — categorical palette installed when color is absent', () => {
    const after = applyEnhancementsToECharts(barOption(), {
      dhis2_fx_color_set: 'categorical',
    });
    expect(Array.isArray(after.color)).toBe(true);
    expect(after.color).toEqual([
      '#5470c6',
      '#91cc75',
      '#fac858',
      '#ee6666',
      '#73c0de',
    ]);
  });

  test('every palette key maps to a 5-color array', () => {
    for (const key of [
      'categorical',
      'sequential',
      'diverging',
      'dhis2',
      'monochrome',
    ]) {
      const after = applyEnhancementsToECharts(barOption(), {
        dhis2_fx_color_set: key,
      });
      expect(after.color).toHaveLength(5);
    }
  });

  test('author-supplied option.color preserved — palette never overrides', () => {
    const option = { ...barOption(), color: ['#custom1', '#custom2'] };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_color_set: 'categorical',
    });
    expect(after.color).toEqual(['#custom1', '#custom2']);
  });

  test('unknown palette key → no color installed', () => {
    const after = applyEnhancementsToECharts(barOption(), {
      dhis2_fx_color_set: 'nonexistent',
    });
    expect(after.color).toBeUndefined();
  });

  // ---- Font family + size ----------------------------------------
  test('T18 font anchor — font_size=large scales textStyle.fontSize', () => {
    const after = applyEnhancementsToECharts(barOption(), {
      dhis2_fx_font_size: 'large',
    });
    expect(after.textStyle.fontSize).toBe(16);
  });

  test('font_style=serif sets textStyle.fontFamily', () => {
    const after = applyEnhancementsToECharts(barOption(), {
      dhis2_fx_font_style: 'serif',
    });
    expect(after.textStyle.fontFamily).toContain('serif');
  });

  test('font_size + font_style combined', () => {
    const after = applyEnhancementsToECharts(barOption(), {
      dhis2_fx_font_style: 'mono',
      dhis2_fx_font_size: 'small',
    });
    expect(after.textStyle.fontFamily).toContain('monospace');
    expect(after.textStyle.fontSize).toBe(11);
  });

  test('author-supplied textStyle.fontFamily wins', () => {
    const option = {
      ...barOption(),
      textStyle: { fontFamily: 'Comic Sans MS' },
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_font_style: 'serif',
    });
    expect(after.textStyle.fontFamily).toBe('Comic Sans MS');
  });

  test('unknown font style / size → no textStyle installed', () => {
    const after = applyEnhancementsToECharts(barOption(), {
      dhis2_fx_font_style: 'nonsense',
    });
    expect(after.textStyle).toBeUndefined();
  });

  // ---- Bar spacing -----------------------------------------------
  test('no_space_between_columns=true → every bar series gets barCategoryGap: 0', () => {
    const after = applyEnhancementsToECharts(barOption(), {
      dhis2_fx_no_space_between_columns: true,
    });
    for (const s of after.series) {
      expect(s.barCategoryGap).toBe(0);
    }
  });

  test('author-supplied barCategoryGap wins (preserved)', () => {
    const option = barOption();
    option.series[0].barCategoryGap = '20%';
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_no_space_between_columns: true,
    });
    expect(after.series[0].barCategoryGap).toBe('20%');
    expect(after.series[1].barCategoryGap).toBe(0);
  });

  test('no_space_between_columns=false → bar gap untouched', () => {
    const after = applyEnhancementsToECharts(barOption(), {
      dhis2_fx_no_space_between_columns: false,
    });
    expect(after.series[0].barCategoryGap).toBeUndefined();
  });

  test('non-bar series (line) ignored by bar-gap applier', () => {
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [{ id: 'A', name: 'A', type: 'line', data: [[0, 10]] }],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_no_space_between_columns: true,
    });
    expect(after.series[0].barCategoryGap).toBeUndefined();
  });

  // ---- Legend display strategy + style ---------------------------
  test("T17 anchor — legendDisplayStrategy='fixed' stamps sentinel", () => {
    const after = applyEnhancementsToECharts(barOption(), {
      dhis2_fx_legend_display_strategy: 'fixed',
    });
    expect(after.__dhis2LegendStrategy).toBe('fixed');
  });

  test("strategy 'by_data_item' stamps the categorical sentinel", () => {
    const after = applyEnhancementsToECharts(barOption(), {
      dhis2_fx_legend_display_strategy: 'by_data_item',
    });
    expect(after.__dhis2LegendStrategy).toBe('by_data_item');
  });

  test("style 'text' stamps the text-only sentinel", () => {
    const after = applyEnhancementsToECharts(barOption(), {
      dhis2_fx_legend_display_style: 'text',
    });
    expect(after.__dhis2LegendStyle).toBe('text');
  });

  test('unknown strategy / style values ignored', () => {
    const after = applyEnhancementsToECharts(barOption(), {
      dhis2_fx_legend_display_strategy: 'bogus',
      dhis2_fx_legend_display_style: 'bogus',
    });
    expect(after.__dhis2LegendStrategy).toBeUndefined();
    expect(after.__dhis2LegendStyle).toBeUndefined();
  });

  // ---- Combined / no-op ------------------------------------------
  test('all style keys combined — every setting applied together', () => {
    const after = applyEnhancementsToECharts(barOption(), {
      dhis2_fx_color_set: 'dhis2',
      dhis2_fx_font_style: 'condensed',
      dhis2_fx_font_size: 'small',
      dhis2_fx_no_space_between_columns: true,
      dhis2_fx_legend_display_strategy: 'fixed',
      dhis2_fx_legend_display_style: 'fill',
    });
    expect(after.color).toHaveLength(5);
    expect(after.textStyle.fontSize).toBe(11);
    expect(after.textStyle.fontFamily).toContain('Condensed');
    expect(after.series[0].barCategoryGap).toBe(0);
    expect(after.__dhis2LegendStrategy).toBe('fixed');
    expect(after.__dhis2LegendStyle).toBe('fill');
  });

  test('no OA-32 keys set → option shape is unchanged for these keys', () => {
    const after = applyEnhancementsToECharts(barOption(), {});
    expect(after.color).toBeUndefined();
    expect(after.textStyle).toBeUndefined();
    expect(after.__dhis2LegendStrategy).toBeUndefined();
    expect(after.__dhis2LegendStyle).toBeUndefined();
  });

  // ---- Idempotency -----------------------------------------------
  test('idempotent — a second pass with same keys yields the same shape', () => {
    const fd = {
      dhis2_fx_color_set: 'categorical',
      dhis2_fx_no_space_between_columns: true,
    };
    const once = applyEnhancementsToECharts(barOption(), fd);
    const twice = applyEnhancementsToECharts(once, fd);
    expect(twice.color).toEqual(once.color);
    expect(twice.series[0].barCategoryGap).toBe(0);
  });
});
