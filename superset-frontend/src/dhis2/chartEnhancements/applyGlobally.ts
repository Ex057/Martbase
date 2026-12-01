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
 * ``applyChartEnhancementsGlobally`` iterates every registered chart
 * plugin and rewrites its ``controlPanel`` with the shared advanced
 * section. Call this once after plugin registration (e.g. at the end of
 * MainPreset's constructor). The control-panel registry allows overwrite,
 * so the enhanced config seamlessly replaces the original — and the HOF
 * is idempotent, so calling the installer more than once never
 * duplicates the section.
 */

import { getChartControlPanelRegistry } from '@superset-ui/core';
import { withEnhancedControls } from './withEnhancedControls';

export function applyChartEnhancementsGlobally(): void {
  const registry = getChartControlPanelRegistry();
  // The registry's keys() returns the registered viz_types.
  const keys: string[] = ((registry as any).keys?.() ?? []) as string[];
  for (const key of keys) {
    const current = registry.get(key);
    if (!current) continue;
    const enhanced = withEnhancedControls(current as any);
    registry.registerValue(key, enhanced as any);
  }
}
