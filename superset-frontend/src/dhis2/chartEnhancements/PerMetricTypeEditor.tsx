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

/**
 * Row-based per-series chart-type override editor.  Replaces the
 * JSON TextAreaControl for `dhis2_fx_per_series_type` so authors
 * pick Bar / Line / Area from a dropdown instead of typing JSON.
 */

import { ReactElement, useCallback, useMemo } from 'react';
import { styled, t } from '@superset-ui/core';
import type { PerSeriesTypeEntry } from './readers';

type Props = {
  value?: PerSeriesTypeEntry[] | string;
  onChange: (next: PerSeriesTypeEntry[]) => void;
  availableMetrics?: string[];
};

const Container = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  border: 1px solid ${({ theme }) => theme.colorBorder};
  border-radius: 4px;
  padding: 8px;
`;

const Row = styled.div`
  display: grid;
  grid-template-columns: 1.5fr 1fr 32px;
  gap: 6px;
  align-items: center;
`;

const Select = styled.select`
  padding: 2px 6px;
  font-size: 12px;
  border: 1px solid ${({ theme }) => theme.colorBorder};
  border-radius: 4px;
`;

const IconButton = styled.button`
  background: transparent;
  border: 1px solid transparent;
  border-radius: 4px;
  padding: 2px 6px;
  cursor: pointer;
  font-size: 14px;
  color: ${({ theme }) => theme.colorTextSecondary};

  &:hover {
    border-color: ${({ theme }) => theme.colorError};
    color: ${({ theme }) => theme.colorError};
  }
`;

const AddButton = styled.button`
  background: transparent;
  border: 1px dashed ${({ theme }) => theme.colorBorder};
  border-radius: 4px;
  padding: 4px 10px;
  cursor: pointer;
  font-size: 12px;
  align-self: flex-start;
  color: ${({ theme }) => theme.colorTextSecondary};

  &:hover {
    border-color: ${({ theme }) => theme.colorPrimary};
    color: ${({ theme }) => theme.colorPrimary};
  }
`;

function coerceEntries(raw: unknown): PerSeriesTypeEntry[] {
  if (Array.isArray(raw)) return raw as PerSeriesTypeEntry[];
  if (typeof raw === 'string' && raw.trim() !== '') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as PerSeriesTypeEntry[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

const TYPE_CHOICES: Array<PerSeriesTypeEntry['type']> = ['bar', 'line', 'area'];

export default function PerMetricTypeEditor({
  value,
  onChange,
  availableMetrics = [],
}: Props): ReactElement {
  const items = useMemo(() => coerceEntries(value), [value]);

  const update = useCallback(
    (index: number, patch: Partial<PerSeriesTypeEntry>) => {
      const next = items.map((entry, i) =>
        i === index ? { ...entry, ...patch } : entry,
      );
      onChange(next);
    },
    [items, onChange],
  );

  const remove = useCallback(
    (index: number) => onChange(items.filter((_, i) => i !== index)),
    [items, onChange],
  );

  const add = useCallback(() => {
    onChange([
      ...items,
      { metricKey: availableMetrics[0] ?? '', type: 'line' },
    ]);
  }, [items, onChange, availableMetrics]);

  return (
    <Container>
      {items.map((entry, index) => (
        <Row key={`${entry.metricKey}-${index}`}>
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
          <Select
            value={entry.type}
            onChange={e =>
              update(index, {
                type: (TYPE_CHOICES.includes(
                  e.target.value as PerSeriesTypeEntry['type'],
                )
                  ? e.target.value
                  : 'line') as PerSeriesTypeEntry['type'],
              })
            }
          >
            <option value="bar">{t('Bar')}</option>
            <option value="line">{t('Line')}</option>
            <option value="area">{t('Area')}</option>
          </Select>
          <IconButton
            type="button"
            onClick={() => remove(index)}
            aria-label={t('Remove chart-type override')}
            title={t('Remove')}
          >
            ×
          </IconButton>
        </Row>
      ))}
      <AddButton type="button" onClick={add}>
        {items.length === 0
          ? t('+ Add first chart-type override')
          : t('+ Add chart-type override')}
      </AddButton>
    </Container>
  );
}
