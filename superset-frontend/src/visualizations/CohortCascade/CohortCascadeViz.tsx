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
 *
 * Unless required by applicable law or agreed to in writing,
 * software distributed under the License is distributed on an
 * "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
 * KIND, either express or implied.  See the License for the
 * specific language governing permissions and limitations
 * under the License.
 */
/* eslint-disable theme-colors/no-literal-colors */
import React from 'react';
import { styled } from '@superset-ui/core';
import {
  ChartTitleBlock,
  chartTitleHeight,
} from 'src/components/ChartTitleBlock';
import { CohortCascadeChartProps, CascadeOrientation } from './types';

interface WrapperProps {
  $densityTier: string;
}

const DENSITY_PADDING: Record<string, number> = {
  compact: 8,
  standard: 16,
  presentation: 24,
};

const Wrapper = styled.div<WrapperProps>`
  width: 100%;
  height: 100%;
  overflow: auto;
  padding: ${({ $densityTier }) => DENSITY_PADDING[$densityTier] || 16}px;
  font-family: var(--pro-font-family, Inter, 'Segoe UI', Roboto, sans-serif);
`;

interface ContainerProps {
  $orientation: CascadeOrientation;
  $gap: number;
}

const Container = styled.div<ContainerProps>`
  display: flex;
  flex-direction: ${({ $orientation }) =>
    $orientation === 'horizontal' ? 'row' : 'column'};
  align-items: ${({ $orientation }) =>
    $orientation === 'horizontal' ? 'flex-end' : 'stretch'};
  gap: ${({ $gap }) => $gap}px;
  height: 100%;
  width: 100%;
`;

interface StageBlockProps {
  $orientation: CascadeOrientation;
}

const StageBlock = styled.div<StageBlockProps>`
  display: flex;
  flex-direction: column;
  align-items: center;
  flex: ${({ $orientation }) => ($orientation === 'horizontal' ? 1 : 'unset')};
  min-width: 0;
`;

interface BarProps {
  $heightPercent: number;
  $color: string;
  $radius: number;
  $orientation: CascadeOrientation;
  $emphasized?: boolean;
}

const Bar = styled.div<BarProps>`
  width: ${({ $orientation }) =>
    $orientation === 'horizontal' ? '100%' : '100%'};
  height: ${({ $orientation, $heightPercent }) =>
    $orientation === 'vertical' ? '48px' : `${Math.max(20, $heightPercent)}%`};
  background: ${({ $color }) => $color};
  border-radius: ${({ $radius }) => $radius}px;
  position: relative;
  transition: all 0.3s ease;
  min-height: 20px;
  ${({ $emphasized }) =>
    $emphasized
      ? 'box-shadow: 0 0 0 2px var(--pro-danger, #D32F2F); opacity: 0.85;'
      : ''}

  /* Width represents proportion in vertical layout */
  ${({ $orientation, $heightPercent }) =>
    $orientation === 'vertical'
      ? `width: ${Math.max(10, $heightPercent)}%; margin: 0 auto;`
      : ''}
`;

const StageLabel = styled.div<{ $size: number }>`
  font-size: ${({ $size }) => $size}px;
  font-weight: 600;
  color: var(--pro-text-secondary);
  text-align: center;
  margin-bottom: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
`;

const StageValue = styled.div<{ $size: number }>`
  font-size: ${({ $size }) => $size}px;
  font-weight: 700;
  color: var(--pro-text-primary);
  text-align: center;
  margin-top: 4px;
  font-variant-numeric: tabular-nums;
`;

const PercentBadge = styled.div<{ $type: 'retained' | 'lost' }>`
  font-size: 10px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: var(--pro-radius-chip, 999px);
  margin-top: 4px;
  background: ${({ $type }) =>
    $type === 'retained' ? 'var(--pro-success-bg)' : 'var(--pro-danger-bg)'};
  color: ${({ $type }) =>
    $type === 'retained' ? 'var(--pro-success)' : 'var(--pro-danger)'};
`;

interface ConnectorProps {
  $orientation: CascadeOrientation;
}

