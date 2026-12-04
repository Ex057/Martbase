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
 * Small-multiples facet renderer — chart-component layer.
 *
 * Works in tandem with ``applyFacetedTransformPropsGlobally``
 * which wraps each eligible plugin's ``transformProps`` and
 * returns a composed result shape:
 *
 *   { __dhis2_facets: [...per-facet transformed props],
 *     __dhis2_facet_labels: [...labels],
 *     __dhis2_facet_panel_col: 'region',
 *     width, height }
 *
 * This HOC checks for the ``__dhis2_facets`` prop.  If present,
 * it renders one InnerChart per facet inside a responsive CSS
 * grid, each with its OWN pre-transformed props.  The inner
 * plugin doesn't know it's being faceted — it just renders
 * normally with the per-facet data it received.
 *
 * Without the marker, pass through to the normal render.  That
 * keeps the HOC safe to install globally: plugins that aren't
 * eligible for faceting (or chart states where Panel is unset)
 * render exactly as before.
 */

import React, { ComponentType } from 'react';
import {
  FACETS_PROP_KEY,
  FACET_LABELS_PROP_KEY,
  FACET_PANEL_COL_PROP_KEY,
} from './applyFacetedTransformProps';

type ChartLikeProps = {
  width?: number;
  height?: number;
  [key: string]: any;
};

const FACET_LABEL_HEIGHT = 24;
const FACET_GUTTER = 12;

function columnsForFacetCount(count: number): number {
  if (count <= 1) return 1;
  if (count <= 2) return 2;
  if (count <= 4) return 2;
  if (count <= 6) return 3;
  if (count <= 9) return 3;
  if (count <= 12) return 4;
  return 3;
}

export function withPanelFacets(
  Chart: ComponentType<any>,
): ComponentType<any> {
  const FacetedChart: React.FC<ChartLikeProps> = props => {
    const InnerChart = Chart as any;
    const facets = (props as any)[FACETS_PROP_KEY];
    const labels: string[] = (props as any)[FACET_LABELS_PROP_KEY] ?? [];
    const panelCol: string | undefined = (props as any)[FACET_PANEL_COL_PROP_KEY];

    if (!Array.isArray(facets) || facets.length < 2) {
      return <InnerChart {...props} />;
    }

    const totalWidth = props.width ?? 0;
    const totalHeight = props.height ?? 0;
    const cols = columnsForFacetCount(facets.length);
    const rowsOfFacets = Math.ceil(facets.length / cols);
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
        {facets.map((facetProps: any, i: number) => {
          const label = labels[i] ?? '';
          const key = `${panelCol ?? 'facet'}:${label || i}`;
          return (
            <div
              key={key}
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
                title={`${panelCol ?? ''}: ${label || '—'}`}
              >
                {label || '—'}
              </div>
              <div style={{ flex: 1, minHeight: 0, minWidth: 0 }}>
                <InnerChart
                  {...facetProps}
                  width={facetWidth}
                  height={facetHeight}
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
