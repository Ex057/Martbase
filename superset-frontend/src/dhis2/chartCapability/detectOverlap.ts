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

import { columnMetadata } from './eligibility';

/**
 * Front-end counterpart of ``superset/dhis2/aggregation_policy.detect_total_component_overlap``.
 *
 * Takes the dataset's column metadata (as seen through ``rawDatasource.columns``)
 * and the set of metric identifiers currently selected in the chart. Returns the
 * first overlap it finds, or ``null`` when the selection is safe.
 *
 * The frontend reads ``dhis2_is_total``, ``dhis2_total_of`` and
 * ``dhis2_component_of`` markers that the serving manifest publishes on each
 * column. When these markers are absent we treat the selection as safe —
 * the backend decides authoritativeness.
 */

export type ColumnLike = {
  column_name?: string;
  extra?: unknown;
};

export type Overlap = {
  total: string;
  components: string[];
};

function toStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map(v => (typeof v === 'string' ? v : String(v ?? ''))).filter(Boolean);
}

export function detectComponentOverlap(
  columns: ColumnLike[],
  selectedMetricColumns: string[],
): Overlap | null {
  const selected = new Set(selectedMetricColumns);
  const metadata = new Map<string, Record<string, unknown>>();
  for (const column of columns) {
    const name = column.column_name;
    if (!name) continue;
    metadata.set(name, columnMetadata(column.extra));
  }

  for (const name of selected) {
    const meta = metadata.get(name);
    if (!meta?.dhis2_is_total) continue;
    const members = toStringList(meta.dhis2_total_of);
    const offending = members.filter(member => selected.has(member));
    if (offending.length) {
      return { total: name, components: offending };
    }
  }

  for (const name of selected) {
    const meta = metadata.get(name);
    const parent = meta?.dhis2_component_of;
    if (!parent || typeof parent !== 'string') continue;
    if (selected.has(parent)) {
      return { total: parent, components: [name] };
    }
  }

  return null;
}
