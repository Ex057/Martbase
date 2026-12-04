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
 * OA-22 / FX-010 — per-series axis assignment + type override.
 *
 * Audit §3 FX-010: "Enable secondary axis, per-series axis and type
 * overrides are declared but not executed by common pipeline.
 * Implement axis creation, stable IDs and valid types."
 *
 * Consumes:
 *   - dhis2_fx_range_axis_secondary_enabled — boolean; when true
 *     (or implicitly when any axis entry is 'secondary') promote
 *     the yAxis to a 2-element array.
 *   - dhis2_fx_per_series_axis — [{ metricKey, axis }]
 *   - dhis2_fx_per_series_type — [{ metricKey, type }]
 *
 * Match strategy: each series is identified by its `id` OR its
 * `name` field (series id is the stable form_data identifier for
 * saved charts; name is the display label that may be verbose'd
 * by the plugin).  Entries are tried against both.
 *
 * Idempotent via `__dhis2PerSeriesApplied` marker on each series.
 * Derived series (trend overlays, forecast bands) are not touched —
 * their axis and type are inherited from the parent original.
 */

import {
  readPerSeriesAxis,
  readPerSeriesType,
  readRangeAxisOverrides,
  type PerSeriesAxisEntry,
  type PerSeriesTypeEntry,
} from '../readers';
import { isDerivedSeries } from '../derivedSeries';

const MARKER_FLAG = '__dhis2PerSeriesApplied';

function matchEntry<T extends { metricKey: string }>(
  series: any,
  entries: readonly T[],
): T | undefined {
  if (!series || typeof series !== 'object') return undefined;
  const id = typeof series.id === 'string' ? series.id : undefined;
  const name = typeof series.name === 'string' ? series.name : undefined;
  for (const entry of entries) {
    if (id === entry.metricKey || name === entry.metricKey) return entry;
  }
  return undefined;
}

function promoteYAxisToDual(option: any): void {
  if (Array.isArray(option.yAxis)) {
    if (option.yAxis.length < 2) {
      option.yAxis = [...option.yAxis, { type: 'value' }];
    }
    return;
  }
  const primary = option.yAxis ?? { type: 'value' };
  option.yAxis = [primary, { type: 'value' }];
}

export function applyPerSeries(option: any, formData: any): void {
  if (!option || typeof option !== 'object') return;
  if (!Array.isArray(option.series) || option.series.length === 0) return;

  const axisEntries = readPerSeriesAxis(formData);
  const typeEntries = readPerSeriesType(formData);
  const { secondaryEnabled } = readRangeAxisOverrides(formData);

  // Determine if a secondary axis is required.
  const anyEntryAsksSecondary = axisEntries.some(e => e.axis === 'secondary');
  const needSecondaryAxis = Boolean(secondaryEnabled) || anyEntryAsksSecondary;

  if (axisEntries.length === 0 && typeEntries.length === 0 && !secondaryEnabled) {
    return;
  }

  // Detect orientation — only vertical charts have a yAxis-based
  // secondary; horizontal maps to xAxis.
  const axisIs = (axis: any): string | undefined => {
    const first = Array.isArray(axis) ? axis[0] : axis;
    return typeof first?.type === 'string' ? first.type : undefined;
  };
  const horizontal =
    (axisIs(option.yAxis) === 'category' || axisIs(option.yAxis) === 'time') &&
    axisIs(option.xAxis) === 'value';

  // Promote to a dual axis when needed.  In horizontal mode the
  // promotion applies to xAxis (which is the value axis).
  if (needSecondaryAxis) {
    if (horizontal) {
      if (!Array.isArray(option.xAxis)) {
        const primary = option.xAxis ?? { type: 'value' };
        option.xAxis = [primary, { type: 'value' }];
      } else if (option.xAxis.length < 2) {
        option.xAxis = [...option.xAxis, { type: 'value' }];
      }
    } else {
      promoteYAxisToDual(option);
    }
  }

  // Patch each series.
  option.series = option.series.map((series: any) => {
    if (!series || typeof series !== 'object') return series;
    if (isDerivedSeries(series)) return series;
    if (series[MARKER_FLAG]) {
      // Already applied — but re-apply if the entries have changed
      // vs the marker's snapshot.  We don't snapshot, so just
      // overwrite freshly on every pass (still idempotent for the
      // same entries).
    }

    const axisHit = matchEntry(series, axisEntries);
    const typeHit = matchEntry(series, typeEntries);

    if (!axisHit && !typeHit) return series;

    const next: any = { ...series };
    if (axisHit) {
      const idx = axisHit.axis === 'secondary' ? 1 : 0;
      if (horizontal) next.xAxisIndex = idx;
      else next.yAxisIndex = idx;
    }
    if (typeHit) {
      next.type = typeHit.type;
    }
    next[MARKER_FLAG] = true;
    return next;
  });
}

export type { PerSeriesAxisEntry, PerSeriesTypeEntry };
