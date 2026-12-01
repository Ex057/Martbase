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

import { ReactElement, useCallback } from 'react';
import { styled, t } from '@superset-ui/core';
import type { PerMetricColor } from './types';

type Props = {
  value?: PerMetricColor[];
  onChange: (next: PerMetricColor[]) => void;
  availableMetrics?: string[];
};

const Container = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  border: 1px solid ${({ theme }) => theme.colors.grayscale.light2};
  border-radius: 4px;
  padding: 8px;
`;

const Row = styled.div`
  display: grid;
  grid-template-columns: 1.5fr 60px auto;
  gap: 6px;
  align-items: center;
`;

const Input = styled.input`
  padding: 2px 6px;
  font-size: 12px;
  border: 1px solid ${({ theme }) => theme.colors.grayscale.light2};
  border-radius: 4px;
  min-width: 0;
`;

const Select = styled.select`
  padding: 2px 6px;
  font-size: 12px;
  border: 1px solid ${({ theme }) => theme.colors.grayscale.light2};
  border-radius: 4px;
`;

const Button = styled.button`
  background: transparent;
  border: 1px solid ${({ theme }) => theme.colors.grayscale.light2};
  border-radius: 4px;
  padding: 2px 8px;
  cursor: pointer;
  font-size: 11px;

  &:hover {
    border-color: ${({ theme }) => theme.colors.primary.base};
  }
`;

export default function PerMetricColorEditor({
  value,
  onChange,
  availableMetrics = [],
}: Props): ReactElement {
  const items = value ?? [];

  const update = useCallback(
    (index: number, patch: Partial<PerMetricColor>) => {
      const next = [...items];
      next[index] = { ...next[index], ...patch };
      onChange(next);
    },
    [items, onChange],
  );

  const remove = useCallback(
    (index: number) => onChange(items.filter((_, i) => i !== index)),
    [items, onChange],
  );

  const add = useCallback(
    () => onChange([...items, { metricKey: '', colour: '#1976D2' }]),
    [items, onChange],
  );

  return (
    <Container>
      {items.map((entry, index) => (
        <Row key={`${entry.metricKey}-${index}`}>
          {availableMetrics.length ? (
            <Select
              value={entry.metricKey}
              onChange={e => update(index, { metricKey: e.target.value })}
            >
              <option value="">{t('Metric…')}</option>
              {availableMetrics.map(m => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </Select>
          ) : (
            <Input
              type="text"
              value={entry.metricKey}
              placeholder={t('Metric key')}
              onChange={e => update(index, { metricKey: e.target.value })}
            />
          )}
          <Input
            type="color"
            value={entry.colour}
            onChange={e => update(index, { colour: e.target.value })}
            aria-label={t('Colour')}
          />
          <Button type="button" onClick={() => remove(index)}>
            {t('Remove')}
          </Button>
        </Row>
      ))}
      <Button type="button" onClick={add} style={{ alignSelf: 'flex-start' }}>
        {t('+ Add colour')}
      </Button>
    </Container>
  );
}
