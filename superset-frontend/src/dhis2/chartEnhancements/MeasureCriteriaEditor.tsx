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
 * Row-based editor for the "Measure criteria" (HAVING-style)
 * predicate control.  Replaces the JSON TextAreaControl so authors
 * pick a metric, an operator from a dropdown, and type a numeric
 * threshold — no bracket-balancing required.
 *
 * Output shape matches the OA-10 contract: an array of
 * `{ metricKey, op, value }` where `op` is one of gt / lt / eq /
 * ne / gte / lte.
 */

import { ReactElement, useCallback, useMemo } from 'react';
import { styled, t } from '@superset-ui/core';

export type MeasureCriterion = {
  metricKey: string;
  op: 'gt' | 'lt' | 'eq' | 'ne' | 'gte' | 'lte';
  value: number | '';
};

type Props = {
  value?: MeasureCriterion[] | string;
  onChange: (next: MeasureCriterion[]) => void;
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
  grid-template-columns: 1.5fr 0.8fr 1fr 32px;
  gap: 6px;
  align-items: center;
`;

const Select = styled.select`
  padding: 2px 6px;
  font-size: 12px;
  border: 1px solid ${({ theme }) => theme.colorBorder};
  border-radius: 4px;
`;

const Input = styled.input`
  padding: 2px 6px;
  font-size: 12px;
  border: 1px solid ${({ theme }) => theme.colorBorder};
  border-radius: 4px;
  min-width: 0;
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

const OPS: Array<[MeasureCriterion['op'], string]> = [
  ['gt', '>'],
  ['gte', '≥'],
  ['lt', '<'],
  ['lte', '≤'],
  ['eq', '='],
  ['ne', '≠'],
];

function coerceEntries(raw: unknown): MeasureCriterion[] {
  if (Array.isArray(raw)) return raw as MeasureCriterion[];
  if (typeof raw === 'string' && raw.trim() !== '') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as MeasureCriterion[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export default function MeasureCriteriaEditor({
  value,
  onChange,
  availableMetrics = [],
}: Props): ReactElement {
  const items = useMemo(() => coerceEntries(value), [value]);

  const update = useCallback(
    (index: number, patch: Partial<MeasureCriterion>) => {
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
      { metricKey: availableMetrics[0] ?? '', op: 'gt', value: '' },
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
            value={entry.op}
            onChange={e =>
              update(index, {
                op: e.target.value as MeasureCriterion['op'],
              })
            }
          >
            {OPS.map(([op, label]) => (
              <option key={op} value={op}>
                {label}
              </option>
            ))}
          </Select>
          <Input
            type="number"
            value={entry.value === '' ? '' : entry.value}
            placeholder={t('value')}
            onChange={e => {
              const raw = e.target.value;
              update(index, { value: raw === '' ? '' : Number(raw) });
            }}
            aria-label={t('Criterion value')}
          />
          <IconButton
            type="button"
            onClick={() => remove(index)}
            aria-label={t('Remove criterion')}
            title={t('Remove')}
          >
            ×
          </IconButton>
        </Row>
      ))}
      <AddButton type="button" onClick={add}>
        {items.length === 0
          ? t('+ Add first criterion')
          : t('+ Add criterion')}
      </AddButton>
    </Container>
  );
}
