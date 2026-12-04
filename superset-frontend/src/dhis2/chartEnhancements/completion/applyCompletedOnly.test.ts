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

import {
  CANONICAL_COMPLETION_COLUMNS,
  findCompletionColumn,
  hasCompletionColumn,
} from './completionMetadata';
import {
  applyCompletedOnly,
  wrapBuildQueryForTesting,
} from './applyCompletedOnly';

const eligibleDs = {
  id: 7,
  columns: [
    { column_name: 'period' },
    { column_name: 'facility' },
    { column_name: 'completed' },
    { column_name: 'metric_value' },
  ],
};
const ineligibleDs = {
  id: 9,
  columns: [{ column_name: 'period' }, { column_name: 'metric_value' }],
};
const upperCaseDs = {
  id: 11,
  columns: [{ column_name: 'Completed' }],
};
const stringColumnsDs = {
  id: 13,
  columns: ['period', 'is_completed', 'metric_value'],
};

describe('completionMetadata (OA-09 / FX-004)', () => {
  test('canonical column names are limited to completed / is_completed', () => {
    expect(CANONICAL_COMPLETION_COLUMNS).toEqual(['completed', 'is_completed']);
  });

  test('findCompletionColumn returns the ACTUAL column name (preserves case)', () => {
    expect(findCompletionColumn(eligibleDs)).toBe('completed');
    expect(findCompletionColumn(upperCaseDs)).toBe('Completed');
    expect(findCompletionColumn(stringColumnsDs)).toBe('is_completed');
  });

  test('findCompletionColumn returns null when no canonical match', () => {
    expect(findCompletionColumn(ineligibleDs)).toBeNull();
    // Non-canonical names like approval_status are rejected — the
    // audit warns against conflating statuses.
    expect(
      findCompletionColumn({
        columns: [{ column_name: 'approval_status' }, { column_name: 'status' }],
      }),
    ).toBeNull();
  });

  test('null / undefined / missing columns are handled safely', () => {
    expect(findCompletionColumn(null)).toBeNull();
    expect(findCompletionColumn(undefined)).toBeNull();
    expect(findCompletionColumn({})).toBeNull();
    expect(findCompletionColumn({ columns: null })).toBeNull();
    expect(findCompletionColumn({ columns: 'not-an-array' as any })).toBeNull();
  });

  test('hasCompletionColumn is a thin wrapper', () => {
    expect(hasCompletionColumn(eligibleDs)).toBe(true);
    expect(hasCompletionColumn(ineligibleDs)).toBe(false);
  });
});

describe('applyCompletedOnly (OA-09 / FX-004)', () => {
  test('checkbox off → no filter, no diagnostic', () => {
    const { filters, diagnostics } = applyCompletedOnly(
      { dhis2_fx_completed_only: false },
      eligibleDs,
    );
    expect(filters).toEqual([]);
    expect(diagnostics).toEqual([]);
  });

  test('checkbox on + eligible dataset → filter added (T08 happy path)', () => {
    const { filters, diagnostics } = applyCompletedOnly(
      { dhis2_fx_completed_only: true },
      eligibleDs,
    );
    expect(filters).toEqual([{ col: 'completed', op: '==', val: true }]);
    expect(diagnostics).toEqual([]);
  });

  test('checkbox on + ineligible dataset → NO filter + diagnostic (T08 reject path)', () => {
    const { filters, diagnostics } = applyCompletedOnly(
      { dhis2_fx_completed_only: true },
      ineligibleDs,
    );
    expect(filters).toEqual([]);
    expect(diagnostics).toEqual([
      { reason: 'no_completion_column', datasourceId: 9 },
    ]);
  });

  test('preserves actual column name casing from the dataset', () => {
    const { filters } = applyCompletedOnly(
      { dhis2_fx_completed_only: true },
      upperCaseDs,
    );
    expect(filters).toEqual([{ col: 'Completed', op: '==', val: true }]);
  });

  test('is_completed variant is accepted', () => {
    const { filters } = applyCompletedOnly(
      { dhis2_fx_completed_only: true },
      stringColumnsDs,
    );
    expect(filters).toEqual([{ col: 'is_completed', op: '==', val: true }]);
  });
});

describe('wrapBuildQueryForTesting — OA-09 integration', () => {
  const fakeBuildQuery = (formData: any) => ({
    queries: [
      {
        columns: formData.groupby ?? [],
        filters: Array.isArray(formData.filters) ? formData.filters : [],
      },
    ],
  });

  test('on + eligible — filter appended to every query', () => {
    const wrapped = wrapBuildQueryForTesting(fakeBuildQuery);
    const result = wrapped({
      dhis2_fx_completed_only: true,
      datasource: eligibleDs,
      groupby: ['period'],
      filters: [{ col: 'period', op: 'IN', val: ['2025'] }],
    });
    expect(result.queries[0].filters).toEqual([
      { col: 'period', op: 'IN', val: ['2025'] },
      { col: 'completed', op: '==', val: true },
    ]);
  });

  test('on + ineligible — diagnostic, no filter, original queries intact', () => {
    const spy = jest.spyOn(console, 'info').mockImplementation(() => {});
    const wrapped = wrapBuildQueryForTesting(fakeBuildQuery);
    const result = wrapped({
      dhis2_fx_completed_only: true,
      datasource: ineligibleDs,
    });
    expect(result.queries[0].filters).toEqual([]);
    expect(spy).toHaveBeenCalledWith(
      expect.stringContaining('dhis2_fx_completed_only'),
      expect.arrayContaining([
        expect.objectContaining({ reason: 'no_completion_column' }),
      ]),
    );
    spy.mockRestore();
  });

  test('off — plugin buildQuery result passes through verbatim', () => {
    const wrapped = wrapBuildQueryForTesting(fakeBuildQuery);
    const result = wrapped({
      dhis2_fx_completed_only: false,
      datasource: eligibleDs,
    });
    expect(result.queries[0].filters).toEqual([]);
  });

  test('legacy single-query result shape is also augmented', () => {
    const wrapped = wrapBuildQueryForTesting((fd: any) => ({
      columns: [],
      filters: Array.isArray(fd.filters) ? fd.filters : [],
    }));
    const result = wrapped({
      dhis2_fx_completed_only: true,
      datasource: eligibleDs,
    });
    expect((result as any).filters).toEqual([
      { col: 'completed', op: '==', val: true },
    ]);
  });

  test('wrapper does not mutate the input formData', () => {
    const wrapped = wrapBuildQueryForTesting(fakeBuildQuery);
    const fd = {
      dhis2_fx_completed_only: true,
      datasource: eligibleDs,
    };
    const snapshot = JSON.parse(JSON.stringify(fd));
    wrapped(fd);
    expect(fd).toEqual(snapshot);
  });
});
