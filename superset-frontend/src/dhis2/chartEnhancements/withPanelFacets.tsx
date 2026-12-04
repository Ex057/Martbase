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
 * Phase 2 Fix #5 PR C — small-multiples facet renderer.
 *
 * When the author sets a ``dhis2_panel_dimension`` via the
 * Category Axis → Panel / Small Multiples dropdown (PR A), this
 * HOC intercepts the chart's render step, partitions the queried
 * rows by the picked column, and mounts one copy of the underlying
 * plugin chart per distinct value in a responsive CSS grid.
 *
 * Deliberately plugin-agnostic: it operates on the generic
 * ``queriesData[0].data`` shape, so any plugin that feeds row
 * objects into its transformProps can be faceted without plugin-
 * specific knowledge. Plugins that already received a pre-pivoted
 * / aggregated payload (BigNumber variants, Gauge, Maps) are
 * skipped by ``applyPanelFacetsGlobally``.
 *
 * When no Panel dim is set the wrapper is a pass-through, so the
 * baseline render path is unaffected for every existing chart.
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
 * Wrap any plugin's chart React component with a Panel-aware
 * facet renderer. When ``dhis2_panel_dimension`` is set and the
 * column exists in the query result, render one copy of the wrapped
 * component per distinct value; otherwise pass through untouched.
 */
export function withPanelFacets(
  Chart: ComponentType<any>,
): ComponentType<any> {
  const FacetedChart: React.FC<ChartLikeProps> = props => {
    const InnerChart = Chart as any;
    const panelCol = useMemo(
      () => pickedPanelDimension(props.formData),
      [props.formData],
    );
    const rows: any[] = useMemo(() => {
      const data = props.queriesData?.[0]?.data;
      return Array.isArray(data) ? (data as any[]) : [];
    }, [props.queriesData]);

    // Pass-through when Panel is unset, no rows, or the column
    // isn't present (the user asked for a facet column the backend
    // didn't return — show the base chart rather than silently
    // rendering an empty grid).
    const hasColumn =
      !!panelCol && rows.length > 0 && panelCol in (rows[0] ?? {});
    if (!panelCol || !hasColumn) {
      return <InnerChart {...props} />;
    }

    const groups = partitionDataByPanel(rows, panelCol);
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
          const facetQueriesData = [
            {
              ...original,
              data: facetRows,
              rowcount: facetRows.length,
            },
            ...(props.queriesData?.slice(1) ?? []),
          ];
          // Build a stable key so React doesn't tear down the chart
          // when sibling facets re-sort; prefer the facet value.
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
