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
 * Phase 2 Fix #5 PR C — wire withPanelFacets into every eligible
 * chart plugin.
 *
 * Runs once at the same point in boot as
 * ``applyChartEnhancementsGlobally``. For each cartesian plugin
 * key, swaps the registered component loader so the component
 * Superset eventually renders is ``withPanelFacets(Original)``.
 *
 * The HOC is a pass-through when ``dhis2_panel_dimension`` is
 * unset, so wrapped plugins render identically to before. That
 * makes the operation safe to apply blanket-style across the
 * cartesian family.
 */

import { getChartComponentRegistry } from '@superset-ui/core';
import { withPanelFacets } from './withPanelFacets';

const PANEL_FACETS_ELIGIBLE_VIZ_TYPES: ReadonlySet<string> = new Set([
  // Cartesian + distribution: generic row-level data that
  // partitions cleanly on a column value.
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
  // Composition / hierarchy — one donut / tree per facet is a
  // common small-multiples use case ("funnel by region").
  'pie',
  'funnel',
  'treemap_v2',
  'sunburst_v2',
  // CE-008 §10 — mirror applyFacetedTransformProps' list.
  'echarts_radar',
]);

type LoaderItem = { loader?: () => unknown; value?: unknown };
type RegistryWithItems = {
  items?: Record<string, LoaderItem>;
  keys?: () => string[];
  registerLoader: (key: string, loader: () => any) => unknown;
};

const WRAPPED_MARKER = '__dhis2_panel_facets_wrapped__';

export function applyPanelFacetsGlobally(): void {
  const registry = getChartComponentRegistry() as unknown as RegistryWithItems;
  const keys = registry.keys?.() ?? [];
  for (const key of keys) {
    if (!PANEL_FACETS_ELIGIBLE_VIZ_TYPES.has(key)) continue;
    const item = registry.items?.[key];
    if (!item) continue;
    // Idempotent: skip if we already wrapped this slot.
    if ((item as any)[WRAPPED_MARKER]) continue;

    // The underlying loader may be unset when the registry holds a
    // concrete value instead. Handle both.
    const originalLoader: (() => unknown) | undefined =
      typeof item.loader === 'function'
        ? item.loader
        : item.value !== undefined
        ? () => item.value
        : undefined;
    if (!originalLoader) continue;

    const wrappedLoader = () => {
      const result = originalLoader();
      return Promise.resolve(result).then((resolved: any) => {
        const Component = resolved?.default ?? resolved;
        if (!Component || typeof Component !== 'function') return resolved;
        const Wrapped = withPanelFacets(Component);
        return resolved && 'default' in (resolved as object)
          ? { ...resolved, default: Wrapped }
          : Wrapped;
      });
    };
    registry.registerLoader(key, wrappedLoader);
    const nextItem = registry.items?.[key];
    if (nextItem) (nextItem as any)[WRAPPED_MARKER] = true;
  }
}
