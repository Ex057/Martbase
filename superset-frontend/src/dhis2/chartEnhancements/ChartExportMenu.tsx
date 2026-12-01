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
import { saveAs } from 'file-saver';
import { readEnabledExports } from './readers';

/**
 * Shared chart export menu. Renders a row of buttons for the exports the
 * author enabled (CSV/PNG/SVG/JSON). Each button is wired to a transport
 * supplied by the consumer: the dashboard / Explore page passes in the
 * chart's data, DOM node and serialised option so the correct binary
 * payload is produced.
 */

type Props = {
  formData: unknown;
  getData?: () => string;
  getPngBlob?: () => Promise<Blob | null>;
  getSvgString?: () => string | null;
  getJson?: () => unknown;
  filenameStem?: string;
};

const Bar = styled.div`
  display: flex;
  gap: 4px;
  justify-content: flex-end;
  padding: 2px 8px;
  font-size: 11px;
`;

const Button = styled.button`
  background: transparent;
  border: 1px solid ${({ theme }) => theme.colors.grayscale.light2};
  padding: 2px 8px;
  border-radius: 4px;
  cursor: pointer;
  color: ${({ theme }) => theme.colors.grayscale.dark1};

  &:hover {
    border-color: ${({ theme }) => theme.colors.primary.base};
    color: ${({ theme }) => theme.colors.primary.dark1};
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.primary.base};
    outline-offset: 2px;
  }
`;

export default function ChartExportMenu({
  formData,
  getData,
  getPngBlob,
  getSvgString,
  getJson,
  filenameStem = 'chart',
}: Props): ReactElement | null {
  const enabled = readEnabledExports(formData);
  if (!enabled.length) return null;

  const downloadCsv = useCallback(() => {
    if (!getData) return;
    const blob = new Blob([getData()], { type: 'text/csv;charset=utf-8' });
    saveAs(blob, `${filenameStem}.csv`);
  }, [getData, filenameStem]);

  const downloadPng = useCallback(async () => {
    if (!getPngBlob) return;
    const blob = await getPngBlob();
    if (blob) saveAs(blob, `${filenameStem}.png`);
  }, [getPngBlob, filenameStem]);

  const downloadSvg = useCallback(() => {
    if (!getSvgString) return;
    const svg = getSvgString();
    if (!svg) return;
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    saveAs(blob, `${filenameStem}.svg`);
  }, [getSvgString, filenameStem]);

  const downloadJson = useCallback(() => {
    if (!getJson) return;
    const blob = new Blob([JSON.stringify(getJson(), null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    saveAs(blob, `${filenameStem}.json`);
  }, [getJson, filenameStem]);

  return (
    <Bar role="toolbar" aria-label={t('Chart export')}>
      {enabled.includes('csv') && getData && (
        <Button type="button" onClick={downloadCsv}>
          {t('CSV')}
        </Button>
      )}
      {enabled.includes('png') && getPngBlob && (
        <Button type="button" onClick={downloadPng}>
          {t('PNG')}
        </Button>
      )}
      {enabled.includes('svg') && getSvgString && (
        <Button type="button" onClick={downloadSvg}>
          {t('SVG')}
        </Button>
      )}
      {enabled.includes('json') && getJson && (
        <Button type="button" onClick={downloadJson}>
          {t('JSON')}
        </Button>
      )}
    </Bar>
  );
}
