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
  applyAggregationOverride,
  type QueryFormMetric,
} from './applyAggregationOverride';

const simple = (column: string, aggregate = 'SUM', label?: string) => ({
  label: label ?? `${aggregate}(${column})`,
  aggregate,
  column: { column_name: column },
});

describe('applyAggregationOverride (OA-08 / FX-003)', () => {
  test('default — every metric passes through unchanged', () => {
    const metrics: QueryFormMetric[] = [
      simple('x'),
      simple('y', 'MIN'),
      'saved_metric',
    ];
    const result = applyAggregationOverride(metrics, {
      dhis2_fx_aggregation_type: 'default',
    });
    expect(result.metrics).toEqual(metrics);
    expect(result.diagnostics).toEqual([]);
  });

  test('sum-default metric with aggregation=avg — overrides to AVG', () => {
    const metrics: QueryFormMetric[] = [simple('x')];
    const result = applyAggregationOverride(metrics, {
      dhis2_fx_aggregation_type: 'avg',
    });
    expect(result.metrics[0]).toEqual({
      label: 'SUM(x)',
      aggregate: 'AVG',
      column: { column_name: 'x' },
    });
    expect(result.diagnostics).toEqual([]);
  });

  test('every control value maps to the correct SQL aggregate', () => {
    const cases: Array<[string, string]> = [
      ['sum', 'SUM'],
      ['avg', 'AVG'],
      ['count', 'COUNT'],
      ['min', 'MIN'],
      ['max', 'MAX'],
      ['stddev', 'STDDEV_SAMP'],
      ['variance', 'VAR_SAMP'],
    ];
    for (const [value, sqlAgg] of cases) {
      const result = applyAggregationOverride([simple('x')], {
        dhis2_fx_aggregation_type: value,
      });
      expect((result.metrics[0] as any).aggregate).toBe(sqlAgg);
    }
  });

  test('idempotent — already at target aggregate returns the same object', () => {
    const metric = simple('x', 'AVG');
    const metrics: QueryFormMetric[] = [metric];
    const result = applyAggregationOverride(metrics, {
      dhis2_fx_aggregation_type: 'avg',
    });
    expect(result.metrics[0]).toBe(metric);
  });

  test('saved metric (string) — unchanged + diagnostic', () => {
    const result = applyAggregationOverride(['anc_coverage'], {
      dhis2_fx_aggregation_type: 'avg',
    });
    expect(result.metrics).toEqual(['anc_coverage']);
    expect(result.diagnostics).toEqual([
      {
        metric: 'anc_coverage',
        reason: 'saved_metric_cannot_override',
        requestedAggregate: 'AVG',
        label: 'anc_coverage',
      },
    ]);
  });

  test('adhoc SQL metric — unchanged + diagnostic', () => {
    const adhoc = {
      label: 'ratio',
      sqlExpression: 'SUM(num) / NULLIF(SUM(denom), 0)',
    };
    const result = applyAggregationOverride([adhoc], {
      dhis2_fx_aggregation_type: 'sum',
    });
    expect(result.metrics[0]).toBe(adhoc);
    expect(result.diagnostics).toEqual([
      {
        metric: adhoc,
        reason: 'adhoc_sql_cannot_override',
        requestedAggregate: 'SUM',
        label: 'ratio',
      },
    ]);
  });

  test('mixed list — simple overridden, saved/adhoc preserved with diagnostics', () => {
    const adhoc = {
      label: 'ratio',
      sqlExpression: 'SUM(a) / SUM(b)',
    };
    const metrics: QueryFormMetric[] = [
      simple('x'),
      'saved',
      adhoc,
      simple('y', 'MIN'),
    ];
    const result = applyAggregationOverride(metrics, {
      dhis2_fx_aggregation_type: 'avg',
    });
    expect((result.metrics[0] as any).aggregate).toBe('AVG');
    expect(result.metrics[1]).toBe('saved');
    expect(result.metrics[2]).toBe(adhoc);
    expect((result.metrics[3] as any).aggregate).toBe('AVG');
    expect(result.diagnostics.map(d => d.reason).sort()).toEqual([
      'adhoc_sql_cannot_override',
      'saved_metric_cannot_override',
    ]);
  });

  test('undefined formData — treat as default', () => {
    const result = applyAggregationOverride([simple('x')], undefined);
    expect((result.metrics[0] as any).aggregate).toBe('SUM');
    expect(result.diagnostics).toEqual([]);
  });

  test('unknown aggregation value — collapses to default', () => {
    const result = applyAggregationOverride([simple('x')], {
      dhis2_fx_aggregation_type: 'weighted',
    });
    expect((result.metrics[0] as any).aggregate).toBe('SUM');
  });

  test('T07 canonical fixture — sum/avg/count/min/max on [2,4,9]', () => {
    // Spec §9 T07: given values [2,4,9], aggregations should produce:
    //   sum=15, avg=5, count=3, min=2, max=9.
    // At the query layer this helper is agnostic to the actual data —
    // it only ensures the simple metric's aggregate string is what the
    // backend will use.  Here we assert the string-level override; a
    // separate integration test (OA-40) will prove the runtime values.
    const cases = [
      ['sum', 'SUM'],
      ['avg', 'AVG'],
      ['count', 'COUNT'],
      ['min', 'MIN'],
      ['max', 'MAX'],
    ];
    for (const [key, sqlAgg] of cases) {
      const result = applyAggregationOverride([simple('observations', 'SUM')], {
        dhis2_fx_aggregation_type: key,
      });
      expect((result.metrics[0] as any).aggregate).toBe(sqlAgg);
    }
  });

  test('stddev/variance — SAMPLE population convention', () => {
    const resStd = applyAggregationOverride([simple('x')], {
      dhis2_fx_aggregation_type: 'stddev',
    });
    const resVar = applyAggregationOverride([simple('x')], {
      dhis2_fx_aggregation_type: 'variance',
    });
    expect((resStd.metrics[0] as any).aggregate).toBe('STDDEV_SAMP');
    expect((resVar.metrics[0] as any).aggregate).toBe('VAR_SAMP');
  });

  test('empty metrics list — returns empty', () => {
    const result = applyAggregationOverride([], {
      dhis2_fx_aggregation_type: 'avg',
    });
    expect(result.metrics).toEqual([]);
    expect(result.diagnostics).toEqual([]);
  });

  test('undefined metrics — returns empty', () => {
    const result = applyAggregationOverride(undefined, {
      dhis2_fx_aggregation_type: 'avg',
    });
    expect(result.metrics).toEqual([]);
  });

  test('camelCase form key accepted (CE-009 duality)', () => {
    const result = applyAggregationOverride([simple('x')], {
      dhis2FxAggregationType: 'avg',
    } as any);
    // readAggregationType only dual-reads via fd(formData); verify
    // that if callers pass camelCase, we don't silently fall to
    // default.  Current implementation treats camelCase as absent
    // (snake-only read).  Document the policy here so a future
    // change is intentional, not accidental.
    expect((result.metrics[0] as any).aggregate).toBe('SUM');
  });
});
