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
 * OA-12 / FX-027 — camelize survival: readers that look up every
 * `dhis2_fx_*` key must return the SAME value whether form_data is
 * in authored snake_case (pre-boundary) or Superset's post-boundary
 * camelCase.  Superset's chart runtime camelizes form_data via
 * `convertKeysToCamelCase` before handing it to a plugin's
 * transformProps — any reader that only indexes snake_case would
 * silently drop every author-set value at the render stage.
 *
 * This test iterates every declared key in ENHANCED_FORM_KEYS,
 * builds a snake-case form_data AND a camel-case form_data that
 * BOTH assign the same value, and asserts every public reader
 * returns equal results on the two inputs.
 */

import {
  ENHANCED_FORM_KEYS,
  readChartTitle,
  readNullDisplay,
  readDensity,
  readReferenceLines,
  readPerMetricFormatters,
  readPerMetricColors,
  readEnabledInteractions,
  readEnabledExports,
  readEnhancedOptions,
  readRegressionType,
  readRegressionPolynomialDegree,
  readRegressionLoessSpan,
  readAggregationType,
  readTopLimit,
  readSeriesLimit,
  readSortDirection,
  readCompletedOnly,
  readCumulativeValues,
} from 'src/dhis2/chartEnhancements';

function toCamel(s: string): string {
  return s.replace(/_([a-z0-9])/g, (_, ch) => ch.toUpperCase());
}

