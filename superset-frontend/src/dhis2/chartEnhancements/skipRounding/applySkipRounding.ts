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
 * OA-18 / FX-005 — attach full-precision formatters to an ECharts
 * option when the author enables skip-rounding.
 *
 * Patches two surfaces:
 *   - `option.tooltip.valueFormatter` — used by ECharts for all
 *     tooltip numeric values across every series.
 *   - every `series[].label.formatter` — if the series carries a
 *     label with `show: true`, ensure the printed value preserves
 *     full precision.
 *
 * The author's existing formatters on either surface are left
 * untouched when skipRounding is FALSE — this is a strict opt-in.
 *
 * Idempotent via `__dhis2SkipRoundingApplied` marker on each series
 * so repeated enhancement passes do not nest formatter wrappers.
 */

import { readSkipRounding } from '../readers';
import { formatFullPrecision } from './formatPrecision';
import { isDerivedSeries } from '../derivedSeries';

const MARKER_FLAG = '__dhis2SkipRoundingApplied';

/**
 * Pull the observed value out of an ECharts tooltip/label callback
 * params object.  ECharts passes series data differently depending
 * on chart type — `params.value` for scalar data; `params.value[1]`
 * for `[x, y]` pairs; `params.data.value` for object data.  This
 * helper centralises the fallback chain.
 */
function extractNumericValue(params: any): number | null | undefined {
  if (params == null) return undefined;
  const direct = params.value;
  if (typeof direct === 'number') return direct;
  if (Array.isArray(direct) && typeof direct[1] === 'number') return direct[1];
  if (direct && typeof direct === 'object' && Array.isArray((direct as any).value)) {
    const inner = (direct as any).value;
    if (typeof inner[1] === 'number') return inner[1];
  }
  const dataObj = params.data;
  if (dataObj && typeof dataObj === 'object') {
    if (typeof (dataObj as any).value === 'number') return (dataObj as any).value;
    if (Array.isArray((dataObj as any).value)) {
      const inner = (dataObj as any).value;
      if (typeof inner[1] === 'number') return inner[1];
    }
  }
  return undefined;
}

export function applySkipRounding(option: any, formData: any): void {
  if (!readSkipRounding(formData)) return;
  if (!option || typeof option !== 'object') return;

  // ----- Tooltip surface --------------------------------------------------
  // ECharts option.tooltip is either a single object or an array; normalise
  // and install `valueFormatter` when absent / replace when author hasn't
  // already pinned a formatter.
  const installValueFormatter = (tt: any) => {
    if (!tt || typeof tt !== 'object') return tt;
    // Don't clobber an author-supplied formatter — they've made a
    // deliberate choice.  Only install when the slot is empty.
    if (typeof tt.valueFormatter === 'function') return tt;
    return { ...tt, valueFormatter: formatFullPrecision };
  };
  if (Array.isArray(option.tooltip)) {
    option.tooltip = option.tooltip.map(installValueFormatter);
  } else if (option.tooltip && typeof option.tooltip === 'object') {
    option.tooltip = installValueFormatter(option.tooltip);
  } else {
    option.tooltip = { valueFormatter: formatFullPrecision };
  }

  // ----- Label surface ----------------------------------------------------
  // For each bar/line series that has `label.show !== false`, install a
  // full-precision formatter if none is set.  Derived series (trend
  // overlays, forecast bands) keep whatever label config they already
  // have — their label.show is typically false anyway.
  if (Array.isArray(option.series)) {
    option.series = option.series.map((series: any) => {
      if (!series || typeof series !== 'object') return series;
      if (series.type !== 'bar' && series.type !== 'line') return series;
      if (isDerivedSeries(series)) return series;
      if (series[MARKER_FLAG]) return series; // idempotent

      const label = series.label;
      // Only install when the author hasn't explicitly disabled labels
      // AND hasn't provided their own formatter.
      if (label && typeof label === 'object' && label.show === false) {
        return series;
      }
      const existingFormatter =
        label && typeof label === 'object' ? (label as any).formatter : undefined;
      if (typeof existingFormatter === 'function' || typeof existingFormatter === 'string') {
        return series;
      }
      return {
        ...series,
        label: {
          ...(label || {}),
          formatter: (params: any) =>
            formatFullPrecision(extractNumericValue(params)),
        },
        [MARKER_FLAG]: true,
      };
    });
  }
}
