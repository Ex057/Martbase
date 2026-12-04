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
 * Thin colour-picker control for the thresholds editor's fallback
 * colour and anywhere else an author needs to pick a single colour
 * without typing CSS.  Backs onto the browser's native `<input
 * type="color">` swatch picker — no hex / rgb() strings to copy.
 *
 * Output: a 6-digit hex string (e.g. "#eeeeee").  Empty string
 * when the author clears the field via the inline "No colour"
 * link.
 */

import { ReactElement, useCallback } from 'react';
import { styled, t } from '@superset-ui/core';

type Props = {
  value?: string;
  onChange: (next: string) => void;
};

const Row = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const Swatch = styled.input`
  padding: 0;
  height: 28px;
  width: 44px;
  border: 1px solid ${({ theme }) => theme.colorBorder};
  border-radius: 4px;
  cursor: pointer;
`;

const ClearLink = styled.button`
  background: transparent;
  border: none;
  padding: 0;
  font-size: 11px;
  color: ${({ theme }) => theme.colorTextSecondary};
  cursor: pointer;
  text-decoration: underline;

  &:hover {
    color: ${({ theme }) => theme.colorPrimary};
  }
`;

const EmptyLabel = styled.span`
  font-size: 12px;
  color: ${({ theme }) => theme.colorTextSecondary};
`;

const DEFAULT = '#cccccc';

export default function ColorSwatchControl({
  value,
  onChange,
}: Props): ReactElement {
  const current = value && value.length > 0 ? value : '';

  const onPick = useCallback(
    (hex: string) => onChange(hex),
    [onChange],
  );

  return (
    <Row>
      <Swatch
        type="color"
        value={current || DEFAULT}
        onChange={e => onPick(e.target.value)}
        aria-label={t('Colour')}
      />
      {current ? (
        <ClearLink type="button" onClick={() => onChange('')}>
          {t('Clear')}
        </ClearLink>
      ) : (
        <EmptyLabel>{t('None selected')}</EmptyLabel>
      )}
    </Row>
  );
}
