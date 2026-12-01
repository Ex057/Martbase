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

/**
 * Shared active-metric selector for intentional single-metric charts
 * (Big Number, Gauge, Map, …). Renders an accessible row of radio chips
 * above the chart canvas. When only one metric is supplied the component
 * returns null so charts with a single metric stay visually unchanged.
 */

type Props = {
  labels: string[];
  activeIndex: number;
  onSelect: (index: number) => void;
  compact?: boolean;
};

const Bar = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 4px 8px;
  margin: 0 8px 8px;
  border-bottom: 1px solid ${({ theme }) => theme.colors.grayscale.light2};
  font-size: 12px;
  align-items: center;
`;

const Label = styled.span`
  color: ${({ theme }) => theme.colors.grayscale.dark1};
  font-weight: 600;
  margin-right: 4px;
`;

const Chip = styled.button<{ $active: boolean }>`
  padding: 2px 10px;
  border-radius: 999px;
  border: 1px solid
    ${({ theme, $active }) =>
      $active ? theme.colors.primary.base : theme.colors.grayscale.light2};
  background: ${({ theme, $active }) =>
    $active ? theme.colors.primary.light2 : 'transparent'};
  color: ${({ theme, $active }) =>
    $active ? theme.colors.primary.dark1 : theme.colors.grayscale.dark1};
  cursor: pointer;
  font-size: 12px;
  line-height: 1.4;

  &:hover {
    border-color: ${({ theme }) => theme.colors.primary.base};
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.primary.base};
    outline-offset: 2px;
  }
`;

export default function MetricSelector({
  labels,
  activeIndex,
  onSelect,
  compact = false,
}: Props): ReactElement | null {
  if (!labels || labels.length < 2) return null;
  return (
    <Bar role="radiogroup" aria-label={t('Active metric')}>
      {!compact && <Label>{t('Active metric')}</Label>}
      {labels.map((label, index) => (
        <Chip
          key={`${index}:${label}`}
          type="button"
          role="radio"
          aria-checked={index === activeIndex}
          $active={index === activeIndex}
          onClick={() => onSelect(index)}
        >
          {label}
        </Chip>
      ))}
    </Bar>
  );
}
