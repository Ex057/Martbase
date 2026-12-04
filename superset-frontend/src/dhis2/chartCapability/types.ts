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

export type FieldKind = 'metric' | 'dimension' | 'temporal' | 'geometry';

export type RoleKind =
  | 'category_x'
  | 'category_y'
  | 'series'
  | 'slice'
  | 'row'
  | 'column'
  | 'panel'
  | 'layer'
  | 'stage'
  | 'spoke'
  | 'size'
  | 'color'
  | 'tooltip'
  | 'filter'
  // Flexibility roles declared on every chart.
  // metric_selector  — when multiple metrics are selected, one is active
  //                    and the rest appear in a UI selector. Used by
  //                    intentionally single-metric charts (Big Number,
  //                    Gauge, Map) so authors never lose a selection.
  // metric_panels    — overflow metrics render as repeated panels when
  //                    the chart supports a panel grid.
  | 'metric_selector'
  | 'metric_panels';

export type Cardinality =
  | { kind: 'single' }
  | { kind: 'range'; min: number; max: number }
  | { kind: 'unbounded' };

export type RoleContract = {
  role: RoleKind;
  label: string;
  fieldKinds: FieldKind[];
  cardinality: Cardinality;
  allowsSelectedVariables?: boolean;
  swappableWith?: RoleKind[];
  description?: string;
};

/**
 * Flat capability flags ported from DHIS2 Data Visualizer
 * (@dhis2/analytics src/modules/visTypes.js). These booleans drive
 * ~80% of the options composer: which tabs show, whether per-series
 * type overrides are allowed, whether a secondary axis is offered,
 * etc. Keep them flat so the composer stays a simple lookup.
 */
export type VizFlags = {
  /** series rendered as stacked variants (stacked column/bar/area) */
  isStacked?: boolean;
  /** year-over-year dedicated layout (periods on a special axis) */
  isYearOverYear?: boolean;
  /** supports a secondary range axis (dual-axis cartesian) */
  isDualAxis?: boolean;
  /** per-series chart-type override (e.g. combo column+line) */
  isMultiType?: boolean;
  /** exposes legend-set (DHIS2 legend set) configuration */
  isLegendSetType?: boolean;
  /** column-based layout (allows no-space-between-columns option) */
  isColumnBased?: boolean;
  /** bars drawn horizontally rather than vertically */
  isVertical?: boolean;
  /** supports a second category dimension (nested category axis) */
  isTwoCategoryChartType?: boolean;
  /** single-value / KPI family (strips axes, locks to one metric) */
  isSingleValue?: boolean;
  /** pivot table family (no axes, totals + subtotals config) */
  isPivotTable?: boolean;
  /** scatter / bubble family (X + Y measure assignment) */
  isScatterType?: boolean;
  /** outlier analysis family (algorithm + threshold tab) */
  isOutlierType?: boolean;
  /** pie / funnel / sunburst / treemap family (part-of-whole) */
  isPartOfWhole?: boolean;
  /** choropleth / vector map family — shading, no axes */
  isMap?: boolean;
  /** layout-presentational (Summary, Marquee, Slideshow) — authored
   *  layout drives the render, no data-axis mapping */
  isPresentational?: boolean;
  /** mixed / combo plugin with two independently-queried datasets
   *  (primary + secondary). The variable-axis reshape has to pivot
   *  both simultaneously and the host plugin doesn't line them up
   *  afterwards, so the x-axis ends up bifurcated. */
  isMixedType?: boolean;
  /** radar / polar family */
  isRadar?: boolean;
  /** Plugin renders freeform D3-formatted values in labels / cells
   *  via the shared ``value_format`` form key. Opts the chart into
   *  the Style section's Value format row (Phase 3 Fix #6). */
  hasValueFormat?: boolean;
  /** Plugin honours the shared ``dhis2_fx_font_size`` form key
   *  (small / normal / large).  Was previously pivot-table only;
   *  gated on ``isPivotTable || hasFontSize`` so non-pivot
   *  plugins can opt in via Phase 3 Fix #6 follow-up C. */
  hasFontSize?: boolean;
  /**
   * OA-16 / FX-035 — fail-closed sentinel.  Set by
   * `getFlagsForVizType` when the viz_type has no entry in the FLAGS
   * registry.  Shared section builders check this first and return
   * null, so unknown / future / unregistered chart types never
   * receive optional shared sections (axes, legend, limits, etc.)
   * that have no backing semantics for them.  The audit §3 warned
   * that empty-flag objects were defeating every negative capability
   * check; this flag flips the default from "admit everything" to
   * "admit nothing".
   */
  isUnknown?: boolean;
};

export type ChartCapability = {
  vizType: string;
  displayName: string;
  roles: RoleContract[];
  intentionalLimits?: string[];
  featureFlag?: string;
  /** DHIS2-compatible capability flags (optional; defaults = false). */
  flags?: VizFlags;
};

export type EffectiveRole = {
  role: RoleKind;
  included: string[];
  rejected: { field: string; reason: string }[];
};

export type EffectiveLayout = {
  layoutVersion: number;
  vizType: string;
  metrics: string[];
  roles: EffectiveRole[];
  filters: { field: string; op: string; value: unknown }[];
  factGrain: FactGrain;
  aggregationPolicies: Record<string, AggregationPolicy>;
  truncation?: TruncationInfo;
};

export type FactGrain = {
  periodGrain: 'day' | 'week' | 'month' | 'quarter' | 'year' | 'mixed' | null;
  ouLevel: number | 'mixed' | null;
  dimensions: string[];
};

export type AggregationPolicy = {
  method: 'sum' | 'avg' | 'min' | 'max' | 'count' | 'weighted' | 'none';
  additive: boolean;
  weightedBy?: string;
  rationale: string;
};

export type TruncationInfo = {
  rowLimit?: number;
  seriesLimit?: number;
  orderBy?: string;
  hit: boolean;
};

export const LAYOUT_SCHEMA_VERSION = 1;
