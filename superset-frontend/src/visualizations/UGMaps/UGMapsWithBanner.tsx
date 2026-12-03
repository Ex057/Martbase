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

/** UG Maps metric-fallback + flexibility wrapper (G16 / G28). */
export default function UGMapsWithBanner(props: Props): ReactElement {
  const state = props.metricFallbackState;
  const labels = props.availableMetricLabels ?? [];
  const columns = props.availableMetricColumns ?? [];
  const [activeIndex, setActiveIndex] = useState<number>(
    typeof props.activeMetricIndex === 'number' ? props.activeMetricIndex : 0,
  );

  const handleSelect = useCallback((index: number) => {
    setActiveIndex(index);
    if (typeof window !== 'undefined' && (window as any).__exploreFormData) {
      (window as any).__exploreFormData[ACTIVE_METRIC_KEY] = index;
    }
  }, []);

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
        {/* See DHIS2MapWithBanner for the key-based remount rationale. */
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
