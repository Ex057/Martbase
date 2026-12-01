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

import { ReactElement } from 'react';
import { styled, t } from '@superset-ui/core';
import type { MapFallbackState } from 'src/dhis2/chartCapability';
import { ValidationBanner } from 'src/dhis2/components';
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
  [key: string]: unknown;
};

/**
 * Wraps the DHIS2Map renderer with the metric-fallback banner (G16 / G28).
 * transformProps now returns `metricFallbackState`; when `active` is true
 * the banner explains why the map is coloured by row counts.
 */
export default function DHIS2MapWithBanner(props: Props): ReactElement {
  const state = props.metricFallbackState;
  const { metricFallbackState: _ignored, ...rest } = props;
  return (
    <Wrapper>
      {state?.active && (
        <ValidationBanner level="warning">
          {state.message || t('Map is coloured by row counts.')}
        </ValidationBanner>
      )}
      <MapArea>
        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        <DHIS2Map {...(rest as any)} />
      </MapArea>
    </Wrapper>
  );
}
