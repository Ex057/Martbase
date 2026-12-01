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
import type { PerMetricFormatter } from './types';

type Props = {
  value?: PerMetricFormatter[];
  onChange: (next: PerMetricFormatter[]) => void;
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
  grid-template-columns: 1.5fr 1fr 0.8fr 0.8fr auto;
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

export default function PerMetricFormatterEditor({
  value,
  onChange,
  availableMetrics = [],
}: Props): ReactElement {
  const items = value ?? [];

  const update = useCallback(
    (index: number, patch: Partial<PerMetricFormatter>) => {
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
    () => onChange([...items, { metricKey: '', numberFormat: ',.0f' }]),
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
            type="text"
            value={entry.numberFormat ?? ''}
            placeholder={t("Format (e.g. ',.0f')")}
            onChange={e => update(index, { numberFormat: e.target.value })}
          />
          <Input
            type="text"
            value={entry.prefix ?? ''}
            placeholder={t('Prefix')}
            onChange={e => update(index, { prefix: e.target.value })}
          />
          <Input
            type="text"
            value={entry.suffix ?? ''}
            placeholder={t('Suffix')}
            onChange={e => update(index, { suffix: e.target.value })}
          />
          <Button type="button" onClick={() => remove(index)}>
            {t('Remove')}
          </Button>
        </Row>
      ))}
      <Button type="button" onClick={add} style={{ alignSelf: 'flex-start' }}>
        {t('+ Add formatter')}
      </Button>
    </Container>
  );
}
