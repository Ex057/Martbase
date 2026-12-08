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

import { ReactElement, useCallback, useEffect, useState } from 'react';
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

// Keep the chart-local metric selector near the map controls, clear of the
// map legend and quick filters. Leaflet controls occupy the first 40px.
const FloatingSelector = styled.div`
  position: absolute;
  top: 12px;
  left: 64px;
  z-index: 1000;
  max-width: calc(100% - 76px);
`;

type Props = {
  metricFallbackState?: MapFallbackState;
  availableMetricLabels?: string[];
  activeMetricIndex?: number;
  dashboardId?: number;
  metric?: unknown;
  [key: string]: unknown;
};

export default function DHIS2MapWithBanner(props: Props): ReactElement {
  const state = props.metricFallbackState;
  const labels = props.availableMetricLabels ?? [];
  const setDataMask = props.setDataMask as
    | ((mask: {
        extraFormData: { custom_form_data: Record<string, number> };
      }) => void)
    | undefined;
  const [activeIndex, setActiveIndex] = useState<number>(
    typeof props.activeMetricIndex === 'number' ? props.activeMetricIndex : 0,
  );

  useEffect(() => {
    if (typeof props.activeMetricIndex === 'number') {
      setActiveIndex(props.activeMetricIndex);
    }
  }, [props.activeMetricIndex]);

  const handleSelect = useCallback((index: number) => {
    setActiveIndex(index);
    // In dashboards the data mask carries a chart-local query override. In
    // Explore, the Active metric control in the Data panel owns query state.
    setDataMask?.({
      extraFormData: {
        custom_form_data: { [ACTIVE_METRIC_KEY]: index },
      },
    });
  }, [setDataMask]);

  const {
    metricFallbackState: _ignored,
    availableMetricLabels: _ignoredLabels,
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
        {/* The re-run query returns the chosen metric; key the map by its
            result column so memoised value and legend selectors refresh. */}
        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        <DHIS2Map
          key={String(props.metric ?? 'default')}
          {...(rest as any)}
          metric={props.metric as any}
        />
        {labels.length >= 2 &&
          typeof props.dashboardId === 'number' &&
          props.dashboardId > 0 &&
          setDataMask && (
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
