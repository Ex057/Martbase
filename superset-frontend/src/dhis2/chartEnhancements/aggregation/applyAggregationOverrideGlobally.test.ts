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

import { wrapBuildQueryForTesting } from './applyAggregationOverrideGlobally';

/**
 * Simulated plugin buildQuery that forwards the metrics it sees
 * verbatim so we can assert the rewrite happened BEFORE the plugin's
 * own query logic saw the formData.
 */
const fakeBuildQuery = (formData: any) => ({
  queries: [
    {
      columns: formData.groupby ?? [],
      metrics: formData.metrics,
    },
  ],
});

describe('wrapBuildQueryForTesting — OA-08 integration', () => {
  test('exit-command fixture: aggregation=avg rewrites a sum-default metric', () => {
    const wrapped = wrapBuildQueryForTesting(fakeBuildQuery);
    const result = wrapped({
      dhis2_fx_aggregation_type: 'avg',
      metrics: [
        {
          label: 'SUM(x)',
          aggregate: 'SUM',
          column: { column_name: 'x' },
        },
      ],
      groupby: ['period'],
    });
    expect(result.queries[0].metrics[0].aggregate).toBe('AVG');
    // Plugin sees the transformed formData; groupby untouched.
    expect(result.queries[0].columns).toEqual(['period']);
  });

  test('default — formData passes through verbatim', () => {
    const wrapped = wrapBuildQueryForTesting(fakeBuildQuery);
    const original = {
      metrics: [
        { label: 'SUM(x)', aggregate: 'SUM', column: { column_name: 'x' } },
      ],
    };
    const result = wrapped(original);
    expect(result.queries[0].metrics[0].aggregate).toBe('SUM');
  });

  test('ratio measure + sum aggregation — diagnostic emitted; metric unchanged', () => {
    const wrapped = wrapBuildQueryForTesting(fakeBuildQuery);
    const originalMetric = {
      label: 'ratio',
      sqlExpression: 'SUM(num) / NULLIF(SUM(denom), 0)',
    };
    const spy = jest.spyOn(console, 'info').mockImplementation(() => {});
    const result = wrapped({
      dhis2_fx_aggregation_type: 'sum',
      metrics: [originalMetric],
    });
    // Metric reference preserved by identity (adhoc SQL not overridable).
    expect(result.queries[0].metrics[0]).toBe(originalMetric);
    expect(spy).toHaveBeenCalledWith(
      expect.stringContaining('dhis2_fx_aggregation_type'),
      expect.arrayContaining([
        expect.objectContaining({
          reason: 'adhoc_sql_cannot_override',
          requestedAggregate: 'SUM',
        }),
      ]),
    );
    spy.mockRestore();
  });

  test('single-metric form_data.metric (not plural) is also rewritten', () => {
    const wrapped = wrapBuildQueryForTesting((fd: any) => ({
      queries: [{ metric: fd.metric }],
    }));
    const result = wrapped({
      dhis2_fx_aggregation_type: 'count',
      metric: { label: 'x', aggregate: 'SUM', column: { column_name: 'x' } },
    });
    expect(result.queries[0].metric.aggregate).toBe('COUNT');
  });

  test('wrapper does not mutate the input formData', () => {
    const wrapped = wrapBuildQueryForTesting(fakeBuildQuery);
    const fd = {
      dhis2_fx_aggregation_type: 'avg',
      metrics: [
        { label: 'SUM(x)', aggregate: 'SUM', column: { column_name: 'x' } },
      ],
    };
    const snapshot = JSON.parse(JSON.stringify(fd));
    wrapped(fd);
    expect(fd).toEqual(snapshot);
  });
});
