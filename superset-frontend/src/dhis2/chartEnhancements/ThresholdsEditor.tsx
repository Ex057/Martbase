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
 * End-user threshold editor.
 *
 * Replaces the OA-43 "paste JSON" TextAreaControl + "type CSS colour"
 * TextControl with a row-based editor: authors add thresholds by
 * clicking "+ Add", picking a colour from the native swatch picker,
 * typing a numeric value, and (optionally) a label.  No JSON, no
 * hex codes.
 *
 * Output shape is identical to the reader's input contract
 * (`readThresholdSpec`): an array of `{ id, value, color, label? }`
 * objects.  IDs are stable — generated on first add so save/reload
 * preserves identity for cross-filter + ordering.
 */

import { ReactElement, useCallback, useMemo } from 'react';
import { styled, t } from '@superset-ui/core';

export type ThresholdRow = {
  id: string;
  value: number | '';
  color: string;
  label?: string;
};

type Props = {
  value?: ThresholdRow[];
  onChange: (next: ThresholdRow[]) => void;
};

const DEFAULT_COLORS = [
  '#2ecc71', // green — low / good
  '#f1c40f', // yellow — warn
  '#e67e22', // orange
  '#e74c3c', // red — high / critical
  '#9b59b6', // purple
  '#3498db', // blue
];

const Container = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  border: 1px solid ${({ theme }) => theme.colorBorder};
  border-radius: 4px;
  padding: 8px;
`;

const Header = styled.div`
  display: grid;
  grid-template-columns: 1fr 1.5fr 60px 32px;
  gap: 6px;
  font-size: 11px;
  color: ${({ theme }) => theme.colorTextSecondary};
  padding: 0 2px;
`;

const Row = styled.div`
  display: grid;
  grid-template-columns: 1fr 1.5fr 60px 32px;
  gap: 6px;
  align-items: center;
`;

const Input = styled.input`
  padding: 2px 6px;
  font-size: 12px;
  border: 1px solid ${({ theme }) => theme.colorBorder};
  border-radius: 4px;
  min-width: 0;
`;

const ColorInput = styled.input`
  padding: 0;
  height: 24px;
  width: 100%;
  border: 1px solid ${({ theme }) => theme.colorBorder};
  border-radius: 4px;
  cursor: pointer;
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

function generateId(): string {
  // Short, stable, URL-safe.  Collisions are only a concern across
  // thresholds authored in the same spec; a 7-char base36 suffix
  // over a timestamp gives plenty of headroom.
  return `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 9)}`;
}

function pickDefaultColor(existingCount: number): string {
  return DEFAULT_COLORS[existingCount % DEFAULT_COLORS.length];
}

export default function ThresholdsEditor({
  value,
  onChange,
}: Props): ReactElement {
  const items = useMemo(() => value ?? [], [value]);

  const update = useCallback(
    (index: number, patch: Partial<ThresholdRow>) => {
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
      {
        id: generateId(),
        value: '',
        color: pickDefaultColor(items.length),
        label: '',
      },
    ]);
  }, [items, onChange]);

  return (
    <Container>
      {items.length > 0 && (
        <Header>
          <span>{t('Value')}</span>
          <span>{t('Label (optional)')}</span>
          <span>{t('Colour')}</span>
          <span />
        </Header>
      )}
      {items.map((entry, index) => (
        <Row key={entry.id}>
          <Input
            type="number"
            value={entry.value === '' ? '' : entry.value}
            placeholder={t('e.g. 80')}
            onChange={e => {
              const raw = e.target.value;
              update(index, {
                value: raw === '' ? '' : Number(raw),
              });
            }}
            aria-label={t('Threshold value')}
          />
          <Input
            type="text"
            value={entry.label ?? ''}
            placeholder={t('e.g. High')}
            onChange={e => update(index, { label: e.target.value })}
            aria-label={t('Threshold label')}
          />
          <ColorInput
            type="color"
            value={entry.color}
            onChange={e => update(index, { color: e.target.value })}
            aria-label={t('Threshold colour')}
          />
          <IconButton
            type="button"
            onClick={() => remove(index)}
            aria-label={t('Remove threshold')}
            title={t('Remove')}
          >
            ×
          </IconButton>
        </Row>
      ))}
      <AddButton type="button" onClick={add}>
        {items.length === 0 ? t('+ Add first threshold') : t('+ Add threshold')}
      </AddButton>
    </Container>
  );
}
