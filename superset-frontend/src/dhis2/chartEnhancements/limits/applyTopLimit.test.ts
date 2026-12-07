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

import { wrapTopLimitBuildQueryForTesting } from './applyTopLimit';

const fakeBuildQuery = (fd: any) => ({
  queries: [
    {
      columns: fd.groupby ?? [],
      row_limit: fd.row_limit,
      filters: [],
    },
  ],
});

describe('wrapTopLimitBuildQueryForTesting (OA-10 / FX-022)', () => {
  test('sets row_limit on the produced query when top_limit is set', () => {
    const wrapped = wrapTopLimitBuildQueryForTesting(fakeBuildQuery);
    const result = wrapped({ dhis2_fx_top_limit: 25 });
    expect(result.queries[0].row_limit).toBe(25);
  });

  test('absent / zero / non-finite → leaves row_limit untouched', () => {
    const wrapped = wrapTopLimitBuildQueryForTesting(fakeBuildQuery);
    expect(wrapped({}).queries[0].row_limit).toBeUndefined();
    expect(wrapped({ dhis2_fx_top_limit: 0 }).queries[0].row_limit).toBeUndefined();
    expect(wrapped({ dhis2_fx_top_limit: -5 }).queries[0].row_limit).toBeUndefined();
    expect(
      wrapped({ dhis2_fx_top_limit: Infinity }).queries[0].row_limit,
    ).toBeUndefined();
  });

  test('user-authored smaller row_limit wins (more restrictive)', () => {
    // If the user set row_limit=10 directly AND top_limit=50, the
    // query should still be row_limit=10 — the smaller cap holds.
    const wrapped = wrapTopLimitBuildQueryForTesting((fd: any) => ({
      queries: [{ row_limit: fd.row_limit }],
    }));
    const result = wrapped({ row_limit: 10, dhis2_fx_top_limit: 50 });
    expect(result.queries[0].row_limit).toBe(10);
  });

  test('top_limit smaller than existing — caps down', () => {
    const wrapped = wrapTopLimitBuildQueryForTesting((fd: any) => ({
      queries: [{ row_limit: fd.row_limit }],
    }));
    const result = wrapped({ row_limit: 100, dhis2_fx_top_limit: 25 });
    expect(result.queries[0].row_limit).toBe(25);
  });

  test('legacy single-query shape also augmented', () => {
    const wrapped = wrapTopLimitBuildQueryForTesting((fd: any) => ({
      row_limit: fd.row_limit,
    }));
    const result = wrapped({ dhis2_fx_top_limit: 25 });
    expect((result as any).row_limit).toBe(25);
  });

  test('wrapper does not mutate the input formData', () => {
    const wrapped = wrapTopLimitBuildQueryForTesting(fakeBuildQuery);
    const fd = { dhis2_fx_top_limit: 25 };
    const snapshot = JSON.parse(JSON.stringify(fd));
    wrapped(fd);
    expect(fd).toEqual(snapshot);
  });

  test('non-integer top_limit is floored', () => {
    const wrapped = wrapTopLimitBuildQueryForTesting(fakeBuildQuery);
    const result = wrapped({ dhis2_fx_top_limit: 25.7 });
    expect(result.queries[0].row_limit).toBe(25);
  });
});
