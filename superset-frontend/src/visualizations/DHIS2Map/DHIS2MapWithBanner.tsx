/*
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

import { ReactElement, useCallback, useMemo, useState } from 'react';
import { styled, t } from '@superset-ui/core';
import {
  ACTIVE_METRIC_KEY,
  type MapFallbackState,
} from 'src/dhis2/chartCapability';
import { MetricSelector, ValidationBanner } from 'src/dhis2/components';
import DHIS2Map from './DHIS2Map';

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
  min-height: 0;
`;

const MapArea = styled.div`
  flex: 1 1 auto;
  min-height: 0;
  position: relative;
`;

// Floating selector sits where Leaflet's attribution brand used to render
// (bottom-right). zIndex 1000 keeps it above the tile/vector panes but
// below pop-ups and modal overlays (Leaflet uses 1100+).
const FloatingSelector = styled.div`
  position: absolute;
  bottom: 8px;
  right: 8px;
  z-index: 1000;
`;

type Props = {
  metricFallbackState?: MapFallbackState;
  availableMetricLabels?: string[];
  availableMetricColumns?: string[];
  activeMetricIndex?: number;
  metric?: unknown;
  [key: string]: unknown;
};

export default function DHIS2MapWithBanner(props: Props): ReactElement {
  const state = props.metricFallbackState;
  const labels = props.availableMetricLabels ?? [];
  const columns = props.availableMetricColumns ?? [];
  const [activeIndex, setActiveIndex] = useState<number>(
    typeof props.activeMetricIndex === 'number' ? props.activeMetricIndex : 0,
  );

  const handleSelect = useCallback((index: number) => {
    setActiveIndex(index);
    // Mirror the selection into the shared explore form-data bridge so any
    // downstream code that reads the active-metric key (buildQuery, export,
    // save) picks up the author's choice on the next pass.
    if (typeof window !== 'undefined' && (window as any).__exploreFormData) {
      (window as any).__exploreFormData[ACTIVE_METRIC_KEY] = index;
    }
  }, []);

  // Resolve the result-column name for the current selection. All metrics
  // are already SELECTed in the query so this is a pure client-side swap.
  // Falls back to whatever transformProps computed if we somehow lack the
  // parallel column array.
  const activeMetricColumn = useMemo(() => {
    if (columns.length === 0) return props.metric;
    const safeIndex = Math.min(Math.max(activeIndex, 0), columns.length - 1);
    return columns[safeIndex] ?? props.metric;
  }, [columns, activeIndex, props.metric]);

  const {
    metricFallbackState: _ignored,
    availableMetricLabels: _ignoredLabels,
    availableMetricColumns: _ignoredColumns,
    activeMetricIndex: _ignoredIndex,
    metric: _ignoredMetric,
    ...rest
  } = props;

  return (
    <Wrapper>
      {state?.active && (
        <ValidationBanner level="warning">
          {state.message || t('Map is coloured by row counts.')}
        </ValidationBanner>
      )}
      <MapArea>
        {/* Keying on the active metric forces a full re-mount when the
            viewer switches metrics. Memoised selectors inside DHIS2Map
            (aggregated value maps, legend buckets, feature colour fn)
            otherwise keep stale closures over the previous metric column.
            A remount costs one extra render but guarantees the choropleth
            repaints without a round-trip to the backend. */
            /* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        <DHIS2Map
          key={String(activeMetricColumn ?? 'default')}
          {...(rest as any)}
          metric={activeMetricColumn as any}
        />
        {labels.length >= 2 && (
          <FloatingSelector>
            <MetricSelector
              labels={labels}
              activeIndex={activeIndex}
              onSelect={handleSelect}
            />
          </FloatingSelector>
        )}
      </MapArea>
    </Wrapper>
  );
}
