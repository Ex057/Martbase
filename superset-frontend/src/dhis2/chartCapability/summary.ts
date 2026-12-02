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

import type { EffectiveLayout, EffectiveRole, TruncationInfo } from './types';

/**
 * Effective-selection summary (G14).
 *
 * Human-readable description of the effective layout. Consumed by the chart
 * validation banner, the data preview footer, tooltips, and the plotted CSV
 * exporter so that legend, tooltips and CSV all describe the same intent.
 */

export type SelectionSummary = {
  included: string[];
  rejected: { field: string; role: string; reason: string }[];
  filters: string[];
  grainLine: string;
  aggregationLine: string;
  truncationLine?: string;
};

function joinOrEmpty(list: string[]): string {
  if (!list.length) return '';
  if (list.length === 1) return list[0];
  const last = list[list.length - 1];
  return `${list.slice(0, -1).join(', ')} and ${last}`;
}

function describeRole(role: EffectiveRole): string {
  return `${role.role}: ${role.included.join(', ')}`;
}

function describeGrain(layout: EffectiveLayout): string {
  const parts: string[] = [];
  if (layout.factGrain.periodGrain) {
    parts.push(`period ${layout.factGrain.periodGrain}`);
  }
  if (layout.factGrain.ouLevel !== null) {
    parts.push(
      `ou level ${
        layout.factGrain.ouLevel === 'mixed' ? 'mixed' : layout.factGrain.ouLevel
      }`,
    );
  }
  if (layout.factGrain.dimensions.length) {
    parts.push(`dims ${layout.factGrain.dimensions.join(' × ')}`);
  }
  return parts.length ? `One value per ${parts.join(', ')}` : 'Dataset grain';
}

function describeAggregation(layout: EffectiveLayout): string {
  const entries = Object.entries(layout.aggregationPolicies);
  if (!entries.length) return 'No aggregation policy declared';
  return entries
    .map(([metric, policy]) => {
      const tag = policy.additive ? 'additive' : 'non-additive';
      return `${metric}: ${policy.method}${
        policy.weightedBy ? ` by ${policy.weightedBy}` : ''
      } (${tag})`;
    })
    .join('; ');
}

function describeTruncation(info: TruncationInfo): string {
  const limits: string[] = [];
  if (info.rowLimit) limits.push(`${info.rowLimit} rows`);
  if (info.seriesLimit) limits.push(`${info.seriesLimit} series`);
  const suffix = info.orderBy ? ` ordered by ${info.orderBy}` : '';
  return `Truncated to ${joinOrEmpty(limits)}${suffix}`;
}

export function summarize(layout: EffectiveLayout): SelectionSummary {
  const included = layout.roles.flatMap(role =>
    role.included.length ? [describeRole(role)] : [],
  );
  const rejected = layout.roles.flatMap(role =>
    role.rejected.map(r => ({ field: r.field, role: role.role, reason: r.reason })),
  );
  const filters = layout.filters.map(
    f => `${f.field} ${f.op} ${JSON.stringify(f.value)}`,
  );
  return {
    included,
    rejected,
    filters,
    grainLine: describeGrain(layout),
    aggregationLine: describeAggregation(layout),
    truncationLine:
      layout.truncation && layout.truncation.hit
        ? describeTruncation(layout.truncation)
        : undefined,
  };
}

export function summaryToPlainText(summary: SelectionSummary): string {
  const lines = [
    summary.included.length
      ? `Included: ${summary.included.join(' | ')}`
      : 'No roles assigned.',
    summary.rejected.length
      ? `Rejected: ${summary.rejected
          .map(r => `${r.field} from ${r.role} (${r.reason})`)
          .join(' | ')}`
      : '',
    summary.filters.length
      ? `Filters: ${summary.filters.join(' | ')}`
      : '',
    `Grain: ${summary.grainLine}`,
    `Aggregation: ${summary.aggregationLine}`,
    summary.truncationLine ? `Truncation: ${summary.truncationLine}` : '',
  ].filter(Boolean);
  return lines.join('\n');
}
