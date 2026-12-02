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
 * Expand any ``REL::XXXX`` relative-period tokens inside adhoc_filter
 * comparator arrays into concrete period codes BEFORE buildQueryContext
 * runs. Executed in every plugin's buildQuery so stored charts carry
 * the REL:: token (and therefore follow the calendar across time) while
 * the query hitting the backend always sees the resolved codes.
 *
 * Non-REL:: values pass through untouched. Non-array comparators pass
 * through (we only transform array shapes, which is what IN / NOT IN
 * operators use).
 */

import { resolveFilterValues } from '@superset-ui/core';

type AdhocFilter = {
  subject?: string;
  operator?: string;
  operatorId?: string;
  comparator?: unknown;
  expressionType?: string;
  [k: string]: unknown;
};

function expandComparator(comparator: unknown): unknown {
  if (!Array.isArray(comparator)) return comparator;
  const stringValues = comparator.filter(
    (v): v is string => typeof v === 'string',
  );
  if (!stringValues.length) return comparator;
  const anyRelative = stringValues.some(v => v.startsWith('REL::'));
  if (!anyRelative) return comparator;
  const resolved = resolveFilterValues(stringValues);
  const nonStrings = comparator.filter(v => typeof v !== 'string');
  return [...resolved, ...nonStrings];
}

export function expandRelativePeriodsInAdhocFilters<
  T extends Record<string, unknown>,
>(formData: T): T {
  const filters = (formData as any).adhoc_filters as AdhocFilter[] | undefined;
  if (!Array.isArray(filters) || !filters.length) return formData;

  let changed = false;
  const nextFilters = filters.map(f => {
    if (!f || typeof f !== 'object') return f;
    const op = f.operator || f.operatorId;
    if (op !== 'IN' && op !== 'NOT IN') return f;
    const nextComparator = expandComparator(f.comparator);
    if (nextComparator === f.comparator) return f;
    changed = true;
    return { ...f, comparator: nextComparator };
  });

  if (!changed) return formData;
  return { ...formData, adhoc_filters: nextFilters };
}
