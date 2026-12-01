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
import type { ReferenceLine } from './types';

type Props = {
  value?: ReferenceLine[];
  onChange: (next: ReferenceLine[]) => void;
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
  grid-template-columns: 1fr 1fr 1fr 80px 100px auto;
  gap: 6px;
  align-items: center;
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

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.primary.base};
    outline-offset: 2px;
  }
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

const AddButton = styled(Button)`
  align-self: flex-start;
`;

function makeId(): string {
  return `ref-${Math.random().toString(36).slice(2, 8)}`;
}

export default function ReferenceLinesEditor({
  value,
  onChange,
}: Props): ReactElement {
  const lines = value ?? [];

  const update = useCallback(
    (index: number, patch: Partial<ReferenceLine>) => {
      const next = [...lines];
      next[index] = { ...next[index], ...patch };
      onChange(next);
    },
    [lines, onChange],
  );

  const remove = useCallback(
    (index: number) => onChange(lines.filter((_, i) => i !== index)),
    [lines, onChange],
  );

  const add = useCallback(
    () =>
      onChange([
        ...lines,
        {
          id: makeId(),
          value: 0,
          label: '',
          colour: undefined,
          style: 'dashed',
          axis: 'y',
        },
      ]),
    [lines, onChange],
  );

  return (
    <Container>
      {lines.map((line, index) => (
        <Row key={line.id || index}>
          <Input
            type="text"
            value={line.label ?? ''}
            placeholder={t('Label')}
            onChange={e => update(index, { label: e.target.value })}
          />
          <Input
            type="number"
            value={Number.isFinite(line.value) ? line.value : 0}
            onChange={e => update(index, { value: Number(e.target.value) })}
          />
          <Input
            type="color"
            value={line.colour ?? '#888888'}
            onChange={e => update(index, { colour: e.target.value })}
            aria-label={t('Line colour')}
          />
          <Select
            value={line.style ?? 'dashed'}
            onChange={e =>
              update(index, { style: e.target.value as ReferenceLine['style'] })
            }
          >
            <option value="solid">{t('Solid')}</option>
            <option value="dashed">{t('Dashed')}</option>
            <option value="dotted">{t('Dotted')}</option>
          </Select>
          <Select
            value={line.axis ?? 'y'}
            onChange={e =>
              update(index, { axis: e.target.value as ReferenceLine['axis'] })
            }
          >
            <option value="y">{t('Y axis')}</option>
            <option value="x">{t('X axis')}</option>
          </Select>
          <Button type="button" onClick={() => remove(index)}>
            {t('Remove')}
          </Button>
        </Row>
      ))}
      <AddButton type="button" onClick={add}>
        {t('+ Add reference line')}
      </AddButton>
    </Container>
  );
}
