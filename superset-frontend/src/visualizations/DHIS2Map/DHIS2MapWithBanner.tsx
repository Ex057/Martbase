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

import { ReactElement, useCallback, useState } from 'react';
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

type Props = {
  metricFallbackState?: MapFallbackState;
  availableMetricLabels?: string[];
  activeMetricIndex?: number;
  [key: string]: unknown;
};

/**
 * Wraps DHIS2Map with the metric-fallback banner (G16 / G28) and the
 * flexibility metric selector. When the author preselected multiple
 * metrics the selector lets them switch the active one without
 * re-saving the chart.
 */
export default function DHIS2MapWithBanner(props: Props): ReactElement {
  const state = props.metricFallbackState;
  const labels = props.availableMetricLabels ?? [];
  const [activeIndex, setActiveIndex] = useState<number>(
    typeof props.activeMetricIndex === 'number' ? props.activeMetricIndex : 0,
  );

  const handleSelect = useCallback(
    (index: number) => {
      setActiveIndex(index);
      // Mutate the shared form-data bridge so buildQuery (which reads
      // ACTIVE_METRIC_KEY off the form data on the next render pass)
      // picks up the author's choice.
      if (typeof window !== 'undefined' && (window as any).__exploreFormData) {
        (window as any).__exploreFormData[ACTIVE_METRIC_KEY] = index;
      }
    },
    [],
  );

  const {
    metricFallbackState: _ignored,
    availableMetricLabels: _ignoredLabels,
    activeMetricIndex: _ignoredIndex,
    ...rest
  } = props;

  return (
    <Wrapper>
      {state?.active && (
        <ValidationBanner level="warning">
          {state.message || t('Map is coloured by row counts.')}
        </ValidationBanner>
      )}
      <MetricSelector
        labels={labels}
        activeIndex={activeIndex}
        onSelect={handleSelect}
      />
      <MapArea>
        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        <DHIS2Map {...(rest as any)} />
      </MapArea>
    </Wrapper>
  );
}