const Connector = styled.div<ConnectorProps>`
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--pro-text-muted);
  font-size: 16px;
  flex-shrink: 0;
  ${({ $orientation }) =>
    $orientation === 'horizontal'
      ? 'width: 24px;'
      : 'height: 12px; margin: -8px auto;'}
`;

const EmptyState = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: var(--pro-text-muted);
  font-size: 14px;
`;

export default function CohortCascadeViz(props: CohortCascadeChartProps) {
  const {
    width,
    height,
    groups,
    orientation,
    showConnectors,
    showPercentRetained,
    showPercentLost,
    showValues,
    barBorderRadius,
    barGap,
    labelFontSize,
    valueFontSize,
    chartTitle,
    connectorStyle = 'arrow',
    labelPlacement = 'outside',
    densityTier = 'standard',
    showDropoffEmphasis = true,
    nullValueText = '–',
  } = props;

  const titleHeight = chartTitle ? chartTitleHeight(chartTitle) : 0;
  const contentHeight = height - titleHeight;

  if (!groups.length) {
    return (
      <Wrapper style={{ width, height }} $densityTier={densityTier}>
        {chartTitle && <ChartTitleBlock {...chartTitle} />}
        <EmptyState>No cascade stages configured</EmptyState>
      </Wrapper>
    );
  }

  const maxValue = Math.max(
    1,
    ...groups.flatMap(group => group.stages.map(stage => stage.value ?? 0)),
  );
  return (
    <Wrapper
      style={{ width, height, overflow: 'auto' }}
      $densityTier={densityTier}
    >
      {chartTitle && <ChartTitleBlock {...chartTitle} />}
      {groups.map(({ id, label, stages }) => (
        <section key={id}>
          {label && <strong>{label}</strong>}
          <Container
            $orientation={orientation}
            $gap={barGap}
            style={{
              height: label ? Math.max(160, contentHeight - 32) : contentHeight,
            }}
          >
            {stages.map((stage, idx) => (
              <React.Fragment key={stage.label}>
                {idx > 0 && showConnectors && connectorStyle !== 'none' && (
                  <Connector $orientation={orientation}>
                    {connectorStyle === 'line'
                      ? orientation === 'horizontal'
                        ? '—'
                        : '|'
                      : orientation === 'horizontal'
                        ? '→'
                        : '↓'}
                  </Connector>
                )}
                <StageBlock $orientation={orientation}>
                  {labelPlacement === 'outside' && (
                    <StageLabel $size={labelFontSize}>{stage.label}</StageLabel>
                  )}
                  <Bar
                    $heightPercent={((stage.value ?? 0) / maxValue) * 100}
                    $color={stage.color}
                    $radius={barBorderRadius}
                    $orientation={orientation}
                    $emphasized={
                      showDropoffEmphasis && (stage.percentLost ?? 0) > 20
                    }
                  >
                    {labelPlacement === 'inside' && (
                      <StageLabel
                        $size={labelFontSize}
                        style={{
                          position: 'absolute',
                          top: '50%',
                          left: '50%',
                          transform: 'translate(-50%, -50%)',
                          color: '#fff',
                          textShadow: '0 1px 2px rgba(0,0,0,0.5)',
                          margin: 0,
                        }}
                      >
                        {stage.label}
                      </StageLabel>
                    )}
                  </Bar>
                  {labelPlacement === 'below' && (
                    <StageLabel $size={labelFontSize}>{stage.label}</StageLabel>
                  )}
                  {showValues && (
                    <StageValue $size={valueFontSize}>
                      {stage.value === null || stage.value === undefined
                        ? nullValueText
                        : stage.formattedValue}
                    </StageValue>
                  )}
                  {showPercentRetained &&
                    idx > 0 &&
                    stage.percentRetained !== null && (
                      <PercentBadge $type="retained">
                        {stage.percentRetained.toFixed(1)}% retained
                      </PercentBadge>
                    )}
                  {showPercentLost &&
                    stage.percentLost !== null &&
                    stage.percentLost > 0 && (
                      <PercentBadge $type="lost">
                        −{stage.percentLost.toFixed(1)}% lost
                      </PercentBadge>
                    )}
                </StageBlock>
              </React.Fragment>
            ))}
          </Container>
        </section>
      ))}
    </Wrapper>
  );
}
