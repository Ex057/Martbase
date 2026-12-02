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

import type { EffectiveLayout, RoleKind } from './types';
import { LAYOUT_SCHEMA_VERSION } from './types';

/**
 * Versioned layout serialization (G13).
 *
 * The persisted form is additive to the existing Superset form data — the
 * host plugin's own form_data keys remain authoritative. This module stores
 * the resolved EffectiveLayout under a single key `__dhis2_layout` so chart
 * import/export, dashboard replay and cross-filter formatters can read the
 * same representation regardless of plugin.
 */

export const LAYOUT_FORM_KEY = '__dhis2_layout';

type PersistedLayout = EffectiveLayout & { layoutVersion: number };

export function serializeLayout(layout: EffectiveLayout): PersistedLayout {
  return { ...layout, layoutVersion: LAYOUT_SCHEMA_VERSION };
}

export function attachLayout<T extends object>(
  formData: T,
  layout: EffectiveLayout,
): T & Record<string, unknown> {
  return {
    ...formData,
    [LAYOUT_FORM_KEY]: serializeLayout(layout),
  };
}

export function readLayout(formData: unknown): PersistedLayout | null {
  if (!formData || typeof formData !== 'object') return null;
  const raw = (formData as Record<string, unknown>)[LAYOUT_FORM_KEY];
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<PersistedLayout>;
  if (typeof candidate.layoutVersion !== 'number') return null;
  return migrateLayout(candidate as PersistedLayout);
}

/**
 * Migration — each case lifts layoutVersion by one. Returning the next
 * version lets the switch fall through until we hit LAYOUT_SCHEMA_VERSION.
 */
function migrateLayout(layout: PersistedLayout): PersistedLayout {
  let current = layout;
  while (current.layoutVersion < LAYOUT_SCHEMA_VERSION) {
    switch (current.layoutVersion) {
      // future migrations: case 1: current = migrateV1ToV2(current); break;
      default:
        // Unknown older version — stop migration and return as-is.
        return current;
    }
  }
  return current;
}

export function hasRole(layout: EffectiveLayout, role: RoleKind): boolean {
  return layout.roles.some(r => r.role === role && r.included.length > 0);
}

export function rolesOf(layout: EffectiveLayout, role: RoleKind): string[] {
  const match = layout.roles.find(r => r.role === role);
  return match ? [...match.included] : [];
}
