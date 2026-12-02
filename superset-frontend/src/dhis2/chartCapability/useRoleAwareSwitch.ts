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

import { useCallback } from 'react';
import { readLayout } from './layout';
import { switchChart, type SwitchResult } from './switchChart';
import type { EffectiveLayout } from './types';

/**
 * Explore hook for role-aware chart switching (G25).
 *
 * Returns a callable that, given the next viz type, computes a
 * ``SwitchResult`` using the current form data's persisted layout.
 * Callers then decide whether to prompt the user about pending fields or
 * apply the switch outright.
 *
 * The hook is intentionally thin so Explore's existing control plumbing
 * stays authoritative — we do not mutate form data here.
 */

export type RoleAwareSwitchHook = (
  nextVizType: string,
) => SwitchResult | null;

export function useRoleAwareSwitch(
  getFormData: () => unknown,
): RoleAwareSwitchHook {
  return useCallback(
    (nextVizType: string) => {
      const formData = getFormData();
      const layout = readLayout(formData);
      if (!layout) return null;
      return switchChart(layout as EffectiveLayout, nextVizType);
    },
    [getFormData],
  );
}
