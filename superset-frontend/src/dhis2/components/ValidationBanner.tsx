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

import { ReactElement, ReactNode, useState } from 'react';
import { styled, t } from '@superset-ui/core';

export type ValidationLevel = 'info' | 'warning' | 'error';

/**
 * Shared, visually calm validation banner used by DHIS2 charts, Map
 * wrappers and Pivot disclosure. The style is intentionally restrained —
 * a thin tonal surface with a semantic accent border, no gradient or
 * heavy shadow — so it reads clearly without overpowering the chart.
 */

type Props = {
  children: ReactNode;
  level?: ValidationLevel;
  dismissable?: boolean;
  dense?: boolean;
  role?: string;
  ariaLive?: 'polite' | 'assertive';
};

const Surface = styled.div<{ $level: ValidationLevel; $dense: boolean }>`
  padding: ${({ $dense }) => ($dense ? '4px 8px' : '6px 10px')};
  margin: 0 8px 8px;
  border-radius: 4px;
  border: 1px solid
    ${({ theme, $level }) =>
      $level === 'error'
        ? theme.colors.error.base
        : $level === 'info'
          ? theme.colors.info.base
          : theme.colors.warning.base};
  background: ${({ theme, $level }) =>
    $level === 'error'
      ? theme.colors.error.light2
      : $level === 'info'
        ? theme.colors.info.light2
        : theme.colors.warning.light1};
  color: ${({ theme }) => theme.colors.grayscale.dark1};
  font-size: 12px;
  line-height: 1.4;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
`;

const Dismiss = styled.button`
  background: transparent;
  border: 0;
  cursor: pointer;
  color: ${({ theme }) => theme.colors.grayscale.dark1};
  font-weight: 600;
  padding: 0 4px;
  line-height: 1;

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.primary.base};
    outline-offset: 2px;
  }
`;

export default function ValidationBanner({
  children,
  level = 'warning',
  dismissable = true,
  dense = false,
  role = 'status',
  ariaLive = 'polite',
}: Props): ReactElement | null {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;
  return (
    <Surface $level={level} $dense={dense} role={role} aria-live={ariaLive}>
      <span>{children}</span>
      {dismissable && (
        <Dismiss
          type="button"
          onClick={() => setDismissed(true)}
          aria-label={t('Dismiss notice')}
        >
          ×
        </Dismiss>
      )}
    </Surface>
  );
}
