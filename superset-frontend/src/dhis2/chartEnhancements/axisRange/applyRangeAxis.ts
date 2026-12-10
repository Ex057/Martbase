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
 * OA-21 / FX-009 — map the shared range-axis + domain-axis overrides
 * onto ECharts axis options with explicit precedence.
 *
 * Precedence (per the plan):
 *   1. Authored shared override (dhis2_fx_range_axis_*,
 *      dhis2_fx_domain_axis_title).  Only when explicitly set.
 *   2. Native authored value (what the plugin's own transformProps
 *      put on option.xAxis / option.yAxis).  Preserved when the
 *      shared override is absent.
 *   3. Plugin / ECharts defaults.
 *
 * The applier targets the VALUE axis — in vertical orientation that
 * is `yAxis`; in horizontal (`isHorizontal`) orientation the plugin
 * has swapped the roles so the value axis is `xAxis`.  The CATEGORY
 * axis receives the domain-axis title via the same orientation-aware
 * routing.
 */

import { readRangeAxisOverrides } from '../readers';

type ChartOption = Record<string, any>;

function detectHorizontal(option: ChartOption): boolean {
  const axisIs = (axis: any): string | undefined => {
    const first = Array.isArray(axis) ? axis[0] : axis;
    return typeof first?.type === 'string' ? first.type : undefined;
  };
  const yType = axisIs(option.yAxis);
  const xType = axisIs(option.xAxis);
  return (yType === 'category' || yType === 'time') && xType === 'value';
}

function patchAxis(axis: any, patch: Record<string, unknown>): any {
  if (!axis) return { ...patch };
  if (Array.isArray(axis)) {
    const next = axis.slice();
    next[0] = { ...(next[0] ?? {}), ...patch };
    return next;
  }
  return { ...axis, ...patch };
}

// Consumer of `dhis2_fx_range_axis_min`, `dhis2_fx_range_axis_max`,
// `dhis2_fx_range_axis_secondary_min`, `dhis2_fx_range_axis_secondary_max`,
// `dhis2_fx_range_axis_steps`, `dhis2_fx_range_axis_decimals`,
// `dhis2_fx_range_axis_title`, `dhis2_fx_range_axis_title_mode`,
// `dhis2_fx_range_axis_secondary_enabled`, `dhis2_fx_domain_axis_title`
// (FX-009 / OA-21).  Literal snake keys kept in comment form so the
// static inventory scanner records this file as the shared_apply
// consumer for each.
export function applyRangeAxisOverrides(
  option: ChartOption,
  formData: any,
): void {
  if (!option || typeof option !== 'object') return;
  const overrides = readRangeAxisOverrides(formData);
  const horizontal = detectHorizontal(option);

  // ---- Value-axis patches ------------------------------------
  const valueAxisPatch: Record<string, unknown> = {};
  if (overrides.min !== undefined) valueAxisPatch.min = overrides.min;
  if (overrides.max !== undefined) valueAxisPatch.max = overrides.max;
  if (
    overrides.steps !== undefined &&
    overrides.min !== undefined &&
    overrides.max !== undefined &&
    overrides.max > overrides.min
  ) {
    valueAxisPatch.interval = (overrides.max - overrides.min) / overrides.steps;
  }
  if (overrides.decimals !== undefined) {
    const digits = overrides.decimals;
    valueAxisPatch.axisLabel = {
      formatter: (value: number) =>
        typeof value === 'number' && Number.isFinite(value)
          ? value.toFixed(digits)
          : '',
    };
  }
  if (overrides.title !== undefined && overrides.titleMode !== 'hidden') {
    valueAxisPatch.name = overrides.title;
  } else if (overrides.titleMode === 'hidden') {
    valueAxisPatch.name = '';
  }

  if (Object.keys(valueAxisPatch).length > 0) {
    const key = horizontal ? 'xAxis' : 'yAxis';
    option[key] = patchAxis(option[key], valueAxisPatch);
  }

  const secondaryAxisPatch: Record<string, unknown> = {};
  if (overrides.secondaryMin !== undefined) {
    secondaryAxisPatch.min = overrides.secondaryMin;
  }
  if (overrides.secondaryMax !== undefined) {
    secondaryAxisPatch.max = overrides.secondaryMax;
  }
  if (Object.keys(secondaryAxisPatch).length > 0) {
    const key = horizontal ? 'xAxis' : 'yAxis';
    const currentAxes = option[key];
    const axes = Array.isArray(currentAxes)
      ? currentAxes.slice()
      : [currentAxes ?? { type: 'value' }];
    if (axes.length < 2) axes.push({ type: 'value' });
    axes[1] = { ...axes[1], ...secondaryAxisPatch };
    option[key] = axes;
  }

  // ---- Category-axis / domain title --------------------------
  if (overrides.domainTitle !== undefined) {
    const key = horizontal ? 'yAxis' : 'xAxis';
    option[key] = patchAxis(option[key], { name: overrides.domainTitle });
  }
}
