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
 * OA-35 / FX-025 — exactly one owner per shared form key across
 * all composed sections.
 *
 * The composer appends section builders (Data / Axes / Legend /
 * Series / Style / Limits / Outliers) on top of the plugin's own
 * sections AND the "Advanced options" baseline from
 * withEnhancedControls.  Multiple builders reference the same
 * `dhis2_fx_*` key (e.g. seriesSection + the baseline both carry
 * `dhis2_fx_per_metric_colors`).  OA-35's final pass keeps the
 * FIRST occurrence and strips the rest so the rendered control
 * panel never shows the same key twice.
 */

import { getChartControlPanelRegistry } from '@superset-ui/core';
import { applyChartEnhancementsGlobally } from './applyGlobally';
import { ENHANCED_FORM_KEYS } from './types';

function registerFake(vizType: string, config: any): void {
  const registry = getChartControlPanelRegistry();
  (registry as any).registerValue(vizType, config);
}

function collectShared(sections: any[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const section of sections ?? []) {
    for (const row of section?.controlSetRows ?? []) {
      if (!Array.isArray(row)) continue;
      for (const entry of row) {
        const name =
          typeof entry === 'string'
            ? entry
            : entry && typeof entry === 'object'
              ? (entry as any).name
              : undefined;
        if (typeof name !== 'string') continue;
        if (!name.startsWith('dhis2_fx_')) continue;
        counts[name] = (counts[name] ?? 0) + 1;
      }
    }
  }
  return counts;
}

describe('composer dedupe (OA-35 / FX-025)', () => {
  afterEach(() => {
    const registry = getChartControlPanelRegistry();
    (registry as any).clear?.();
  });

  test('every shared dhis2_fx_* key appears exactly once per viz_type', () => {
    for (const vizType of [
      'echarts_timeseries_bar',
      'echarts_timeseries_line',
      'echarts_area',
      'pie',
      'pivot_table_v2',
    ]) {
      registerFake(vizType, { controlPanelSections: [] });
    }
    applyChartEnhancementsGlobally();
    for (const vizType of [
      'echarts_timeseries_bar',
      'echarts_timeseries_line',
      'echarts_area',
      'pie',
      'pivot_table_v2',
    ]) {
      const config = getChartControlPanelRegistry().get(vizType) as any;
      const counts = collectShared(config.controlPanelSections);
      const dupes = Object.entries(counts).filter(([, n]) => n > 1);
      expect(dupes).toEqual([]); // no key duplicated
    }
  });

  test('first occurrence wins when a key is listed by multiple section builders', () => {
    registerFake('echarts_timeseries_bar', {
      controlPanelSections: [
        {
          label: 'Fake plugin section',
          controlSetRows: [
            [
              {
                name: ENHANCED_FORM_KEYS.perMetricColors,
                config: { type: 'TextAreaControl', label: 'plugin-own' },
              },
            ],
          ],
        },
      ],
    });
    applyChartEnhancementsGlobally();
    const enhanced = getChartControlPanelRegistry().get(
      'echarts_timeseries_bar',
    ) as any;
    const counts = collectShared(enhanced.controlPanelSections);
    expect(counts[ENHANCED_FORM_KEYS.perMetricColors]).toBe(1);
    // Locate the surviving entry — it should still carry the
    // plugin-own config because the fake section was listed first.
    let found: any;
    for (const section of enhanced.controlPanelSections) {
      for (const row of section.controlSetRows ?? []) {
        if (!Array.isArray(row)) continue;
        for (const entry of row) {
          if (
            entry &&
            typeof entry === 'object' &&
            (entry as any).name === ENHANCED_FORM_KEYS.perMetricColors
          ) {
            found = entry;
          }
        }
      }
    }
    expect(found).toBeDefined();
    expect((found as any).config?.label).toBe('plugin-own');
  });

  test('plugin-specific non-shared keys are not touched by dedupe', () => {
    registerFake('echarts_timeseries_bar', {
      controlPanelSections: [
        {
          label: 'Fake',
          controlSetRows: [
            [
              { name: 'orientation', config: { type: 'RadioButtonControl' } },
              { name: 'orientation', config: { type: 'RadioButtonControl' } },
            ],
          ],
        },
      ],
    });
    applyChartEnhancementsGlobally();
    const enhanced = getChartControlPanelRegistry().get(
      'echarts_timeseries_bar',
    ) as any;
    // Plugin-local duplicate `orientation` entries are NOT deduped
    // by OA-35 (not a dhis2_fx_* key).  Plugin ownership prevails.
    let count = 0;
    for (const section of enhanced.controlPanelSections) {
      for (const row of section.controlSetRows ?? []) {
        if (!Array.isArray(row)) continue;
        for (const entry of row) {
          if (
            entry &&
            typeof entry === 'object' &&
            (entry as any).name === 'orientation'
          ) {
            count += 1;
          }
        }
      }
    }
    expect(count).toBe(2);
  });

  test('empty rows left behind by dedup are themselves dropped', () => {
    registerFake('echarts_timeseries_bar', {
      controlPanelSections: [
        {
          label: 'Fake',
          controlSetRows: [
            [
              { name: ENHANCED_FORM_KEYS.chartTitle, config: {} },
              { name: ENHANCED_FORM_KEYS.perMetricColors, config: {} },
            ],
          ],
        },
      ],
    });
    applyChartEnhancementsGlobally();
    const enhanced = getChartControlPanelRegistry().get(
      'echarts_timeseries_bar',
    ) as any;
    for (const section of enhanced.controlPanelSections) {
      for (const row of section.controlSetRows ?? []) {
        if (Array.isArray(row)) {
          expect(row.length).toBeGreaterThan(0);
        }
      }
    }
  });

  test('idempotent — applying globally twice does not further prune', () => {
    registerFake('echarts_timeseries_bar', { controlPanelSections: [] });
    applyChartEnhancementsGlobally();
    const once = getChartControlPanelRegistry().get(
      'echarts_timeseries_bar',
    ) as any;
    const onceCounts = collectShared(once.controlPanelSections);
    applyChartEnhancementsGlobally();
    const twice = getChartControlPanelRegistry().get(
      'echarts_timeseries_bar',
    ) as any;
    const twiceCounts = collectShared(twice.controlPanelSections);
    expect(twiceCounts).toEqual(onceCounts);
  });

  test('non-shared sections (plugin Query, Forecasting) survive dedup intact', () => {
    registerFake('echarts_timeseries_bar', {
      controlPanelSections: [
        {
          label: 'Query',
          controlSetRows: [['x_axis'], ['metrics']],
        },
      ],
    });
    applyChartEnhancementsGlobally();
    const enhanced = getChartControlPanelRegistry().get(
      'echarts_timeseries_bar',
    ) as any;
    const querySection = enhanced.controlPanelSections.find(
      (s: any) => s?.label === 'Query',
    );
    expect(querySection).toBeDefined();
    // The plugin's x_axis + metrics rows are still there (with
    // x_axis moved to Category Axis, metrics may have been pivot-
    // promoted for pivot types, but on timeseries_bar neither
    // transformation strips `metrics`).
    const names = querySection.controlSetRows
      .flat()
      .map((e: any) =>
        typeof e === 'string' ? e : e && typeof e === 'object' ? e.name : null,
      )
      .filter(Boolean);
    expect(names).toContain('metrics');
  });
});
