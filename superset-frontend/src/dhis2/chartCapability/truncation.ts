/**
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

import type { TruncationInfo } from './types';

/**
 * Truncation disclosure helpers (G18).
 *
 * Plugins declare row/series limits on their build-query result and the
 * renderer surfaces the disclosure. Centralized here so the wording stays
 * identical across Table, Pivot, Bar, etc.
 */

export const TRUNCATION_KEY = '__dhis2_truncation';

export function emitTruncation<T extends object>(
  formData: T,
  info: TruncationInfo,
): T & Record<string, unknown> {
  return { ...formData, [TRUNCATION_KEY]: info };
}

export function readTruncation(formData: unknown): TruncationInfo | null {
  if (!formData || typeof formData !== 'object') return null;
  const raw = (formData as Record<string, unknown>)[TRUNCATION_KEY];
  if (!raw || typeof raw !== 'object') return null;
  return raw as TruncationInfo;
}

export function deriveFromResult(
  rows: number,
  rowLimit: number | undefined,
  seriesCount: number,
  seriesLimit: number | undefined,
  orderBy?: string,
): TruncationInfo {
  const rowHit = rowLimit != null && rows >= rowLimit;
  const seriesHit = seriesLimit != null && seriesCount >= seriesLimit;
  return {
    rowLimit,
    seriesLimit,
    orderBy,
    hit: rowHit || seriesHit,
  };
}

export function describeTruncation(info: TruncationInfo): string {
  if (!info.hit) return '';
  const parts: string[] = [];
  if (info.rowLimit) parts.push(`${info.rowLimit} rows`);
  if (info.seriesLimit) parts.push(`${info.seriesLimit} series`);
  const limits = parts.join(', ');
  const suffix = info.orderBy ? ` (ordered by ${info.orderBy})` : '';
  return `Result capped at ${limits}${suffix}. Percentages reflect the displayed subset.`;
}
