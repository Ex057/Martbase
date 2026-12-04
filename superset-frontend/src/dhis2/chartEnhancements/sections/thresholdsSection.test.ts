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
 * OA-43 UI — Thresholds section builder.
 */

import { buildThresholdsSection } from './thresholdsSection';
import { getFlagsForVizType } from 'src/dhis2/chartCapability';
import { ENHANCED_FORM_KEYS } from '../types';

function build(vizType: string) {
  return buildThresholdsSection(vizType, getFlagsForVizType(vizType));
}

function controlNames(section: any): string[] {
  const names: string[] = [];
  for (const row of section.controlSetRows) {
    for (const entry of row) {
      if (entry?.name) names.push(entry.name);
    }
  }
  return names;
}

describe('buildThresholdsSection (OA-43 UI)', () => {
  test('returns null for unknown viz_types (fail-closed)', () => {
    const section = buildThresholdsSection('unknown_future_chart', {
      isUnknown: true,
    } as any);
    expect(section).toBeNull();
  });

  test('returns null for off-capability families (control_chart, sankey, word_cloud, filter_select)', () => {
    for (const vt of [
      'control_chart',
      'echarts_sankey',
      'echarts_graph',
      'echarts_tree',
      'word_cloud',
      'handlebars',
      'filter_select',
    ]) {
      expect(build(vt)).toBeNull();
    }
  });

  test('cartesian viz_types get a section with four controls', () => {
    const section = build('echarts_timeseries_bar');
    expect(section).not.toBeNull();
    expect(section.label).toBe('Thresholds');
    expect(section.expanded).toBe(false);
    const names = controlNames(section);
    expect(names).toEqual([
      ENHANCED_FORM_KEYS.thresholdMode,
      ENHANCED_FORM_KEYS.thresholdDirection,
      ENHANCED_FORM_KEYS.thresholds,
      ENHANCED_FORM_KEYS.thresholdFallbackColor,
    ]);
  });

  test('mode control has all four mode choices', () => {
    const section = build('echarts_timeseries_bar');
    const mode = section.controlSetRows[0][0];
    const choices = mode.config.choices.map((c: [string, string]) => c[0]);
    expect(choices).toEqual(['off', 'bands', 'line_only', 'point_coloring']);
    expect(mode.config.default).toBe('off');
    expect(mode.config.renderTrigger).toBe(true);
  });

  test('direction control gated on mode != off via visibility function', () => {
    const section = build('echarts_timeseries_bar');
    const direction = section.controlSetRows[1][0];
    const vis = direction.config.visibility;
    expect(typeof vis).toBe('function');
    // When mode is off → hidden.
    expect(
      vis({
        controls: {
          [ENHANCED_FORM_KEYS.thresholdMode]: { value: 'off' },
        },
      }),
    ).toBeFalsy();
    // When mode is bands → visible.
    expect(
      vis({
        controls: {
          [ENHANCED_FORM_KEYS.thresholdMode]: { value: 'bands' },
        },
      }),
    ).toBeTruthy();
  });

  test('thresholds JSON editor + fallback colour also gated on mode != off', () => {
    const section = build('echarts_timeseries_bar');
    const thresholds = section.controlSetRows[2][0];
    const fallback = section.controlSetRows[3][0];
    expect(typeof thresholds.config.visibility).toBe('function');
    expect(typeof fallback.config.visibility).toBe('function');
    for (const row of [thresholds, fallback]) {
      expect(
        row.config.visibility({
          controls: {
            [ENHANCED_FORM_KEYS.thresholdMode]: { value: 'point_coloring' },
          },
        }),
      ).toBeTruthy();
    }
  });

  test('thresholds editor uses the row-based ThresholdsEditor control (no JSON)', () => {
    const section = build('echarts_timeseries_bar');
    const thresholds = section.controlSetRows[2][0];
    expect(thresholds.config.type).toBe('ThresholdsEditor');
    expect(thresholds.config.default).toEqual([]);
    expect(thresholds.config.renderTrigger).toBe(true);
  });

  test('fallback-colour uses the ColorSwatchControl (no CSS typing)', () => {
    const section = build('echarts_timeseries_bar');
    const fallback = section.controlSetRows[3][0];
    expect(fallback.config.type).toBe('ColorSwatchControl');
    expect(fallback.config.default).toBe('');
  });

  test('description for mode mentions the capability-default mode', () => {
    const cartSection = build('echarts_timeseries_bar');
    expect(cartSection.controlSetRows[0][0].config.description).toContain(
      'bands',
    );
    const kpiSection = build('big_number');
    expect(kpiSection.controlSetRows[0][0].config.description).toContain(
      'point_coloring',
    );
    const gaugeSection = build('gauge_chart');
    expect(gaugeSection.controlSetRows[0][0].config.description).toContain(
      'bands',
    );
  });

  test('tabular viz_types get the section (tables consume cell background)', () => {
    for (const vt of ['table', 'pivot_table_v2', 'ag-grid-table']) {
      expect(build(vt)).not.toBeNull();
    }
  });

  test('KPI viz_types get the section', () => {
    for (const vt of [
      'big_number',
      'big_number_total',
      'comparison_kpi',
      'summary',
    ]) {
      expect(build(vt)).not.toBeNull();
    }
  });

  test('statistical viz_types (boxplot / histogram / violin) get the section', () => {
    for (const vt of ['box_plot', 'histogram_v2', 'violin_distribution']) {
      expect(build(vt)).not.toBeNull();
    }
  });

  test('map + heatmap viz_types get the section', () => {
    for (const vt of [
      'dhis2_map',
      'country_map',
      'world_map',
      'heatmap_v2',
      'cal_heatmap',
    ]) {
      expect(build(vt)).not.toBeNull();
    }
  });
});
