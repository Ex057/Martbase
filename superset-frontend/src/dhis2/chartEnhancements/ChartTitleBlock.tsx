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

import { ReactElement } from 'react';
import { styled } from '@superset-ui/core';
import { readChartTitle } from './readers';

/**
 * Universal title + subtitle block rendered above the chart canvas when
 * the author has filled one or both of ``dhis2_fx_chart_title`` /
 * ``dhis2_fx_chart_subtitle``. Alignment and colour honour the matching
 * form-data keys. Collapses to null (no DOM) when both are empty.
 */

const Container = styled.div<{ $align: 'left' | 'center' | 'right' }>`
  display: flex;
  flex-direction: column;
  padding: 4px 8px 6px;
  text-align: ${({ $align }) => $align};
`;

const Title = styled.div<{ $colour?: string }>`
  font-size: 14px;
  font-weight: 600;
  color: ${({ theme, $colour }) => $colour ?? theme.colors.grayscale.dark1};
`;

const Subtitle = styled.div<{ $colour?: string }>`
  font-size: 12px;
  color: ${({ theme, $colour }) => $colour ?? theme.colors.grayscale.base};
`;

type Props = {
  formData: unknown;
};

export default function ChartTitleBlock({ formData }: Props): ReactElement | null {
  const { title, subtitle, align, colour } = readChartTitle(formData);
  if (!title && !subtitle) return null;
  return (
    <Container $align={align as any}>
      {title && <Title $colour={colour}>{title}</Title>}
      {subtitle && <Subtitle $colour={colour}>{subtitle}</Subtitle>}
    </Container>
  );
}
