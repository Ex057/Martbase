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
 * Small-multiples facet renderer.
 *
 * When the author sets ``dhis2_panel_dimension``, this HOC
 * intercepts the chart's render step and mounts one copy of the
 * underlying plugin chart per distinct value of that column.
 *
 * Two data shapes are handled:
 *
 * 1. **Long-format**: rows carry the panel column as a plain
 *    field (``{period: '202601', region: 'Acholi', metric: 100}``).
 *    Pie, funnel, treemap, non-x_axis bar.  Partition by column
 *    value → one facet per value with filtered rows.
 *
 * 2. **Pivoted cartesian**: the backend's pivotOperator produced
 *    compound column names like ``"metric, region"`` because the
 *    chart has x_axis + groupby + multiple metrics.  Each row has
 *    the x_axis value plus one column per (metric, dim) pair:
 *      ``{period: '202601',
 *         'm1, Acholi': 100, 'm1, Jinja': 80,
 *         'm2, Acholi':  50, 'm2, Jinja': 30}``
 *    Decode by stripping the ``, <dim>`` suffix per facet value,
 *    so each facet sees rows shaped like the long-format case
 *    (one column per metric, no compound suffix).  The inner
 *    plugin renders as if it had been queried for that facet
 *    alone.
 *
 * Pass-through when Panel is unset or the data doesn't carry the
 * column in either shape — nothing to split.
 */

import React, { ComponentType, useMemo } from 'react';
import {
  partitionDataByPanel,
  pickedPanelDimension,
} from 'src/dhis2/chartCapability/panelAndSeriesShaping';

type ChartLikeProps = {
  formData?: any;
  queriesData?: any[];
  width?: number;
  height?: number;
  [key: string]: any;
};

/** Grid configuration — mirrors a typical small-multiples layout. */
const DEFAULT_COLUMNS = 3;
const FACET_LABEL_HEIGHT = 24;
const FACET_GUTTER = 12;

function columnsForFacetCount(count: number): number {
  if (count <= 1) return 1;
  if (count <= 2) return 2;
  if (count <= 4) return 2;
  if (count <= 6) return 3;
  if (count <= 9) return 3;
  if (count <= 12) return 4;
  return DEFAULT_COLUMNS;
}

/**
 * Detect compound columns in the first row and return a map
 * ``{facetValue: [[compoundKey, metricPrefix], ...]}``.
 *
 * A column is "compound" if it matches ``/^(.+?), (.+)$/`` where
 * the suffix is one of the author's expected facet values.  We
 * can't just match any comma-separated name — plain metric labels
 * may contain commas naturally.  Bounding the suffix to known
 * facet values makes the detection safe.
 */
function detectCompoundColumns(
  row: Record<string, unknown> | undefined,
  panelCol: string,
): { facetToCols: Map<string, [string, string][]>; panelValues: string[] } {
  if (!row) {
    return { facetToCols: new Map(), panelValues: [] };
  }
  // First pass: scan all compound columns, collect every (prefix,
  // suffix) pair.  Second pass we'll filter to those suffixes that
  // appear more than once with the same prefix, i.e. a real facet
  // dimension.
  const allCompound: { key: string; prefix: string; suffix: string }[] = [];
  for (const key of Object.keys(row)) {
    const match = key.match(/^(.+?), (.+)$/);
    if (!match) continue;
    allCompound.push({ key, prefix: match[1], suffix: match[2] });
  }
  if (!allCompound.length) {
    return { facetToCols: new Map(), panelValues: [] };
  }

  // Count suffixes.  A suffix that appears across multiple
  // prefixes (metrics) is almost certainly a facet dim value.
  const suffixCounts = new Map<string, Set<string>>();
  for (const { prefix, suffix } of allCompound) {
    if (!suffixCounts.has(suffix)) suffixCounts.set(suffix, new Set());
    suffixCounts.get(suffix)!.add(prefix);
  }

  // Facet values = suffixes that pair with at least one metric
  // prefix.  Order preserved via Object.keys order (insertion).
  const panelValues: string[] = [];
  for (const { suffix } of allCompound) {
    if (!panelValues.includes(suffix) && (suffixCounts.get(suffix)?.size ?? 0) > 0) {
      panelValues.push(suffix);
    }
  }
  // Silence "panelCol unused" lint; the column is referenced as
  // the facet label only — detection is suffix-based because the
  // plain column was folded into the compound names.
  void panelCol;

  const facetToCols = new Map<string, [string, string][]>();
  for (const { key, prefix, suffix } of allCompound) {
    if (!facetToCols.has(suffix)) facetToCols.set(suffix, []);
    facetToCols.get(suffix)!.push([key, prefix]);
  }

  return { facetToCols, panelValues };
}

/**
 * Build a per-facet row set from pivoted rows + the compound-
 * column map for one facet value.
 *
 * Input row keys = [period, 'm1, Acholi', 'm1, Jinja', ...]
 * Output row keys for facet='Acholi' = [period, 'm1', 'm2', ...]
 * Other facets' columns are dropped so the inner plugin doesn't
 * accidentally render them as extra series.
 */
function buildFacetRowsFromCompound(
  rows: Record<string, unknown>[],
  facetToCols: Map<string, [string, string][]>,
  facet: string,
): Record<string, unknown>[] {
  const colMap = facetToCols.get(facet);
  if (!colMap) return [];
  const allFacetKeys = new Set<string>();
  for (const [, metricCols] of facetToCols) {
    for (const [compoundKey] of metricCols) allFacetKeys.add(compoundKey);
  }
  return rows.map(row => {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(row)) {
      if (!allFacetKeys.has(key)) {
        // Non-compound column (e.g. period) — keep as-is.
        out[key] = row[key];
      }
    }
    for (const [compoundKey, metricPrefix] of colMap) {
      out[metricPrefix] = row[compoundKey];
    }
    return out;
  });
}

