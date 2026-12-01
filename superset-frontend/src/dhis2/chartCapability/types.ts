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

export type ChartCapability = {
  vizType: string;
  displayName: string;
  roles: RoleContract[];
  intentionalLimits?: string[];
  featureFlag?: string;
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
