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
  DERIVED_KIND_LABEL,
  DERIVED_KIND_MARKER,
  isDerivedSeries,
  kindOfSeries,
  renameCollidingDerivedSeries,
  type DerivedSeriesKind,
} from './derivedSeries';
import { applyEnhancementsToECharts } from './applyToECharts';

describe('derivedSeries canonical metadata (OA-15 / FX-034)', () => {
  test('kindOfSeries — __dhis2DerivedKind marker wins', () => {
    for (const kind of [
      'regression_linear',
      'regression_polynomial',
      'regression_loess',
      'rolling_mean',
      'contribution',
      'time_compare',
    ] as DerivedSeriesKind[]) {
      expect(
        kindOfSeries({ name: 'A', [DERIVED_KIND_MARKER]: kind }),
      ).toBe(kind);
    }
  });

  test('kindOfSeries — Prophet name convention falls through', () => {
    expect(kindOfSeries({ name: 'metric_a__yhat' })).toBe('forecast_prophet');
    expect(kindOfSeries({ name: 'metric_a__yhat_upper' })).toBe(
      'forecast_prophet_upper',
    );
    expect(kindOfSeries({ name: 'metric_a__yhat_lower' })).toBe(
      'forecast_prophet_lower',
    );
  });

  test('kindOfSeries — original series returns null', () => {
    expect(kindOfSeries({ name: 'anc_coverage' })).toBeNull();
    expect(kindOfSeries(undefined)).toBeNull();
    expect(kindOfSeries(null)).toBeNull();
    expect(kindOfSeries('bare-string')).toBeNull();
  });

  test('isDerivedSeries predicate', () => {
    expect(isDerivedSeries({ name: 'A' })).toBe(false);
    expect(isDerivedSeries({ name: 'A__yhat' })).toBe(true);
    expect(
      isDerivedSeries({ [DERIVED_KIND_MARKER]: 'regression_linear' }),
    ).toBe(true);
  });

  test('DERIVED_KIND_LABEL covers every declared kind', () => {
    const kinds: DerivedSeriesKind[] = [
      'regression_linear',
      'regression_polynomial',
      'regression_loess',
      'forecast_prophet',
      'forecast_prophet_upper',
      'forecast_prophet_lower',
      'rolling_mean',
      'rolling_sum',
      'rolling_cumsum',
      'rolling_std',
      'contribution',
      'time_compare',
    ];
    for (const kind of kinds) {
      expect(DERIVED_KIND_LABEL[kind]).toBeTruthy();
      expect(typeof DERIVED_KIND_LABEL[kind]).toBe('string');
    }
  });
});

describe('renameCollidingDerivedSeries (OA-15)', () => {
  test('no collision — nothing renamed', () => {
    const option = {
      series: [
        { name: 'A', type: 'bar' },
        { name: 'B', type: 'bar' },
      ],
    };
    renameCollidingDerivedSeries(option);
    expect(option.series.map((s: any) => s.name)).toEqual(['A', 'B']);
  });

  test('two derived series with same name — only derived gets suffixed', () => {
    const option = {
      series: [
        { name: 'A', type: 'bar' }, // original
        {
          name: 'A',
          type: 'line',
          [DERIVED_KIND_MARKER]: 'regression_linear',
        },
      ],
    };
    renameCollidingDerivedSeries(option);
    expect(option.series[0].name).toBe('A'); // original untouched
    expect(option.series[1].name).toBe('A — Linear trend');
  });

  test('two derived series of different kinds share name — each suffixed', () => {
    const option = {
      series: [
        {
          name: 'A',
          type: 'line',
          [DERIVED_KIND_MARKER]: 'regression_linear',
        },
        {
          name: 'A',
          type: 'line',
          [DERIVED_KIND_MARKER]: 'rolling_mean',
        },
      ],
    };
    renameCollidingDerivedSeries(option);
    expect(option.series.map((s: any) => s.name).sort()).toEqual([
      'A — Linear trend',
      'A — Rolling mean',
    ]);
  });

  test('Prophet __yhat collision suffixes via name classification', () => {
    const option = {
      series: [
        { name: 'A', type: 'bar' },
        { name: 'A', type: 'line' }, // DIFFERENT series same name
        { name: 'A__yhat', type: 'line' },
      ],
    };
    renameCollidingDerivedSeries(option);
    // The two non-derived 'A's are untouched (originals keep author
    // label); A__yhat is already unique so no suffix needed.
    expect(option.series.map((s: any) => s.name)).toEqual([
      'A',
      'A',
      'A__yhat',
    ]);
  });

  test('idempotent — a second pass does not double-suffix', () => {
    const option = {
      series: [
        { name: 'A', type: 'bar' },
        {
          name: 'A',
          type: 'line',
          [DERIVED_KIND_MARKER]: 'regression_linear',
        },
      ],
    };
    renameCollidingDerivedSeries(option);
    expect(option.series[1].name).toBe('A — Linear trend');
    // Now rename again — the collision is resolved, no further
    // change should happen.
    renameCollidingDerivedSeries(option);
    expect(option.series[1].name).toBe('A — Linear trend');
  });

  test('empty / missing series — no-op', () => {
    renameCollidingDerivedSeries({});
    renameCollidingDerivedSeries({ series: [] });
    renameCollidingDerivedSeries({ series: null });
    // Did not throw.
    expect(true).toBe(true);
  });

  test('integration — regression on a chart that already carries a Prophet band', () => {
    // Chart arrives with an original + a forecast band.  Apply
    // enhancements with regression_type=linear.  Regression must
    // NOT fit over the __yhat band (OA-03 collision guard), and
    // the legend should have three distinct names.
    const option = {
      xAxis: { type: 'category' },
      yAxis: { type: 'value' },
      series: [
        { id: 'A', name: 'A', type: 'bar', data: [[0, 10], [1, 20], [2, 30]] },
        {
          id: 'A-yhat',
          name: 'A__yhat',
          type: 'line',
          data: [[0, 11], [1, 22], [2, 33]],
        },
      ],
    };
    const after = applyEnhancementsToECharts(option, {
      dhis2_fx_regression_type: 'linear',
    });
    expect(after.series).toHaveLength(3);
    const names = after.series.map((s: any) => s.name);
    // All distinct.
    expect(new Set(names).size).toBe(3);
    // Trend is on A only.
    expect(names).toContain('A — Linear trend');
  });

  test('every declared kind can be stamped via the marker and recognised round-trip', () => {
    const kinds: DerivedSeriesKind[] = [
      'regression_linear',
      'regression_polynomial',
      'regression_loess',
      'forecast_prophet',
      'rolling_mean',
      'rolling_sum',
      'rolling_cumsum',
      'rolling_std',
      'contribution',
      'time_compare',
    ];
    for (const kind of kinds) {
      const s = { name: 'x', [DERIVED_KIND_MARKER]: kind };
      expect(kindOfSeries(s)).toBe(kind);
      expect(isDerivedSeries(s)).toBe(true);
    }
  });
});
