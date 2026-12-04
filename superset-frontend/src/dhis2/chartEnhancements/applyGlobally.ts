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
 * ``applyChartEnhancementsGlobally`` iterates every registered chart
 * plugin and rewrites its ``controlPanel`` with the shared advanced
 * section plus — for every statistically supported chart — a prominent
 * "Data Variables" section exposing the Selected-variables toggle.
 *
 * Call this once after plugin registration (e.g. at the end of
 * MainPreset's constructor). The control-panel registry allows
 * overwrite, so the enhanced config seamlessly replaces the original —
 * and the HOFs are idempotent, so calling the installer more than once
 * never duplicates a section.
 */

import { getChartControlPanelRegistry } from '@superset-ui/core';
import { withEnhancedControls } from './withEnhancedControls';
import { getOptionsByType } from './optionsComposer';
import {
  buildCategoryAxisSection,
  buildSmallMultiplesSection,
  CATEGORY_AXIS_SECTION_MARKER_KEY,
  SMALL_MULTIPLES_SECTION_MARKER_KEY,
} from './sections/categoryAxisSection';
import {
  PIVOT_AXIS_FORM_KEYS,
  PIVOT_AXIS_SECTION_MARKER_KEY,
} from './sections/pivotAxisSection';

/**
 * Charts whose transformProps already call preprocessForVariableAxis.
 * Each entry is a registered viz_type key; keep in sync with the files
 * that import preprocessForVariableAxis from src/dhis2/chartCapability.
 */
const DATA_VARIABLES_ELIGIBLE_VIZ_TYPES: ReadonlySet<string> = new Set([
  // Cartesian + distribution
  'echarts_timeseries',
  'echarts_timeseries_bar',
  'echarts_timeseries_line',
  'echarts_timeseries_smooth',
  'echarts_timeseries_step',
  'echarts_timeseries_scatter',
  'echarts_area',
  'mixed_timeseries',
  'waterfall',
  'heatmap_v2',
  'histogram_v2',
  'box_plot',
  // Composition / hierarchy
  'pie',
  'funnel',
  'treemap_v2',
  'sunburst_v2',
  // Tables / KPI / specialised — bridge wired via DHIS2 Charts
  'summary',
  'marquee_kpi',
  'slideshow',
  'cohort_cascade',
]);

export { DATA_VARIABLES_ELIGIBLE_VIZ_TYPES };

/**
 * Section labels we remove outright. "Series breakdown" (ex "Compare
 * regions") duplicated what Dimensions + Filters already provide:
 *   - Dimensions: group series by column value (all values)
 *   - Filters: restrict to specific values
 * The custom control also conflicted with Data Variables auto-trigger,
 * showing __dhis2_value as every series name when both were active.
 * Saved charts keep their stored dhis2_region_series payload — the
 * buildQuery helpers still honour it — but new charts no longer have
 * the UI to set it.
 */
const SECTIONS_TO_REMOVE: ReadonlySet<string> = new Set([
  'Series breakdown',
  'Compare regions',
]);

/**
 * Strip the ``adhoc_filters`` row from every section of a control
 * panel. DHIS2's "Filters" section (dhis2DataFiltersSection) now
 * owns the adhoc_filters row so the Data tab shows exactly one
 * Filters section; this helper removes the duplicate that plugin
 * Query sections would otherwise render.
 */
function dropRemovedSections(config: any): any {
  if (!config?.controlPanelSections) return config;
  const sections = (config.controlPanelSections as any[]).filter(section => {
    const label = typeof section?.label === 'string' ? section.label : '';
    return !SECTIONS_TO_REMOVE.has(label);
  });
  return { ...config, controlPanelSections: sections };
}

/**
 * Strip custom DHIS2 column-filter rows and duplicate adhoc_filters
 * rows from every section OTHER than the central "Filters" section.
 *
 * Filters section owns the single authoritative adhoc_filters row —
 * everywhere else we remove:
 *   - dhis2_column_filters  (legacy DHIS2 custom picker)
 *   - duplicate adhoc_filters (some plugins also list it inside Query)
 */
const NAMES_TO_DEDUPE: ReadonlySet<string> = new Set([
  'dhis2_column_filters',
  'adhoc_filters',
]);
function stripAdhocFiltersFromSections(config: any): any {
  if (!config?.controlPanelSections) return config;
  const nameOf = (entry: unknown): string | undefined => {
    if (typeof entry === 'string') return entry;
    if (entry && typeof entry === 'object')
      return (entry as any).name as string | undefined;
    return undefined;
  };
  const containsStrippable = (row: unknown): boolean =>
    Array.isArray(row) &&
    row.some(entry => {
      const n = nameOf(entry);
      return typeof n === 'string' && NAMES_TO_DEDUPE.has(n);
    });
  const filterRow = (row: unknown): unknown => {
    if (!Array.isArray(row)) return row;
    return row.filter(entry => {
      const n = nameOf(entry);
      return !(typeof n === 'string' && NAMES_TO_DEDUPE.has(n));
    });
  };
  const newSections = (config.controlPanelSections as any[])
    .map(section => {
      if (!section?.controlSetRows) return section;
      // Leave the central Filters section alone — it owns adhoc_filters.
      const label = typeof section.label === 'string' ? section.label : '';
      if (label === 'Filters') return section;
      const rows = (section.controlSetRows as unknown[])
        .map(row => filterRow(row))
        .filter((row: any) => !Array.isArray(row) || row.length > 0);
      if (!rows.length) return null;
      const changed = (section.controlSetRows as unknown[]).some(
        containsStrippable,
      );
      return changed ? { ...section, controlSetRows: rows } : section;
    })
    .filter(Boolean);
  return { ...config, controlPanelSections: newSections };
}

/**
 * Phase 2 Fix #1 — move the shared ``x_axis`` control out of the
 * plugin's Query section into a dedicated "Category Axis" section
 * on the Data tab. This separates "pick the fields" (metrics +
 * filters) from "assign a field to the category role" and sets up
 * Phase 2 Fix #5's full axis-reassignment UI.
 *
 * Idempotent: if the section is already present (marker set), the
 * config is returned unchanged. If no section ever referenced
 * ``x_axis``, the plugin doesn't use that control and nothing is
 * injected.
 */
function moveXAxisToCategoryAxis(config: any): any {
  if (!config?.controlPanelSections) return config;
  const sections = config.controlPanelSections as any[];
  if (
    sections.some(
      s => s && (s as any)[CATEGORY_AXIS_SECTION_MARKER_KEY] === true,
    )
  ) {
    return config;
  }
  const nameOf = (entry: unknown): string | undefined => {
    if (typeof entry === 'string') return entry;
    if (entry && typeof entry === 'object')
      return (entry as any).name as string | undefined;
    return undefined;
  };
  const containsXAxis = sections.some(section =>
    (section?.controlSetRows ?? []).some(
      (row: unknown) =>
        Array.isArray(row) && row.some(entry => nameOf(entry) === 'x_axis'),
    ),
  );
  if (!containsXAxis) return config;

  const strippedSections = sections
    .map(section => {
      if (!section?.controlSetRows) return section;
      const rows = (section.controlSetRows as unknown[])
        .map(row => {
          if (!Array.isArray(row)) return row;
          return row.filter(entry => nameOf(entry) !== 'x_axis');
        })
        .filter((row: any) => !Array.isArray(row) || row.length > 0);
      if (!rows.length) return null;
      return { ...section, controlSetRows: rows };
    })
    .filter(Boolean);

  // OA-11 / FX-026 — if any plugin carried a rich plugin-local
  // `{name: 'x_axis', config: {...}}` or `override: {...}` block,
  // capture it so validators / visibility / defaults survive the
  // move into the shared Category Axis section.  Most plugins
  // reference x_axis as a bare string so this capture is defensive.
  const xAxisCaptured = capturePluginLocal(sections, 'x_axis');

  // Only prepend the Category Axis section here.  Small Multiples
  // has its own viz-type-based gate (see injectSmallMultiplesIfEligible)
  // because facet rendering is only relevant to a subset of chart
  // families — appearing on Big Number / Gauge / Summary / etc.
  // would offer an option that does nothing.
  const sharedSection = buildCategoryAxisSection();
  const sectionsWithShared = [sharedSection, ...strippedSections];
  const merged = xAxisCaptured
    ? mergeCapturedIntoSharedSection(
        sectionsWithShared,
        CATEGORY_AXIS_SECTION_MARKER_KEY,
        { x_axis: xAxisCaptured },
      )
    : sectionsWithShared;

  return {
    ...config,
    controlPanelSections: merged,
  };
}

/**
 * Inject the shared Small Multiples section ONLY on chart families
 * where the facet renderer can actually do something useful.  The
 * eligibility list mirrors ``PANEL_FACETS_ELIGIBLE_VIZ_TYPES`` from
 * applyPanelFacetsGlobally so the UI option and the render are
 * co-gated — showing the dropdown only when the facet HOC can
 * process its value.
 *
 * Non-cartesian / single-value families (Big Number, Gauge, Bullet,
 * Summary, Marquee, maps, …) stay unchanged — the section isn't
 * rendered at all for them.  Idempotent via the section marker.
 */
const SMALL_MULTIPLES_ELIGIBLE_VIZ_TYPES: ReadonlySet<string> = new Set([
  // Cartesian + distribution
  'echarts_timeseries',
  'echarts_timeseries_bar',
  'echarts_timeseries_line',
  'echarts_timeseries_smooth',
  'echarts_timeseries_step',
  'echarts_timeseries_scatter',
  'echarts_area',
  'mixed_timeseries',
  'waterfall',
  'heatmap_v2',
  'histogram_v2',
  'box_plot',
  // Composition / hierarchy
  'pie',
  'funnel',
  'treemap_v2',
  'sunburst_v2',
]);

function injectSmallMultiplesIfEligible(vizType: string, config: any): any {
  if (!SMALL_MULTIPLES_ELIGIBLE_VIZ_TYPES.has(vizType)) return config;
  if (!config?.controlPanelSections) return config;
  const sections = config.controlPanelSections as any[];
  if (
    sections.some(
      s => s && (s as any)[SMALL_MULTIPLES_SECTION_MARKER_KEY] === true,
    )
  ) {
    return config;
  }
  // Prefer sitting just after the Category Axis section when present,
  // otherwise append.  Keeps the field→role controls visually grouped.
  const catAxisIdx = sections.findIndex(
    s => s && (s as any)[CATEGORY_AXIS_SECTION_MARKER_KEY] === true,
  );
  const next = [...sections];
  if (catAxisIdx >= 0) {
    next.splice(catAxisIdx + 1, 0, buildSmallMultiplesSection());
  } else {
    next.push(buildSmallMultiplesSection());
  }
  return { ...config, controlPanelSections: next };
}

/**
 * OA-11 / FX-026 — the strip functions remove plugin-local control
 * rows but the plugins carry rich per-plugin config (choices,
 * validators, visibility callbacks, defaults, rerender triggers)
 * that would be silently discarded without this capture-and-merge
 * step.  `capturePluginLocal(sections, formKey)` walks every section
 * once, pulls the FIRST plugin-local `{name, config}` or
 * `{name, override}` entry matching `formKey`, and returns the raw
 * block so it can be merged into the shared replacement row.
 *
 * Returns `null` when no plugin-local entry carries rich config for
 * that key (e.g. a bare `'x_axis'` string reference — Superset
 * resolves bare names against the shared-controls registry, nothing
 * to preserve).
 */
function capturePluginLocal(
  sections: any[],
  formKey: string,
): { config?: any; override?: any } | null {
  for (const section of sections) {
    const rows = section?.controlSetRows;
    if (!Array.isArray(rows)) continue;
    for (const row of rows) {
      if (!Array.isArray(row)) continue;
      for (const entry of row) {
        if (!entry || typeof entry !== 'object') continue;
        if ((entry as any).name !== formKey) continue;
        const cfg = (entry as any).config;
        const ovr = (entry as any).override;
        if (cfg || ovr) {
          return { config: cfg, override: ovr };
        }
        return null; // entry exists but carries no overridable block
      }
    }
  }
  return null;
}

/**
 * OA-11 / FX-026 — once the shared replacement section is in the
 * sections list, merge the captured plugin-local config into the
 * matching row so nothing is lost.
 *
 * Merge strategy:
 *   - Start from the shared row's `config` (if any) or `override`.
 *   - Overlay the captured plugin config so validators, visibility,
 *     choices, defaults, rerender are preserved.
 *   - Overlay the shared row's own values last (label/description)
 *     so the shared section's intentional renaming wins over the
 *     plugin's native wording.
 *
 * Returns a NEW sections array; input is not mutated.
 */
/**
 * Fields on the shared section row that are INTENTIONAL renames /
 * UI-cosmetic pins — shared always wins.  Every other plugin-local
 * field (choices, defaults, validators, visibility, rerender, …)
 * takes precedence over the shared defaults so behavior survives.
 */
const SHARED_WINS_FIELDS: ReadonlySet<string> = new Set([
  'label',
  'description',
  'renderTrigger',
]);

function mergeCapturedIntoSharedSection(
  sections: any[],
  sectionMarkerKey: string,
  capturedByKey: Record<string, { config?: any; override?: any } | null>,
): any[] {
  return sections.map(section => {
    if (!section || (section as any)[sectionMarkerKey] !== true) return section;
    const rows = section.controlSetRows;
    if (!Array.isArray(rows)) return section;
    const newRows = rows.map((row: any) => {
      if (!Array.isArray(row)) return row;
      return row.map((entry: any) => {
        if (!entry || typeof entry !== 'object') return entry;
        const name = (entry as any).name;
        if (typeof name !== 'string') return entry;
        const captured = capturedByKey[name];
        if (!captured) return entry;
        const pluginBlock = captured.config ?? captured.override ?? {};
        const sharedBlock =
          (entry as any).config ?? (entry as any).override ?? {};
        // Start with plugin fields; selectively overlay the shared
        // block's "wins" fields (label/description/renderTrigger).
        const mergedBlock: Record<string, unknown> = { ...pluginBlock };
        for (const key of Object.keys(sharedBlock)) {
          if (SHARED_WINS_FIELDS.has(key) || !(key in pluginBlock)) {
            mergedBlock[key] = (sharedBlock as any)[key];
          }
        }
        if ((entry as any).config) return { ...entry, config: mergedBlock };
        if ((entry as any).override) return { ...entry, override: mergedBlock };
        return { ...entry, config: mergedBlock };
      });
    });
    return { ...section, controlSetRows: newRows };
  });
}

/**
 * Phase 2 Fix #4 — strip the ``stack`` control from every section
 * that is NOT the shared DHIS2 Axes section.  buildAxesSection
 * already surfaces ``stack`` as "Stacking" for column-based /
 * stacked families; leaving the plugin's own ``stack`` row in
 * place would render two controls bound to the same form key.
 *
 * OA-11 / FX-026 — captures the plugin-local stack config before
 * stripping (e.g. Area's AreaChartStackControlOptions choices) and
 * merges it into the shared Axes section's `stack` row so plugin
 * behavior survives.
 *
 * Idempotent and side-effect-side free: a config that never carried
 * a ``stack`` row is returned unchanged.
 */
function stripStackControlFromSections(config: any): any {
  if (!config?.controlPanelSections) return config;
  const sections = config.controlPanelSections as any[];
  const nameOf = (entry: unknown): string | undefined => {
    if (typeof entry === 'string') return entry;
    if (entry && typeof entry === 'object')
      return (entry as any).name as string | undefined;
    return undefined;
  };
  const containsStack = sections.some(section =>
    (section?.controlSetRows ?? []).some(
      (row: unknown) =>
        Array.isArray(row) && row.some(entry => nameOf(entry) === 'stack'),
    ),
  );
  if (!containsStack) return config;

  // OA-11 / FX-026 — only strip the plugin's `stack` row when the
  // shared Axes section actually carries a replacement `stack` row.
  // The Axes section is gated by viz_type flags and emits `stack`
  // only for isColumnBased / isStacked families.  Chart variants
  // outside that set (e.g. echarts_area with its own distinct
  // `Stacked Style` control) would otherwise lose their native
  // stacking UI with nothing in its place.
  const axesSection = sections.find(
    (s: any) => s && (s as any).__dhis2_axes_section__ === true,
  );
  const axesHasStack = (axesSection?.controlSetRows ?? []).some(
    (row: unknown) =>
      Array.isArray(row) && row.some((entry: any) => nameOf(entry) === 'stack'),
  );
  if (!axesHasStack) return config;

  const captured = capturePluginLocal(sections, 'stack');
  const newSections = sections
    .map(section => {
      if (!section?.controlSetRows) return section;
      // Leave the DHIS2 Axes section alone — it owns the promoted
      // Stacking row.  Everything else is trimmed.
      if ((section as any).__dhis2_axes_section__) return section;
      const rows = (section.controlSetRows as unknown[])
        .map(row => {
          if (!Array.isArray(row)) return row;
          return row.filter(entry => nameOf(entry) !== 'stack');
        })
        .filter((row: any) => !Array.isArray(row) || row.length > 0);
      if (!rows.length) return null;
      return { ...section, controlSetRows: rows };
    })
    .filter(Boolean);
  const merged = captured
    ? mergeCapturedIntoSharedSection(newSections, '__dhis2_axes_section__', {
        stack: captured,
      })
    : newSections;
  return { ...config, controlPanelSections: merged };
}

/**
 * Phase 3 Fix #9 — remove the pivot plugin's native groupbyRows /
 * groupbyColumns / metrics / metricsLayout rows from every section
 * EXCEPT the new shared Pivot Axes section.  Without this the
 * controls would render twice (plugin's Query section AND our
 * Pivot Axes section).
 *
 * Only runs when a config carries at least one pivot-axis row AND
 * the composer added a Pivot Axes section (so non-pivot plugins
 * that happen to use a key like ``metrics`` are untouched).
 */
/**
 * OA-35 / FX-025 — exactly one owner per form key.
 *
 * Audit §3 FX-025: "Options composer appends shared sections to
 * original sections; Series repeats advanced metric editor keys,
 * Style repeats title/density.  Global dedupe is selective.
 * Establish exactly one control owner per key."
 *
 * After every strip + inject + move step has run, walk the final
 * section list and remove any control row entry whose form key has
 * already appeared.  First occurrence wins.  Empty rows left
 * behind by the trim are themselves dropped; sections left without
 * any rows at all are dropped too.  Idempotent.
 *
 * Only `dhis2_fx_*` keys are deduped so plugin-specific non-shared
 * controls (e.g. the DHIS2 Map plugin's own custom rows that happen
 * to share a name with another plugin) are untouched.
 */
function dedupeSharedKeysAcrossSections(config: any): any {
  if (!config?.controlPanelSections) return config;
  const sections = config.controlPanelSections as any[];
  const nameOf = (entry: unknown): string | undefined => {
    if (typeof entry === 'string') return entry;
    if (entry && typeof entry === 'object')
      return (entry as any).name as string | undefined;
    return undefined;
  };
  const shouldDedupe = (name: string | undefined): boolean =>
    typeof name === 'string' && name.startsWith('dhis2_fx_');

  const seen = new Set<string>();
  const newSections = sections
    .map(section => {
      if (!section?.controlSetRows) return section;
      const rows = (section.controlSetRows as unknown[])
        .map(row => {
          if (!Array.isArray(row)) return row;
          return row.filter(entry => {
            const name = nameOf(entry);
            if (!shouldDedupe(name)) return true;
            if (seen.has(name as string)) return false;
            seen.add(name as string);
            return true;
          });
        })
        .filter((row: any) => !Array.isArray(row) || row.length > 0);
      if (!rows.length) return null;
      return { ...section, controlSetRows: rows };
    })
    .filter(Boolean);
  return { ...config, controlPanelSections: newSections };
}

function stripPivotAxisControlsFromSections(config: any): any {
  if (!config?.controlPanelSections) return config;
  const sections = config.controlPanelSections as any[];
  const hasPivotAxisSection = sections.some(
    s => s && (s as any)[PIVOT_AXIS_SECTION_MARKER_KEY] === true,
  );
  if (!hasPivotAxisSection) return config;
  const nameOf = (entry: unknown): string | undefined => {
    if (typeof entry === 'string') return entry;
    if (entry && typeof entry === 'object')
      return (entry as any).name as string | undefined;
    return undefined;
  };
  // OA-11 / FX-026 — capture each pivot-axis key's plugin-local
  // config before stripping so validators / visibility / choices /
  // defaults / rerender triggers survive the move into the shared
  // Pivot Axes section.
  const capturedByKey: Record<
    string,
    { config?: any; override?: any } | null
  > = {};
  for (const key of PIVOT_AXIS_FORM_KEYS) {
    capturedByKey[key] = capturePluginLocal(sections, key);
  }
  const newSections = sections
    .map(section => {
      if (!section?.controlSetRows) return section;
      if ((section as any)[PIVOT_AXIS_SECTION_MARKER_KEY]) return section;
      const rows = (section.controlSetRows as unknown[])
        .map(row => {
          if (!Array.isArray(row)) return row;
          return row.filter(
            entry => !PIVOT_AXIS_FORM_KEYS.has(nameOf(entry) ?? ''),
          );
        })
        .filter((row: any) => !Array.isArray(row) || row.length > 0);
      if (!rows.length) return null;
      return { ...section, controlSetRows: rows };
    })
    .filter(Boolean);
  const merged = mergeCapturedIntoSharedSection(
    newSections,
    PIVOT_AXIS_SECTION_MARKER_KEY,
    capturedByKey,
  );
  return { ...config, controlPanelSections: merged };
}

export function applyChartEnhancementsGlobally(): void {
  const registry = getChartControlPanelRegistry();
  const keys: string[] = ((registry as any).keys?.() ?? []) as string[];
  for (const key of keys) {
    const current = registry.get(key);
    if (!current) continue;
    // Pipeline:
    //   (1) withEnhancedControls — Advanced-options baseline
    //   (2) getOptionsByType     — DHIS2-aligned tab tree
    //   (3) stripAdhocFilters    — merge filter UIs into one section
    //   (4) dropRemovedSections  — drop "Series breakdown" which
    //       duplicated Dimensions + Filters and conflicted with
    //       Data Variables auto-trigger (showed __dhis2_value as
    //       every series name when both were set).
    //   (5) moveXAxisToCategoryAxis — Phase 2 Fix #1. Pull x_axis
    //       out of Query and surface it as the "Category Axis"
    //       section at the top of the Data tab.
    //   (6) stripStackControlFromSections — Phase 2 Fix #4. The
    //       shared Axes section now owns the promoted "Stacking"
    //       row; drop the plugin's own ``stack`` entry so the
    //       control isn't rendered twice.
    //   (7) stripPivotAxisControlsFromSections — Phase 3 Fix #9.
    //       The shared Pivot Axes section now owns groupbyRows /
    //       groupbyColumns / metrics / metricsLayout for pivot
    //       tables; drop the plugin's native copies so each
    //       control renders once.
    const withAdvanced: any = withEnhancedControls(current as any);
    const composed: any = getOptionsByType(key, withAdvanced);
    const deduped: any = stripAdhocFiltersFromSections(composed);
    const trimmed: any = dropRemovedSections(deduped);
    const categorised: any = moveXAxisToCategoryAxis(trimmed);
    const paneled: any = injectSmallMultiplesIfEligible(key, categorised);
    const stackPromoted: any = stripStackControlFromSections(paneled);
    const pivotPromoted: any =
      stripPivotAxisControlsFromSections(stackPromoted);
    // OA-35 / FX-025 — last pass: ensure exactly one owner per
    // shared key.  Must run AFTER every move/strip/inject step so
    // the dedup sees the final section list.
    const deduped2: any = dedupeSharedKeysAcrossSections(pivotPromoted);
    registry.registerValue(key, deduped2 as any);
  }
}

