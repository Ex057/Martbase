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
 * Row-based per-series axis-assignment editor.  Replaces the JSON
 * TextAreaControl that previously forced authors to hand-type
 * `[{"metricKey":"m","axis":"primary"}]`.
 *
 * Reader (`readPerSeriesAxis`) already accepts a parsed array OR
 * a JSON string, so swapping control types here is backward-
 * compatible with saved charts.
 */

import { ReactElement, useCallback, useMemo } from 'react';
import { styled, t } from '@superset-ui/core';
import type { PerSeriesAxisEntry } from './readers';

type Props = {
  value?: PerSeriesAxisEntry[] | string;
  onChange: (next: PerSeriesAxisEntry[]) => void;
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

  &:disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }
`;

function coerceEntries(raw: unknown): PerSeriesAxisEntry[] {
  if (Array.isArray(raw)) return raw as PerSeriesAxisEntry[];
  if (typeof raw === 'string' && raw.trim() !== '') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as PerSeriesAxisEntry[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export default function PerMetricAxisEditor({
  value,
  onChange,
  availableMetrics = [],
}: Props): ReactElement {
  const items = useMemo(() => coerceEntries(value), [value]);

  const update = useCallback(
    (index: number, patch: Partial<PerSeriesAxisEntry>) => {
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
    const nextMetric = availableMetrics.find(
      metric => !items.some(entry => entry.metricKey === metric),
    );
    if (!nextMetric) return;
    onChange([
      ...items,
      { metricKey: nextMetric, axis: 'primary' },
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
            value={entry.axis}
            onChange={e =>
              update(index, {
                axis: e.target.value === 'secondary' ? 'secondary' : 'primary',
              })
            }
          >
            <option value="primary">{t('Primary axis')}</option>
            <option value="secondary">{t('Secondary axis')}</option>
          </Select>
          <IconButton
            type="button"
            onClick={() => remove(index)}
            aria-label={t('Remove axis assignment')}
            title={t('Remove')}
          >
            ×
          </IconButton>
        </Row>
      ))}
      <AddButton
        type="button"
        onClick={add}
        disabled={
          !availableMetrics.some(
            metric => !items.some(item => item.metricKey === metric),
          )
        }
      >
        {items.length === 0
          ? t('+ Add first axis assignment')
          : t('+ Add axis assignment')}
      </AddButton>
    </Container>
  );
}
