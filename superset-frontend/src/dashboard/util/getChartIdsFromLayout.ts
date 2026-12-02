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
 *
 * Unless required by applicable law or agreed to in writing,
 * software distributed under the License is distributed on an
 * "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
 * KIND, either express or implied.  See the License for the
 * specific language governing permissions and limitations
 * under the License.
 */
import { CHART_TYPE } from './componentTypes';
import { DASHBOARD_ROOT_ID } from './constants';
import type { DashboardLayout } from '../types';

export default function getChartIdsFromLayout(
  layout: DashboardLayout,
): number[] {
  const ids = new Set<number>();
  const visited = new Set<string>();
  const pending = layout[DASHBOARD_ROOT_ID]
    ? [DASHBOARD_ROOT_ID]
    : Object.keys(layout).reverse();

  while (pending.length) {
    const id = pending.pop()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const component = layout[id];
    if (!component) continue;
    if (component.type === CHART_TYPE) {
      const chartId = Number(component.meta?.chartId);
      if (Number.isInteger(chartId) && chartId > 0) ids.add(chartId);
    }
    pending.push(...(component.children || []).slice().reverse());
  }
  return Array.from(ids);
}