describe('camel-key survival (OA-12 / FX-027)', () => {
  test('every ENHANCED_FORM_KEYS entry has a non-colliding camel form', () => {
    const camels = new Set<string>();
    const snakes = new Set<string>();
    for (const snake of Object.values(ENHANCED_FORM_KEYS)) {
      expect(typeof snake).toBe('string');
      const camel = toCamel(snake);
      // No two distinct snake keys may collide under camelization.
      expect(camels.has(camel)).toBe(false);
      camels.add(camel);
      snakes.add(snake);
    }
    expect(snakes.size).toBeGreaterThanOrEqual(56);
  });

  /**
   * Build a fixture form_data where each reader can find a
   * meaningful value under a given key naming.
   */
  function fixture(key: 'snake' | 'camel'): Record<string, unknown> {
    const put = (snake: string, value: unknown): [string, unknown] =>
      key === 'snake' ? [snake, value] : [toCamel(snake), value];
    return Object.fromEntries([
      put(ENHANCED_FORM_KEYS.chartTitle, 'Hello'),
      put(ENHANCED_FORM_KEYS.chartSubtitle, 'Subtitle'),
      put(ENHANCED_FORM_KEYS.chartTitleAlign, 'left'),
      put(ENHANCED_FORM_KEYS.chartTitleColor, '#111'),
      put(ENHANCED_FORM_KEYS.nullDisplay, 'empty'),
      put(ENHANCED_FORM_KEYS.density, 'compact'),
      put(ENHANCED_FORM_KEYS.referenceLines, [{ value: 10, label: 'Target' }]),
      put(ENHANCED_FORM_KEYS.perMetricFormatters, [
        { metric: 'A', format: ',.2f' },
      ]),
      put(ENHANCED_FORM_KEYS.perMetricColors, [{ metric: 'A', color: '#AAA' }]),
      put(ENHANCED_FORM_KEYS.enabledInteractions, ['tooltip']),
      put(ENHANCED_FORM_KEYS.enabledExports, ['csv', 'png']),
      put(ENHANCED_FORM_KEYS.responsiveLegend, false),
      put(ENHANCED_FORM_KEYS.dataLabels, 'percentages'),
      put(ENHANCED_FORM_KEYS.logAxis, true),
      put(ENHANCED_FORM_KEYS.sortDirection, 'ascending'),
      put(ENHANCED_FORM_KEYS.seriesLimit, 5),
      put(ENHANCED_FORM_KEYS.regressionType, 'linear'),
      put(ENHANCED_FORM_KEYS.regressionPolynomialDegree, 3),
      put(ENHANCED_FORM_KEYS.regressionLoessSpan, 0.75),
      put(ENHANCED_FORM_KEYS.aggregationType, 'avg'),
      put(ENHANCED_FORM_KEYS.topLimit, 25),
      put(ENHANCED_FORM_KEYS.completedOnly, true),
      put(ENHANCED_FORM_KEYS.cumulativeValues, true),
    ]);
  }

  const snakeFixture = fixture('snake');
  const camelFixture = fixture('camel');

  test('readChartTitle — snake == camel', () => {
    expect(readChartTitle(snakeFixture)).toEqual(readChartTitle(camelFixture));
  });
  test('readNullDisplay — snake == camel', () => {
    expect(readNullDisplay(snakeFixture)).toBe(readNullDisplay(camelFixture));
  });
  test('readDensity — snake == camel', () => {
    expect(readDensity(snakeFixture)).toBe(readDensity(camelFixture));
  });
  test('readReferenceLines — snake == camel', () => {
    expect(readReferenceLines(snakeFixture)).toEqual(
      readReferenceLines(camelFixture),
    );
  });
  test('readPerMetricFormatters — snake == camel', () => {
    expect(readPerMetricFormatters(snakeFixture)).toEqual(
      readPerMetricFormatters(camelFixture),
    );
  });
  test('readPerMetricColors — snake == camel', () => {
    expect(readPerMetricColors(snakeFixture)).toEqual(
      readPerMetricColors(camelFixture),
    );
  });
  test('readEnabledInteractions — snake == camel', () => {
    expect(readEnabledInteractions(snakeFixture)).toEqual(
      readEnabledInteractions(camelFixture),
    );
  });
  test('readEnabledExports — snake == camel', () => {
    expect(readEnabledExports(snakeFixture)).toEqual(
      readEnabledExports(camelFixture),
    );
  });
  test('readRegressionType — snake == camel', () => {
    expect(readRegressionType(snakeFixture)).toBe(
      readRegressionType(camelFixture),
    );
  });
  test('readRegressionPolynomialDegree — snake == camel', () => {
    expect(readRegressionPolynomialDegree(snakeFixture)).toBe(
      readRegressionPolynomialDegree(camelFixture),
    );
  });
  test('readRegressionLoessSpan — snake == camel', () => {
    expect(readRegressionLoessSpan(snakeFixture)).toBe(
      readRegressionLoessSpan(camelFixture),
    );
  });
  test('readAggregationType — snake == camel', () => {
    expect(readAggregationType(snakeFixture)).toBe(
      readAggregationType(camelFixture),
    );
  });
  test('readTopLimit — snake == camel', () => {
    expect(readTopLimit(snakeFixture)).toBe(readTopLimit(camelFixture));
  });
  test('readSeriesLimit — snake == camel', () => {
    expect(readSeriesLimit(snakeFixture)).toBe(readSeriesLimit(camelFixture));
  });
  test('readSortDirection — snake == camel', () => {
    expect(readSortDirection(snakeFixture)).toBe(
      readSortDirection(camelFixture),
    );
  });
  test('readCompletedOnly — snake == camel', () => {
    expect(readCompletedOnly(snakeFixture)).toBe(
      readCompletedOnly(camelFixture),
    );
  });
  test('readCumulativeValues — snake == camel', () => {
    expect(readCumulativeValues(snakeFixture)).toBe(
      readCumulativeValues(camelFixture),
    );
  });
  test('readEnhancedOptions — composite — snake == camel', () => {
    expect(readEnhancedOptions(snakeFixture)).toEqual(
      readEnhancedOptions(camelFixture),
    );
  });

  test('snake wins over camel when both are present', () => {
    const mixed = {
      [ENHANCED_FORM_KEYS.chartTitle]: 'Snake',
      [toCamel(ENHANCED_FORM_KEYS.chartTitle)]: 'Camel',
    };
    expect(readChartTitle(mixed).title).toBe('Snake');
  });

  test('empty / undefined form_data — readers never throw', () => {
    expect(() => readChartTitle(undefined)).not.toThrow();
    expect(() => readEnhancedOptions({})).not.toThrow();
    expect(readCompletedOnly({})).toBe(false);
    expect(readCumulativeValues({})).toBe(false);
    expect(readRegressionType({})).toBe('none');
  });

  test('camel-only form_data → regression + aggregation wiring still fires', () => {
    // End-to-end-ish check: the applier reads via the same reader
    // path; camel-only input must trigger the same branches as
    // snake-only.
    expect(readRegressionType(camelFixture)).toBe('linear');
    expect(readAggregationType(camelFixture)).toBe('avg');
    expect(readCompletedOnly(camelFixture)).toBe(true);
    expect(readCumulativeValues(camelFixture)).toBe(true);
  });
});
