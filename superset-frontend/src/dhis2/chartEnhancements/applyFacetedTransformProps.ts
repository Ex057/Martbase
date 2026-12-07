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
 * Small-multiples facet renderer — transformProps layer.
 *
 * ``withPanelFacets`` (the component-layer HOC) runs after the
 * plugin's own ``transformProps`` and therefore doesn't have
 * access to ``queriesData`` or ``rawFormData`` on cartesian
 * ECharts plugins (they drop those from the returned prop bag).
 *
 * This wrapper sits ONE layer earlier.  For each eligible chart
 * plugin we swap the registered transformProps with a function
 * that:
 *
 *   1. Reads the Panel pick from ``chartProps.rawFormData``.
 *   2. Partitions ``chartProps.queriesData[0].data`` by the
 *      picked column (long-format rows) OR by decoding compound
 *      column names (pivoted cartesian).
 *   3. Calls the ORIGINAL transformProps once per facet with a
 *      per-facet chartProps shallow-clone whose queriesData is
 *      trimmed to that facet's rows.
 *   4. Returns a composed result:
 *        { __dhis2_facets: [...per-facet transformed props],
 *          __dhis2_facet_labels: [...labels],
 *          width, height }
 *      ``withPanelFacets`` recognises the marker and renders N
 *      charts side-by-side; without the marker it passes through
 *      and the original render path is untouched.
 */

import { getChartTransformPropsRegistry } from '@superset-ui/core';
import {
  PANEL_DIMENSION_KEY,
  PANEL_DIM_NONE,
  partitionDataByPanel,
} from 'src/dhis2/chartCapability/panelAndSeriesShaping';

/**
 * Keep the eligibility list in one place — mirrored by
 * ``withPanelFacets`` via ``applyPanelFacetsGlobally``.
 */
const FACETED_TRANSFORMPROPS_ELIGIBLE_VIZ_TYPES: ReadonlySet<string> = new Set([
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
  'pie',
  'funnel',
  'treemap_v2',
  'sunburst_v2',
  // CE-008 §10 — radar is row-partitionable: one radar per facet
  // value keeps the angular axes consistent across small-multiples.
  'echarts_radar',
]);

export const FACETS_PROP_KEY = '__dhis2_facets';
export const FACET_LABELS_PROP_KEY = '__dhis2_facet_labels';
export const FACET_PANEL_COL_PROP_KEY = '__dhis2_facet_panel_col';

const WRAPPED_MARKER = '__dhis2_tp_wrapped__';

type Row = Record<string, unknown>;

/** Detect compound column names of the form "prefix, suffix". */
function decodeCompoundColumns(row: Row | undefined): {
  facetValues: string[];
  colsByFacet: Map<string, [string, string][]>;
} {
  if (!row) return { facetValues: [], colsByFacet: new Map() };
  const compound: { key: string; prefix: string; suffix: string }[] = [];
  for (const key of Object.keys(row)) {
    const m = key.match(/^(.+?), (.+)$/);
    if (!m) continue;
    compound.push({ key, prefix: m[1], suffix: m[2] });
  }
  if (!compound.length) return { facetValues: [], colsByFacet: new Map() };
  const facetOrder: string[] = [];
  const colsByFacet = new Map<string, [string, string][]>();
  for (const { key, prefix, suffix } of compound) {
    if (!colsByFacet.has(suffix)) {
      colsByFacet.set(suffix, []);
      facetOrder.push(suffix);
    }
    colsByFacet.get(suffix)!.push([key, prefix]);
  }
  return { facetValues: facetOrder, colsByFacet };
}

/** Produce per-facet rows by stripping the compound suffix. */
function buildFacetRowsFromCompound(
  rows: Row[],
  colsByFacet: Map<string, [string, string][]>,
  facet: string,
): Row[] {
  const colMap = colsByFacet.get(facet);
  if (!colMap) return [];
  const allCompoundKeys = new Set<string>();
  for (const [, cols] of colsByFacet) for (const [k] of cols) allCompoundKeys.add(k);
  return rows.map(row => {
    const out: Row = {};
    for (const key of Object.keys(row)) {
      if (!allCompoundKeys.has(key)) out[key] = row[key];
    }
    for (const [key, prefix] of colMap) out[prefix] = row[key];
    return out;
  });
}

function readPanelDimension(chartProps: any): string | null {
  const raw =
    chartProps?.rawFormData?.[PANEL_DIMENSION_KEY] ??
    chartProps?.formData?.[PANEL_DIMENSION_KEY] ??
    chartProps?.formData?.dhis2PanelDimension;
  if (typeof raw !== 'string' || !raw || raw === PANEL_DIM_NONE) return null;
  return raw;
}

function wrapTransformProps(original: (chartProps: any) => any) {
  return function wrapped(chartProps: any) {
    const panelCol = readPanelDimension(chartProps);
    const data = chartProps?.queriesData?.[0]?.data;
    const rows: Row[] = Array.isArray(data) ? (data as Row[]) : [];

    if (!panelCol || rows.length === 0) return original(chartProps);

    // Pick the row-partitioning strategy.
    const firstRow = rows[0];
    const hasRawColumn = !!(firstRow && panelCol in firstRow);
    let facetSets: { facet: string; rows: Row[] }[];

    if (hasRawColumn) {
      facetSets = partitionDataByPanel(rows, panelCol);
    } else {
      const { facetValues, colsByFacet } = decodeCompoundColumns(firstRow);
      if (!facetValues.length) return original(chartProps);
      facetSets = facetValues.map(facet => ({
        facet,
        rows: buildFacetRowsFromCompound(rows, colsByFacet, facet),
      }));
    }
    if (facetSets.length <= 1) return original(chartProps);

    const facets = facetSets.map(({ facet, rows: facetRows }) => {
      const origQuery = chartProps.queriesData?.[0] ?? {};
      const sampleKeys = facetRows[0]
        ? Object.keys(facetRows[0])
        : origQuery.colnames ?? [];
      const perFacetChartProps = {
        ...chartProps,
        queriesData: [
          {
            ...origQuery,
            data: facetRows,
            rowcount: facetRows.length,
            colnames: sampleKeys,
          },
          ...((chartProps.queriesData ?? []).slice(1)),
        ],
      };
      return { facet, transformed: original(perFacetChartProps) };
    });

    return {
      [FACETS_PROP_KEY]: facets.map(f => f.transformed),
      [FACET_LABELS_PROP_KEY]: facets.map(f => f.facet),
      [FACET_PANEL_COL_PROP_KEY]: panelCol,
      width: chartProps.width,
      height: chartProps.height,
    };
  };
}

export function applyFacetedTransformPropsGlobally(): void {
  const registry = getChartTransformPropsRegistry() as any;
  const keys: string[] = (registry.keys?.() ?? []) as string[];
  for (const key of keys) {
    if (!FACETED_TRANSFORMPROPS_ELIGIBLE_VIZ_TYPES.has(key)) continue;
    const item = registry.items?.[key];
    if (!item) continue;
    if ((item as any)[WRAPPED_MARKER]) continue;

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
        const fn = resolved?.default ?? resolved;
        if (typeof fn !== 'function') return resolved;
        const wrapped = wrapTransformProps(fn);
        return resolved && 'default' in (resolved as object)
          ? { ...resolved, default: wrapped }
          : wrapped;
      });
    };
    registry.registerLoader(key, wrappedLoader);
    const nextItem = registry.items?.[key];
    if (nextItem) (nextItem as any)[WRAPPED_MARKER] = true;
  }
}
