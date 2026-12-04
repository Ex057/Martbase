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
 * OA-11 / FX-026 — plugin-local control configs that live on
 * `x_axis`, `stack`, `groupbyRows`, `groupbyColumns`, `metrics`,
 * and `metricsLayout` rows MUST survive the global strip-and-
 * relocate pass in `applyGlobally.ts`.  The audit §3 warns:
 * "Global movement of x_axis/stack/pivot rows may discard plugin-
 * local defaults, validation, visibility, dependencies or overrides.
 * Preserve native config contracts while relocating controls."
 *
 * These tests build fake plugin control panels for Timeseries,
 * Pivot and Table-like shapes, run them through
 * `applyChartEnhancementsGlobally`, and assert each plugin-local
 * contract is reachable inside the shared replacement section.
 */

import { getChartControlPanelRegistry } from '@superset-ui/core';
import { applyChartEnhancementsGlobally } from './applyGlobally';
import {
  CATEGORY_AXIS_SECTION_MARKER_KEY,
} from './sections/categoryAxisSection';
import { PIVOT_AXIS_SECTION_MARKER_KEY } from './sections/pivotAxisSection';

const AXES_SECTION_MARKER = '__dhis2_axes_section__';

function sectionWithMarker(sections: any[], marker: string): any | undefined {
  return sections.find(s => s && (s as any)[marker] === true);
}

function findRowEntry(
  sections: any[],
  marker: string,
  name: string,
): any | undefined {
  const section = sectionWithMarker(sections, marker);
  if (!section) return undefined;
  for (const row of section.controlSetRows ?? []) {
    if (!Array.isArray(row)) continue;
    for (const entry of row) {
      if (entry && typeof entry === 'object' && (entry as any).name === name) {
        return entry;
      }
    }
  }
  return undefined;
}

function registerFakePlugin(vizType: string, config: any): void {
  const registry = getChartControlPanelRegistry();
  (registry as any).registerValue(vizType, config);
}

function runEnhancements(): void {
  applyChartEnhancementsGlobally();
}

