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

import { ChangeEvent, ReactElement } from 'react';
import { styled, t } from '@superset-ui/core';

/**
 * Compact active-metric selector for intentional single-metric charts
 * (Map, Big Number, Gauge…). Renders as a native select dropdown so it
 * fits inside the chart canvas. Dashboard maps place it beside the map
 * controls; other map contexts use their native Active metric control.
 * When fewer than two metrics are supplied the component returns null so
 * single-metric charts stay visually unchanged.
 */

type Props = {
  labels: string[];
  activeIndex: number;
  onSelect: (index: number) => void;
};

const Wrapper = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  background: ${({ theme }) => theme.colorBgContainer};
  border: 1px solid ${({ theme }) => theme.colorBorder};
  border-radius: 6px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
  font-size: 12px;
  line-height: 1.4;
`;

const Label = styled.span`
  color: ${({ theme }) => theme.colorTextSecondary};
  font-weight: 500;
  white-space: nowrap;
`;

const Select = styled.select`
  border: none;
  background: transparent;
  color: ${({ theme }) => theme.colorText};
  font-weight: 600;
  font-size: 12px;
  cursor: pointer;
  padding: 2px 4px;
  max-width: 200px;

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colorPrimary};
    outline-offset: 2px;
    border-radius: 3px;
  }
`;

export default function MetricSelector({
  labels,
  activeIndex,
  onSelect,
}: Props): ReactElement | null {
  if (!labels || labels.length < 2) return null;
  const handleChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const next = Number(event.target.value);
    if (Number.isFinite(next)) onSelect(next);
  };
  return (
    <Wrapper>
      <Label>{t('Metric')}</Label>
      <Select
        aria-label={t('Active metric')}
        value={activeIndex}
        onChange={handleChange}
      >
        {labels.map((label, index) => (
          <option key={`${index}:${label}`} value={index}>
            {label}
          </option>
        ))}
      </Select>
    </Wrapper>
  );
}
