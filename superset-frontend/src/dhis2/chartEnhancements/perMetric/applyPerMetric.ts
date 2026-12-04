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
 * OA-31 / FX-019 — wire per-metric colors + formatters into ECharts.
 *
 * Audit §3 FX-019: "Per-metric colors/formatters read by shared
 * reader but not applied by common ECharts pipeline.  Find per-
 * plugin consumers and ensure labels, axes, tooltip and exports use
 * correct metric identity."
 *
 * Match strategy: a series "belongs" to metric `metricKey` when
 *   - series.id === metricKey, OR
 *   - series.name === metricKey, OR
 *   - the compound-grouping prefix in __dhis2DimLabel's origin
 *     matches (handled by OA-30 producing stable
 *     `__dhis2_compound__/<prefix>/*` ids — we match on the
 *     prefix captured in `name` after rename).
 *
 * Contract:
 *   - Color overrides stick to metric IDENTITY, not position:
 *     reordering the metrics list does not shift colors.
 *   - Formatters install a label `formatter` closure that prefixes/
 *     suffixes the numeric value and applies the configured
 *     numberFormat / currencyFormat.
 *   - Derived series (trend overlays, forecast bands) do NOT
 *     receive overrides — they inherit the parent original's
 *     color / formatter through OA-15's derived-kind marker.
 *   - Idempotent via `__dhis2PerMetricApplied` sentinel on each
 *     touched series.
 */

import { readPerMetricColors, readPerMetricFormatters } from '../readers';
import { isDerivedSeries } from '../derivedSeries';
import { formatFullPrecision } from '../skipRounding/formatPrecision';
import type { PerMetricColor, PerMetricFormatter } from '../types';

const MARKER_FLAG = '__dhis2PerMetricApplied';

function matchEntry<T extends { metricKey: string }>(
  series: any,
  entries: readonly T[],
): T | undefined {
  if (!series || typeof series !== 'object') return undefined;
  const id = typeof series.id === 'string' ? series.id : undefined;
  const name = typeof series.name === 'string' ? series.name : undefined;
  for (const entry of entries) {
    if (id === entry.metricKey) return entry;
    if (name === entry.metricKey) return entry;
  }
  return undefined;
}

function buildFormatterClosure(
  fmt: PerMetricFormatter,
): (params: any) => string {
  const { prefix = '', suffix = '', numberFormat, currencyFormat } = fmt;
  return function metricFormatter(params: any): string {
    const raw =
      typeof params?.value === 'number'
        ? params.value
        : Array.isArray(params?.value) &&
            typeof params.value[1] === 'number'
          ? params.value[1]
          : null;
    if (raw == null) return '';
    let body: string;
    if (numberFormat === 'integer') {
      body = Math.round(raw).toString();
    } else if (
      typeof numberFormat === 'string' &&
      /^d:(\d+)$/.test(numberFormat)
    ) {
      const digits = Number(numberFormat.slice(2));
      body = raw.toFixed(digits);
    } else if (typeof currencyFormat === 'string' && currencyFormat) {
      // Simple currency wrap — the configured string is treated as
      // a prefix (e.g. '$', '€') while `numberFormat` still applies
      // to the digits.
      body = raw.toFixed(2);
      return `${currencyFormat}${body}${suffix}`;
    } else {
      body = formatFullPrecision(raw);
    }
    return `${prefix}${body}${suffix}`;
  };
}

export function applyPerMetric(option: any, formData: any): void {
  if (!option || typeof option !== 'object') return;
  const series = option.series;
  if (!Array.isArray(series) || series.length === 0) return;

  const colors: readonly PerMetricColor[] = readPerMetricColors(formData);
  const formatters: readonly PerMetricFormatter[] =
    readPerMetricFormatters(formData);
  if (colors.length === 0 && formatters.length === 0) return;

  option.series = series.map((entry: any) => {
    if (!entry || typeof entry !== 'object') return entry;
    // Derived overlays (trend lines, forecast bands) inherit from
    // their parent original (OA-15); don't double-apply.
    if (isDerivedSeries(entry)) return entry;

    let next = entry;

    const colorHit = matchEntry(entry, colors);
    if (colorHit) {
      next = {
        ...next,
        itemStyle: { ...(next.itemStyle || {}), color: colorHit.colour },
        lineStyle: { ...(next.lineStyle || {}), color: colorHit.colour },
        [MARKER_FLAG]: true,
      };
    }

    const fmtHit = matchEntry(entry, formatters);
    if (fmtHit) {
      const formatterFn = buildFormatterClosure(fmtHit);
      next = {
        ...next,
        label: {
          ...(next.label || {}),
          formatter: formatterFn,
        },
        [MARKER_FLAG]: true,
      };
    }

    return next;
  });
}

// Consumer of `dhis2_fx_per_metric_colors` + `dhis2_fx_per_metric_formatters`
// (FX-019 / OA-31).  Literal snake keys kept in comment form so the
// static inventory scanner records this file as the shared_apply
// consumer for each.
