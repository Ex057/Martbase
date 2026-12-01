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
 * Pie / Donut component-set model (G20).
 *
 * A component set is the smallest reusable representation of a verified,
 * mutually-exclusive relationship between selected measures. When an author
 * confirms the set (via the DHIS2 Pie Auto dialog), the record is persisted
 * in form data and future Auto renders skip the confirmation step.
 *
 * This file provides the storage format only. Automatic discovery from
 * server-side semantic metadata is still open work; when that metadata lands
 * the resolver here can prefer the authoritative source over the stored
 * confirmation.
 */

export type ComponentSet = {
  /** Stable ID, e.g. `confirmed:<sha1>` or `metadata:<set_uid>`. */
  id: string;
  /** Human-readable label for the Pie legend footer. */
  label: string;
  /** Ordered metric identifiers that participate. */
  metricIds: string[];
  /** Relation type reflecting the real-world structure. */
  relation: 'partition' | 'total_and_subset';
  /**
   * Source — whether this was author-confirmed or came from semantic
   * metadata published by the serving manifest.
   */
  source: 'author' | 'metadata';
  /** Scope at which the relationship holds (period grain, OU level…). */
  scope?: Record<string, string>;
};

export const COMPONENT_SET_FORM_KEY = '__dhis2_component_sets';

export function readComponentSets(formData: unknown): ComponentSet[] {
  if (!formData || typeof formData !== 'object') return [];
  const raw = (formData as Record<string, unknown>)[COMPONENT_SET_FORM_KEY];
  if (!Array.isArray(raw)) return [];
  return raw.filter(isComponentSet);
}

export function writeComponentSets<T extends object>(
  formData: T,
  sets: ComponentSet[],
): T & Record<string, unknown> {
  return { ...formData, [COMPONENT_SET_FORM_KEY]: sets };
}

export function addComponentSet<T extends object>(
  formData: T,
  set: ComponentSet,
): T & Record<string, unknown> {
  const sets = readComponentSets(formData);
  const next = [...sets.filter(s => s.id !== set.id), set];
  return writeComponentSets(formData, next);
}

export function findComponentSetForSelection(
  sets: ComponentSet[],
  metricIds: string[],
): ComponentSet | null {
  const target = [...metricIds].sort().join('|');
  for (const set of sets) {
    const candidate = [...set.metricIds].sort().join('|');
    if (candidate === target) return set;
  }
  return null;
}

export function componentSetStableId(metricIds: string[]): string {
  // Stable ID = sha-like hash of sorted metric IDs. We use a simple
  // polynomial rolling hash so the module stays dependency-free.
  const sorted = [...metricIds].sort().join('|');
  let hash = 0;
  for (let i = 0; i < sorted.length; i += 1) {
    hash = (hash * 31 + sorted.charCodeAt(i)) | 0;
  }
  return `confirmed:${hash.toString(16)}`;
}

function isComponentSet(value: unknown): value is ComponentSet {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<ComponentSet>;
  return (
    typeof v.id === 'string' &&
    typeof v.label === 'string' &&
    Array.isArray(v.metricIds) &&
    v.metricIds.every(m => typeof m === 'string') &&
    (v.relation === 'partition' || v.relation === 'total_and_subset') &&
    (v.source === 'author' || v.source === 'metadata')
  );
}
