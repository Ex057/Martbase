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

import type { FactGrain } from './types';

/**
 * Effective-grain resolver (G09).
 *
 * Grain is the answer to "what does one row represent?". We derive it from
 * three inputs:
 *
 *   1. The period column's stored grain (encoded on the column metadata via
 *      `dhis2_period_grain`, e.g. `MONTHLY`, `QUARTERLY`, `YEARLY`).
 *   2. The OU column's resolved level (`dhis2_ou_level`).
 *   3. Any additional dimension columns in the effective query.
 *
 * When any of these present conflicting grain markers (e.g. monthly rows
 * joined with annual rows) the resolver returns `'mixed'` so the caller can
 * require an authoritative parent choice before aggregating.
 */

type ColumnMetadata = Record<string, unknown>;

export type GrainInput = {
  periodColumns: ColumnMetadata[];
  ouColumns: ColumnMetadata[];
  dimensionColumns: ColumnMetadata[];
};

const PERIOD_GRAIN_MAP: Record<string, FactGrain['periodGrain']> = {
  DAY: 'day',
  DAILY: 'day',
  WEEK: 'week',
  WEEKLY: 'week',
  MONTH: 'month',
  MONTHLY: 'month',
  QUARTER: 'quarter',
  QUARTERLY: 'quarter',
  YEAR: 'year',
  YEARLY: 'year',
  ANNUAL: 'year',
  ANNUALLY: 'year',
};

function parseMetadata(column: ColumnMetadata | undefined): Record<string, unknown> {
  if (!column) return {};
  const raw = (column as Record<string, unknown>).extra ?? column;
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
}

function resolvePeriodGrain(
  columns: ColumnMetadata[],
): FactGrain['periodGrain'] {
  const seen = new Set<FactGrain['periodGrain']>();
  for (const col of columns) {
    const metadata = parseMetadata(col);
    const marker = metadata.dhis2_period_grain;
    if (typeof marker === 'string') {
      const key = marker.toUpperCase();
      const grain = PERIOD_GRAIN_MAP[key];
      if (grain) seen.add(grain);
    }
  }
  if (seen.size === 0) return null;
  if (seen.size === 1) return [...seen][0];
  return 'mixed';
}

function resolveOuLevel(columns: ColumnMetadata[]): FactGrain['ouLevel'] {
  const levels = new Set<number>();
  for (const col of columns) {
    const metadata = parseMetadata(col);
    const marker = metadata.dhis2_ou_level;
    const parsed =
      typeof marker === 'number'
        ? marker
        : typeof marker === 'string' && marker.trim() !== ''
          ? Number(marker)
          : NaN;
    if (Number.isFinite(parsed)) levels.add(parsed);
  }
  if (levels.size === 0) return null;
  if (levels.size === 1) return [...levels][0];
  return 'mixed';
}

export function resolveFactGrain(input: GrainInput): FactGrain {
  return {
    periodGrain: resolvePeriodGrain(input.periodColumns),
    ouLevel: resolveOuLevel(input.ouColumns),
    dimensions: input.dimensionColumns
      .map(col => {
        const metadata = parseMetadata(col);
        const name =
          (metadata.column_name as string | undefined) ??
          ((col as Record<string, unknown>).column_name as string | undefined);
        return name ?? '';
      })
      .filter(Boolean),
  };
}

export function isMixedGrain(grain: FactGrain): boolean {
  return grain.periodGrain === 'mixed' || grain.ouLevel === 'mixed';
}