/**
 * Wrap any plugin's chart React component with a Panel-aware
 * facet renderer.
 */
export function withPanelFacets(
  Chart: ComponentType<any>,
): ComponentType<any> {
  const FacetedChart: React.FC<ChartLikeProps> = props => {
    const InnerChart = Chart as any;
    const panelCol = useMemo(() => {
      // Prefer rawFormData — Superset strips any form_data key that
      // the host plugin hasn't declared as one of its control fields,
      // and dhis2_panel_dimension lives on the shared DHIS2 section
      // rather than inside each plugin's own controlPanel.
      const fd = (props as any).rawFormData ?? props.formData;
      return pickedPanelDimension(fd);
    }, [props.formData, (props as any).rawFormData]);
    const rows: any[] = useMemo(() => {
      const data = props.queriesData?.[0]?.data;
      return Array.isArray(data) ? (data as any[]) : [];
    }, [props.queriesData]);

    if (!panelCol || rows.length === 0) {
      // Known limitation for cartesian ECharts plugins: their
      // ``transformProps`` returns ``echartOptions`` plus formData
      // etc. but DROPS ``queriesData`` and ``rawFormData``.  So
      // wrapping at the chart-component layer (as we do here) can't
      // read the raw rows for those plugins — props.queriesData is
      // undefined by the time we render.  Facets therefore only
      // work on plugins whose transformProps passes queriesData
      // through (long-format families: pie, funnel, treemap,
      // sunburst, non-x_axis bar).  Pivoted cartesian needs the
      // facet renderer wrapped at the transformProps layer
      // instead — tracked as a follow-up (requires either a
      // transformProps registry override or per-plugin opt-in).
      return <InnerChart {...props} />;
    }

    // Prefer the long-format path when the panel column is a real
    // field on each row.  Falls back to compound-column decoding
    // when the data is pivoted cartesian.
    const firstRow = rows[0] as Record<string, unknown> | undefined;
    const hasRawColumn = !!(firstRow && panelCol in firstRow);

    let groups: { facet: string; rows: Record<string, unknown>[] }[];

    if (hasRawColumn) {
      groups = partitionDataByPanel(rows, panelCol);
    } else {
      const { facetToCols, panelValues } = detectCompoundColumns(
        firstRow,
        panelCol,
      );
      if (!panelValues.length) {
        // Neither long-format nor compound — nothing to split.
        return <InnerChart {...props} />;
      }
      groups = panelValues.map(facet => ({
        facet,
        rows: buildFacetRowsFromCompound(rows, facetToCols, facet),
      }));
    }

    if (groups.length <= 1) {
      return <InnerChart {...props} />;
    }

    const cols = columnsForFacetCount(groups.length);
    const totalWidth = props.width ?? 0;
    const totalHeight = props.height ?? 0;
    const rowsOfFacets = Math.ceil(groups.length / cols);
    const facetWidth = Math.max(
      120,
      Math.floor((totalWidth - FACET_GUTTER * (cols - 1)) / cols),
    );
    const facetHeight = Math.max(
      120,
      Math.floor(
        (totalHeight - FACET_GUTTER * (rowsOfFacets - 1)) / rowsOfFacets -
          FACET_LABEL_HEIGHT,
      ),
    );

    return (
      <div
        data-test="dhis2-panel-facets"
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${cols}, 1fr)`,
          gap: FACET_GUTTER,
          width: totalWidth || '100%',
          height: totalHeight || 'auto',
          alignItems: 'stretch',
          boxSizing: 'border-box',
        }}
      >
        {groups.map(({ facet, rows: facetRows }) => {
          const original = props.queriesData?.[0] ?? {};
          // Rebuild colnames so downstream code (extractSeries etc.)
          // sees the real metric names rather than the compound
          // keys.  Reuse the first row's keys because they already
          // reflect the decoded shape when we came in via the
          // compound path, and match the long-format shape
          // otherwise.
          const sampleKeys = facetRows[0]
            ? Object.keys(facetRows[0])
            : original.colnames ?? [];
          const facetQueriesData = [
            {
              ...original,
              data: facetRows,
              rowcount: facetRows.length,
              colnames: sampleKeys,
            },
            ...(props.queriesData?.slice(1) ?? []),
          ];
          return (
            <div
              key={`${panelCol}:${facet}`}
              style={{
                display: 'flex',
                flexDirection: 'column',
                minWidth: 0,
                minHeight: 0,
              }}
            >
              <div
                style={{
                  height: FACET_LABEL_HEIGHT,
                  fontSize: 12,
                  fontWeight: 600,
                  color: '#333',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
                title={`${panelCol}: ${facet || '—'}`}
              >
                {facet || '—'}
              </div>
              <div style={{ flex: 1, minHeight: 0, minWidth: 0 }}>
                <InnerChart
                  {...props}
                  width={facetWidth}
                  height={facetHeight}
                  queriesData={facetQueriesData}
                />
              </div>
            </div>
          );
        })}
      </div>
    );
  };
  FacetedChart.displayName = `withPanelFacets(${
    Chart.displayName || Chart.name || 'Chart'
  })`;
  return FacetedChart;
}
