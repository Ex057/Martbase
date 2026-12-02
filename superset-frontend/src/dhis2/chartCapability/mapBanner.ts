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
 * Map fallback banner flags (G16 / G28).
 *
 * DHIS2 Map and UG Maps inject a COUNT(*) fallback metric when the author
 * has not selected one — the DHIS2 backend returns 500 on an empty metric
 * array. The user then sees a map coloured by row counts without being
 * told. This module centralizes the flag the buildQuery sets and the
 * renderer reads.
 */

export const MAP_METRIC_FALLBACK_KEY = '__dhis2_metric_fallback';

export type MapFallbackState = {
  active: boolean;
  reason: 'missing_metric' | 'unresolved_metric' | null;
  message: string;
};

export function emitMapFallbackFlag<T extends object>(
  formData: T,
  reason: MapFallbackState['reason'],
  message: string,
): T & Record<string, unknown> {
  return {
    ...formData,
    [MAP_METRIC_FALLBACK_KEY]: { active: true, reason, message },
  };
}

export function readMapFallbackState(formData: unknown): MapFallbackState {
  if (!formData || typeof formData !== 'object') {
    return { active: false, reason: null, message: '' };
  }
  const raw = (formData as Record<string, unknown>)[MAP_METRIC_FALLBACK_KEY];
  if (!raw || typeof raw !== 'object') {
    return { active: false, reason: null, message: '' };
  }
  const candidate = raw as Partial<MapFallbackState>;
  return {
    active: Boolean(candidate.active),
    reason: candidate.reason ?? null,
    message: typeof candidate.message === 'string' ? candidate.message : '',
  };
}
