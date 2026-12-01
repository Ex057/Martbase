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

import { getCapability, getRole } from './registry';
import type { EffectiveLayout, EffectiveRole, RoleKind } from './types';

/**
 * Role-aware chart-switching (G25).
 *
 * Given the previous viz type's resolved layout and the next viz type,
 * produce (a) the preserved layout under the next contract and (b) a list
 * of pending selections that no longer have a role. The host plugin is
 * expected to display the pending list and let the author assign them.
 *
 * This file does not touch form_data directly — adapters wrap it and
 * marshal to/from the host plugin's control conventions.
 */

const COMPATIBLE_ROLES: Record<RoleKind, RoleKind[]> = {
  category_x: ['category_x', 'row', 'spoke', 'stage', 'slice'],
  category_y: ['category_y', 'column', 'row'],
  series: ['series', 'color', 'column', 'panel'],
  slice: ['slice', 'category_x', 'spoke', 'stage'],
  row: ['row', 'category_y', 'category_x', 'slice'],
  column: ['column', 'series'],
  panel: ['panel', 'layer', 'series'],
  layer: ['layer', 'panel'],
  stage: ['stage', 'category_x', 'slice'],
  spoke: ['spoke', 'category_x', 'slice'],
  size: ['size'],
  color: ['color', 'series'],
  tooltip: ['tooltip', 'filter'],
  filter: ['filter'],
  metric_selector: ['metric_selector'],
  metric_panels: ['metric_panels', 'panel'],
};

export type SwitchResult = {
  layout: EffectiveLayout;
  pending: { field: string; priorRole: RoleKind; reason: string }[];
};

export function switchChart(
  priorLayout: EffectiveLayout,
  nextVizType: string,
): SwitchResult {
  const nextCap = getCapability(nextVizType);
  if (!nextCap) {
    // Unknown target — preserve as-is and let the host plugin reconcile.
    return {
      layout: { ...priorLayout, vizType: nextVizType },
      pending: [],
    };
  }

  const remainingByRole = new Map<RoleKind, number>();
  for (const role of nextCap.roles) {
    const limit =
      role.cardinality.kind === 'single'
        ? 1
        : role.cardinality.kind === 'range'
          ? role.cardinality.max
          : Number.POSITIVE_INFINITY;
    remainingByRole.set(role.role, limit);
  }

  const newRoles: EffectiveRole[] = nextCap.roles.map(r => ({
    role: r.role,
    included: [],
    rejected: [],
  }));
  const pending: SwitchResult['pending'] = [];

  const findSlot = (role: RoleKind): EffectiveRole | undefined =>
    newRoles.find(nr => nr.role === role);

  for (const priorRole of priorLayout.roles) {
    const candidates = COMPATIBLE_ROLES[priorRole.role] ?? [priorRole.role];
    for (const field of priorRole.included) {
      let placed = false;
      for (const candidate of candidates) {
        const slot = findSlot(candidate);
        const remaining = remainingByRole.get(candidate) ?? 0;
        if (slot && remaining > 0) {
          slot.included.push(field);
          remainingByRole.set(candidate, remaining - 1);
          placed = true;
          break;
        }
      }
      if (!placed) {
        pending.push({
          field,
          priorRole: priorRole.role,
          reason: nextCap.roles.length
            ? `No compatible role on ${nextVizType}.`
            : `${nextVizType} has no roles registered.`,
        });
      }
    }
  }

  // Validate measure counts against the next role's measure cardinality.
  // Overflow is placed into the metric_selector role (flexibility contract),
  // so the chart keeps the full selection and surfaces a UI selector for
  // the active one — nothing is silently dropped on switch.
  const selectorSlot = newRoles.find(role => role.role === 'metric_selector');
  for (const role of nextCap.roles) {
    if (!role.fieldKinds.includes('metric')) continue;
    if (role.cardinality.kind === 'single' && priorLayout.metrics.length > 1) {
      const overflow = priorLayout.metrics.slice(1);
      if (selectorSlot) {
        selectorSlot.included.push(...overflow);
      } else {
        pending.push(
          ...overflow.map(m => ({
            field: m,
            priorRole: 'size' as RoleKind,
            reason: `${role.label} accepts one metric.`,
          })),
        );
      }
    }
  }

  return {
    layout: {
      ...priorLayout,
      vizType: nextVizType,
      roles: newRoles,
      // Preserve every metric the author picked so the selector has the
      // full set available on the next chart type.
      metrics: priorLayout.metrics,
    },
    pending,
  };
}
