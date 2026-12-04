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
 * OA-38 / FX-031 — host-hook gates for interaction / export
 * declarations.
 *
 * Audit §3 FX-031: "Interaction/export declarations read but
 * require actual host hooks; verify tooltip, cross-filter, drill,
 * zoom, export menu and authorization."
 *
 * The form keys `dhis2_fx_enabled_interactions` + `_enabled_exports`
 * ARE read by readEnabledInteractions / readEnabledExports — the
 * missing piece per the audit is a per-chart GATE that downstream
 * runtime code (dashboard filter dispatcher, export menu renderer)
 * can call to answer "is interaction X / export format F permitted
 * for THIS chart given the current user's permissions?".
 *
 * This module provides four pure predicates:
 *
 *   isInteractionEnabled(formData, mode)
 *   isExportFormatEnabled(formData, format, ctx?)
 *   resolveAllowedInteractions(formData, dashboardCtx?)
 *   resolveAllowedExports(formData, userCtx?)
 *
 * Authorization context (`dashboardCtx` / `userCtx`) is OPTIONAL at
 * the chart layer — the chart doesn't know a user's dashboard
 * membership or export permissions directly.  Callers pass context
 * when they have it; without context we return the author-declared
 * set as-is (the dashboard framework still filters a second time).
 */

import {
  readEnabledInteractions,
  readEnabledExports,
} from '../readers';
import type { InteractionMode, ExportFormat } from '../types';

/** Does the chart declare interaction `mode` as enabled? */
export function isInteractionEnabled(
  formData: unknown,
  mode: InteractionMode,
): boolean {
  const enabled = readEnabledInteractions(
    formData as Record<string, unknown> | undefined,
  );
  return enabled.includes(mode);
}

/**
 * Authorization context for cross-filter / drill — passed by the
 * dashboard runtime.  When absent, chart-level declarations stand
 * alone.
 */
export type DashboardContext = {
  /** Author-set permission: cross-filter is enabled at the dashboard. */
  dashboardAllowsCrossFilter?: boolean;
  /** Author-set permission: drill-through is enabled at the dashboard. */
  dashboardAllowsDrill?: boolean;
};

/**
 * Resolve the effective interaction set after dashboard-level
 * permissions.  A mode enabled at the chart but blocked at the
 * dashboard is DROPPED; a mode disabled at the chart is NEVER
 * re-enabled regardless of dashboard permission (author's
 * explicit choice at chart level is authoritative).
 */
export function resolveAllowedInteractions(
  formData: unknown,
  dashboardCtx?: DashboardContext,
): InteractionMode[] {
  const declared = readEnabledInteractions(
    formData as Record<string, unknown> | undefined,
  );
  if (!dashboardCtx) return declared;
  return declared.filter(mode => {
    if (mode === 'cross_filter' && dashboardCtx.dashboardAllowsCrossFilter === false) {
      return false;
    }
    if (mode === 'drill' && dashboardCtx.dashboardAllowsDrill === false) {
      return false;
    }
    return true;
  });
}

/**
 * Per-user permission context for export formats.  CSV / JSON data
 * exports commonly require the "can_csv" / "can_json" Superset
 * permission; PNG / SVG are render-side and typically unrestricted.
 */
export type UserContext = {
  canCsv?: boolean;
  canJson?: boolean;
  canPng?: boolean;
  canSvg?: boolean;
};

/**
 * Does the chart permit export format `format`?  Returns false
 * when:
 *   - The author did not include the format in the declared set.
 *   - The user context revokes permission for this format.
 */
export function isExportFormatEnabled(
  formData: unknown,
  format: ExportFormat,
  userCtx?: UserContext,
): boolean {
  const declared = readEnabledExports(
    formData as Record<string, unknown> | undefined,
  ) as ExportFormat[];
  if (!declared.includes(format)) return false;
  if (!userCtx) return true;
  switch (format) {
    case 'csv':
      return userCtx.canCsv !== false;
    case 'json':
      return userCtx.canJson !== false;
    case 'png':
      return userCtx.canPng !== false;
    case 'svg':
      return userCtx.canSvg !== false;
    default:
      return true;
  }
}

/**
 * Effective export-format set after user-permission filtering.
 * Mirrors `resolveAllowedInteractions` for symmetry.  Downstream
 * UI (export menu) can call this once to get the list to render.
 */
export function resolveAllowedExports(
  formData: unknown,
  userCtx?: UserContext,
): ExportFormat[] {
  const declared = readEnabledExports(
    formData as Record<string, unknown> | undefined,
  ) as ExportFormat[];
  if (!userCtx) return declared;
  return declared.filter(f => isExportFormatEnabled(formData, f, userCtx));
}
