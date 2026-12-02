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

/**
 * Relative period normalization (G12).
 *
 * The audit identified that Table had its own clause builder while Pivot
 * used the shared helper, so relative tokens resolved differently. This
 * module centralizes the vocabulary and the resolution so every plugin
 * sees the same expansion.
 *
 * The resolver is pure: it does not reach the backend. Database-aware
 * expansion still lives inside Superset's SQL-time logic; we normalize
 * only the token form so downstream filters agree.
 */

export type NormalizedPeriod =
  | { kind: 'fixed'; values: string[] }
  | { kind: 'relative'; token: RelativeToken; count: number }
  | { kind: 'empty' };

export type RelativeToken =
  | 'LAST_DAY'
  | 'LAST_WEEK'
  | 'LAST_MONTH'
  | 'LAST_QUARTER'
  | 'LAST_YEAR'
  | 'LAST_N_DAYS'
  | 'LAST_N_WEEKS'
  | 'LAST_N_MONTHS'
  | 'LAST_N_QUARTERS'
  | 'LAST_N_YEARS'
  | 'CURRENT_MONTH'
  | 'CURRENT_QUARTER'
  | 'CURRENT_YEAR'
  | 'MONTHS_THIS_YEAR'
  | 'QUARTERS_THIS_YEAR';

const RELATIVE_SET = new Set<string>([
  'LAST_DAY',
  'LAST_WEEK',
  'LAST_MONTH',
  'LAST_QUARTER',
  'LAST_YEAR',
  'CURRENT_MONTH',
  'CURRENT_QUARTER',
  'CURRENT_YEAR',
  'MONTHS_THIS_YEAR',
  'QUARTERS_THIS_YEAR',
]);

const LAST_N_RE = /^LAST_(\d+)_(DAYS|WEEKS|MONTHS|QUARTERS|YEARS)$/;

function toToken(value: string): RelativeToken | null {
  const upper = value.trim().toUpperCase();
  if (RELATIVE_SET.has(upper)) return upper as RelativeToken;
  const match = upper.match(LAST_N_RE);
  if (match) return `LAST_N_${match[2]}` as RelativeToken;
  return null;
}

function extractCount(value: string): number {
  const match = value.trim().toUpperCase().match(LAST_N_RE);
  return match ? Number(match[1]) : 1;
}

export function normalizePeriod(input: unknown): NormalizedPeriod {
  if (input == null) return { kind: 'empty' };
  const values = Array.isArray(input) ? input : [input];
  const stringified = values
    .map(v => (typeof v === 'string' ? v : v == null ? '' : String(v)))
    .filter(v => v !== '');
  if (!stringified.length) return { kind: 'empty' };

  const tokens = stringified
    .map(v => ({ raw: v, token: toToken(v) }))
    .filter(entry => entry.token !== null);

  if (tokens.length === stringified.length) {
    const first = tokens[0];
    return {
      kind: 'relative',
      token: first.token as RelativeToken,
      count: extractCount(first.raw),
    };
  }

  return { kind: 'fixed', values: stringified };
}

export function describePeriod(period: NormalizedPeriod): string {
  switch (period.kind) {
    case 'empty':
      return 'All periods';
    case 'fixed':
      return period.values.join(', ');
    case 'relative':
      if (period.token.startsWith('LAST_N_')) {
        return `Last ${period.count} ${period.token.replace('LAST_N_', '').toLowerCase()}`;
      }
      return period.token.replace(/_/g, ' ').toLowerCase();
    default:
      return 'Unknown';
  }
}