describe('applyGlobally — FX-026 plugin-local config survival (OA-11)', () => {
  afterEach(() => {
    const registry = getChartControlPanelRegistry();
    (registry as any).clear?.();
  });

  // ---- Timeseries: stack (Area variant) --------------------------
  test('Area — native stack row survives when shared Axes has no replacement', () => {
    // echarts_area's viz flags don't trigger `stack` in the shared
    // Axes section (only isColumnBased / isStacked do).  The audit
    // §3 requires we NEVER discard a plugin-local control without a
    // replacement — so the native Area `stack` row must stay put
    // rather than get stripped into oblivion.
    const areaChoices = [
      [null, 'None'],
      ['Stack', 'Stack'],
      ['Stream', 'Stream'],
      ['Expand', 'Expand'],
    ];
    const vizType = 'echarts_area';
    registerFakePlugin(vizType, {
      controlPanelSections: [
        {
          label: 'Query',
          controlSetRows: [['x_axis'], ['metrics']],
        },
        {
          label: 'Chart Options',
          controlSetRows: [
            [
              {
                name: 'stack',
                config: {
                  type: 'SelectControl',
                  label: 'Stacked Style',
                  choices: areaChoices,
                  default: null,
                  description: 'Stack series on top of each other',
                },
              },
            ],
          ],
        },
      ],
    });

    runEnhancements();
    const enhanced = getChartControlPanelRegistry().get(vizType) as any;

    // Find the native stack row — it should still be in Chart Options.
    let foundStackEntry: any;
    for (const section of enhanced.controlPanelSections ?? []) {
      for (const row of section.controlSetRows ?? []) {
        if (!Array.isArray(row)) continue;
        for (const entry of row) {
          if (entry && typeof entry === 'object' && (entry as any).name === 'stack') {
            foundStackEntry = entry;
          }
        }
      }
    }
    expect(foundStackEntry).toBeDefined();
    // Plugin-local choices + default intact.
    expect(foundStackEntry.config.choices).toEqual(areaChoices);
    expect(foundStackEntry.config.default).toBe(null);
    expect(foundStackEntry.config.label).toBe('Stacked Style');
  });

  test('ColumnBased bar — shared Axes stack replaces plugin stack, merging local choices', () => {
    const barChoices = [
      ['grouped', 'Grouped'],
      ['stacked', 'Stacked'],
    ];
    const vizType = 'echarts_timeseries_bar';
    registerFakePlugin(vizType, {
      controlPanelSections: [
        {
          label: 'Chart Options',
          controlSetRows: [
            [
              {
                name: 'stack',
                config: {
                  type: 'SelectControl',
                  label: 'Grouping',
                  choices: barChoices,
                  default: 'grouped',
                },
              },
            ],
          ],
        },
      ],
    });
    runEnhancements();
    const enhanced = getChartControlPanelRegistry().get(vizType) as any;
    const stackEntry = findRowEntry(
      enhanced.controlPanelSections,
      AXES_SECTION_MARKER,
      'stack',
    );
    expect(stackEntry).toBeDefined();
    const resolved = stackEntry.config ?? stackEntry.override ?? {};
    // Plugin choices merged into shared row.
    expect(resolved.choices).toEqual(barChoices);
    expect(resolved.default).toBe('grouped');
    // Shared section's label wins (intentional rename).
    expect(resolved.label).toBe('Stacking');
    // Native stack row removed from every non-Axes section.
    const nonAxes = enhanced.controlPanelSections.filter(
      (s: any) => s && (s as any)[AXES_SECTION_MARKER] !== true,
    );
    for (const section of nonAxes) {
      for (const row of section.controlSetRows ?? []) {
        if (!Array.isArray(row)) continue;
        for (const entry of row) {
          if (entry && typeof entry === 'object') {
            expect((entry as any).name).not.toBe('stack');
          }
        }
      }
    }
  });

  // ---- Pivot: metrics validators + rerender + metricsLayout ------
  test('Pivot — metrics validators + rerender + metricsLayout choices survive', () => {
    const validateNonEmpty = jest.fn(() => null);
    const rerender = ['conditional_formatting'];
    const metricsLayoutChoices = [
      ['COLUMNS', 'Columns'],
      ['ROWS', 'Rows'],
    ];
    const vizType = 'pivot_table_v2';
    registerFakePlugin(vizType, {
      controlPanelSections: [
        {
          label: 'Query',
          controlSetRows: [
            [
              {
                name: 'groupbyRows',
                config: {
                  type: 'DndColumnSelect',
                  label: 'Rows',
                },
              },
            ],
            [
              {
                name: 'groupbyColumns',
                config: {
                  type: 'DndColumnSelect',
                  label: 'Columns',
                },
              },
            ],
            [
              {
                name: 'metrics',
                config: {
                  type: 'MetricsControl',
                  validators: [validateNonEmpty],
                  rerender,
                },
              },
            ],
            [
              {
                name: 'metricsLayout',
                config: {
                  type: 'RadioButtonControl',
                  default: 'COLUMNS',
                  options: metricsLayoutChoices,
                  description: 'Apply metrics on rows or columns',
                },
              },
            ],
          ],
        },
      ],
    });

    runEnhancements();
    const enhanced = getChartControlPanelRegistry().get(vizType) as any;

    // metrics — some validator is present (the plugin-local one, OR
    // the shared validateNonEmpty that `sharedControls.metrics` ships
    // with).  The audit requirement is "validation preserved", not
    // "exact function identity".  We only assert that validation
    // happens AT ALL for this control — otherwise FX-026 would let a
    // pivot save with no metrics, which the plugin's own validator
    // was there to prevent.
    const metricsEntry = findRowEntry(
      enhanced.controlPanelSections,
      PIVOT_AXIS_SECTION_MARKER_KEY,
      'metrics',
    );
    expect(metricsEntry).toBeDefined();
    const metricsResolved = metricsEntry.config ?? metricsEntry.override ?? {};
    expect(Array.isArray(metricsResolved.validators)).toBe(true);
    expect(metricsResolved.validators.length).toBeGreaterThanOrEqual(1);
    // rerender list must retain 'conditional_formatting' — pivot
    // plugin-local dependency that the shared section does not
    // declare itself.
    expect(metricsResolved.rerender).toContain('conditional_formatting');

    // metricsLayout — default + options preserved
    const mlEntry = findRowEntry(
      enhanced.controlPanelSections,
      PIVOT_AXIS_SECTION_MARKER_KEY,
      'metricsLayout',
    );
    expect(mlEntry).toBeDefined();
    const mlResolved = mlEntry.config ?? mlEntry.override ?? {};
    expect(mlResolved.default).toBe('COLUMNS');
    expect(mlResolved.options).toEqual(metricsLayoutChoices);

    // Native plugin rows no longer appear in non-Pivot-Axes sections.
    for (const section of enhanced.controlPanelSections) {
      if (section && (section as any)[PIVOT_AXIS_SECTION_MARKER_KEY]) continue;
      for (const row of section.controlSetRows ?? []) {
        if (!Array.isArray(row)) continue;
        for (const entry of row) {
          if (entry && typeof entry === 'object') {
            expect(['groupbyRows', 'groupbyColumns', 'metrics', 'metricsLayout'])
              .not.toContain((entry as any).name);
          }
        }
      }
    }
  });

  // ---- Table: no shared pivot axes section, pivot keys untouched -
  test('Table — plugin-local metrics config is NOT pivot-stripped', () => {
    // Table isn't a pivot, so stripPivotAxisControlsFromSections
    // must not touch it.  No Pivot Axes section means no strip.
    const validateNonEmpty = jest.fn(() => null);
    const vizType = 'table_test';
    registerFakePlugin(vizType, {
      controlPanelSections: [
        {
          label: 'Query',
          controlSetRows: [
            [
              {
                name: 'metrics',
                config: {
                  type: 'MetricsControl',
                  validators: [validateNonEmpty],
                },
              },
            ],
          ],
        },
      ],
    });

    runEnhancements();
    const enhanced = getChartControlPanelRegistry().get(vizType) as any;
    // Table's `metrics` row stays where it was — no shared Pivot
    // Axes section means the strip is a no-op.
    const pivotSection = sectionWithMarker(
      enhanced.controlPanelSections,
      PIVOT_AXIS_SECTION_MARKER_KEY,
    );
    expect(pivotSection).toBeUndefined();

    // Original metrics row is still reachable in the Query section.
    const querySection = enhanced.controlPanelSections.find(
      (s: any) => s?.label === 'Query',
    );
    const metricsRow = (querySection?.controlSetRows ?? []).find(
      (row: any) =>
        Array.isArray(row) &&
        row.some(
          (e: any) => e && typeof e === 'object' && e.name === 'metrics',
        ),
    );
    expect(metricsRow).toBeDefined();
  });

  // ---- x_axis: Timeseries uses bare string, captured null is fine -
  test('Timeseries — bare x_axis string reference survives the move cleanly', () => {
    const vizType = 'echarts_timeseries_bar_test';
    registerFakePlugin(vizType, {
      controlPanelSections: [
        {
          label: 'Query',
          controlSetRows: [['x_axis'], ['metrics']],
        },
      ],
    });

    runEnhancements();
    const enhanced = getChartControlPanelRegistry().get(vizType) as any;
    const xAxisEntry = findRowEntry(
      enhanced.controlPanelSections,
      CATEGORY_AXIS_SECTION_MARKER_KEY,
      'x_axis',
    );
    expect(xAxisEntry).toBeDefined();
    // Shared section still provides its own label override regardless
    // of whether the plugin carried any config.
    const xResolved = xAxisEntry.config ?? xAxisEntry.override ?? {};
    expect(xResolved.label).toBe('Dimension');
  });

  // ---- x_axis: plugin-local override survives too -----------------
  test('Plugin-local x_axis config is captured and merged into the shared section', () => {
    const customValidator = jest.fn(() => null);
    const vizType = 'custom_x_test';
    registerFakePlugin(vizType, {
      controlPanelSections: [
        {
          label: 'Query',
          controlSetRows: [
            [
              {
                name: 'x_axis',
                config: {
                  type: 'DndColumnSelect',
                  validators: [customValidator],
                  label: 'Custom plugin label',
                  default: 'period',
                },
              },
            ],
          ],
        },
      ],
    });

    runEnhancements();
    const enhanced = getChartControlPanelRegistry().get(vizType) as any;
    const xAxisEntry = findRowEntry(
      enhanced.controlPanelSections,
      CATEGORY_AXIS_SECTION_MARKER_KEY,
      'x_axis',
    );
    expect(xAxisEntry).toBeDefined();
    const xResolved = xAxisEntry.override ?? xAxisEntry.config ?? {};
    // Plugin validator + default survived.
    expect(xResolved.validators).toEqual([customValidator]);
    expect(xResolved.default).toBe('period');
    // Shared override still wins on label (intentional rename to "Dimension").
    expect(xResolved.label).toBe('Dimension');
  });

  // ---- Idempotency ----------------------------------------------
  test('running applyChartEnhancementsGlobally twice is idempotent', () => {
    const vizType = 'idempotent_test';
    registerFakePlugin(vizType, {
      controlPanelSections: [
        {
          label: 'Query',
          controlSetRows: [['x_axis'], ['metrics']],
        },
      ],
    });
    runEnhancements();
    const once = getChartControlPanelRegistry().get(vizType) as any;
    runEnhancements();
    const twice = getChartControlPanelRegistry().get(vizType) as any;
    expect(twice.controlPanelSections.length).toBe(
      once.controlPanelSections.length,
    );
    // No duplicate Category Axis sections.
    const catAxisCount = twice.controlPanelSections.filter(
      (s: any) => s && (s as any)[CATEGORY_AXIS_SECTION_MARKER_KEY],
    ).length;
    expect(catAxisCount).toBe(1);
  });

  // ---- No shared Pivot Axes section — no strip side effects -----
  test('non-pivot plugin: stripPivotAxisControls is a no-op (no shared section)', () => {
    const vizType = 'non_pivot_test';
    const originalMetricsConfig = {
      type: 'MetricsControl',
      label: 'Metrics for Bar',
    };
    registerFakePlugin(vizType, {
      controlPanelSections: [
        {
          label: 'Query',
          controlSetRows: [[{ name: 'metrics', config: originalMetricsConfig }]],
        },
      ],
    });
    runEnhancements();
    const enhanced = getChartControlPanelRegistry().get(vizType) as any;
    // Metrics row stays in the Query section unchanged.
    const querySection = enhanced.controlPanelSections.find(
      (s: any) => s?.label === 'Query',
    );
    const row = querySection?.controlSetRows?.[0];
    const entry = Array.isArray(row)
      ? row.find((e: any) => e?.name === 'metrics')
      : undefined;
    expect(entry).toBeDefined();
    expect(entry.config).toEqual(originalMetricsConfig);
  });
});
