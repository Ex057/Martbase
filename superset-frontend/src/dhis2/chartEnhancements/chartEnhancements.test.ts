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
  ENHANCED_FORM_KEYS,
  densityFactor,
  formatNullable,
  readChartTitle,
  readDensity,
  readEnabledExports,
  readEnabledInteractions,
  readEnhancedOptions,
  readNullDisplay,
  readPerMetricColors,
  readPerMetricFormatters,
  readReferenceLines,
  perMetricColor,
  perMetricFormatter,
  withEnhancedControls,
  isEnhancedFormKey,
} from './index';

describe('chartEnhancements — readers', () => {
  it('reads title + alignment + colour', () => {
    const fd = {
      [ENHANCED_FORM_KEYS.chartTitle]: 'Malaria 2026',
      [ENHANCED_FORM_KEYS.chartSubtitle]: 'National totals',
      [ENHANCED_FORM_KEYS.chartTitleAlign]: 'left',
      [ENHANCED_FORM_KEYS.chartTitleColor]: '#123456',
    };
    expect(readChartTitle(fd)).toEqual({
      title: 'Malaria 2026',
      subtitle: 'National totals',
      align: 'left',
      colour: '#123456',
    });
  });

  it('defaults null display to dash and formats null correctly', () => {
    expect(readNullDisplay({})).toBe('dash');
    expect(formatNullable(null, 'dash')).toBe('—');
    expect(formatNullable(null, 'na')).toBe('N/A');
    expect(formatNullable(null, 'zero')).toBe('0');
    expect(formatNullable(null, 'empty')).toBe('');
    expect(formatNullable(42, 'dash')).toBe('42');
  });

  it('reads density + factor', () => {
    expect(readDensity({})).toBe('comfortable');
    expect(densityFactor('compact')).toBe(0.85);
    expect(densityFactor('spacious')).toBe(1.15);
  });

  it('skips malformed reference lines', () => {
    const fd = {
      [ENHANCED_FORM_KEYS.referenceLines]: [
        { id: 'a', value: 10, label: 'Target' },
        { value: 'not a number' },
        null,
        { id: 'b', value: 20, style: 'dashed' },
      ],
    };
    const lines = readReferenceLines(fd);
    expect(lines).toHaveLength(2);
    expect(lines[0].label).toBe('Target');
    expect(lines[1].id).toBe('b');
  });

  it('looks up per-metric formatter and colour', () => {
    const fd = {
      [ENHANCED_FORM_KEYS.perMetricFormatters]: [
        { metricKey: 'malaria_tested', numberFormat: ',.0f', prefix: '#' },
      ],
      [ENHANCED_FORM_KEYS.perMetricColors]: [
        { metricKey: 'malaria_tested', colour: '#FF0000' },
      ],
    };
    expect(perMetricFormatter(fd, 'malaria_tested')?.prefix).toBe('#');
    expect(perMetricColor(fd, 'malaria_tested')).toBe('#FF0000');
    expect(readPerMetricFormatters(fd)).toHaveLength(1);
    expect(readPerMetricColors(fd)).toHaveLength(1);
  });

  it('defaults enabled interactions and exports to safe values', () => {
    expect(readEnabledInteractions({})).toEqual(['tooltip', 'cross_filter']);
    expect(readEnabledExports({})).toEqual(['csv', 'png']);
  });

  it('readEnhancedOptions returns the whole bundle', () => {
    const fd = {
      [ENHANCED_FORM_KEYS.chartTitle]: 'Hello',
      [ENHANCED_FORM_KEYS.logAxis]: true,
      [ENHANCED_FORM_KEYS.sortDirection]: 'ascending',
      [ENHANCED_FORM_KEYS.seriesLimit]: 10,
    };
    const opts = readEnhancedOptions(fd);
    expect(opts.chartTitle).toBe('Hello');
    expect(opts.logAxis).toBe(true);
    expect(opts.sortDirection).toBe('ascending');
    expect(opts.seriesLimit).toBe(10);
    expect(opts.responsiveLegend).toBe(true);
  });
});

describe('chartEnhancements — withEnhancedControls HOF', () => {
  const base = {
    controlPanelSections: [
      {
        label: 'Query',
        expanded: true,
        controlSetRows: [
          [{ name: 'metrics', config: { type: 'MetricsControl' } }],
        ],
      },
    ],
  } as any;

  it('appends an Advanced options section', () => {
    const enhanced = withEnhancedControls(base);
    expect(enhanced.controlPanelSections).toHaveLength(2);
    const advanced = enhanced.controlPanelSections?.[1] as any;
    expect(String(advanced.label)).toContain('Advanced');
    const flatNames = (advanced.controlSetRows as any[])
      .flat()
      .map((entry: any) => (typeof entry === 'string' ? entry : entry.name));
    expect(flatNames).toContain(ENHANCED_FORM_KEYS.chartTitle);
    expect(flatNames).toContain(ENHANCED_FORM_KEYS.nullDisplay);
  });

  it('is idempotent', () => {
    const once = withEnhancedControls(base);
    const twice = withEnhancedControls(once);
    expect(twice.controlPanelSections).toHaveLength(2);
  });

  it('skips shared rows whose name is already declared by the plugin', () => {
    const conflict = {
      controlPanelSections: [
        {
          label: 'Advanced query',
          controlSetRows: [
            [
              {
                name: ENHANCED_FORM_KEYS.logAxis,
                config: { type: 'CheckboxControl' },
              },
            ],
          ],
        },
      ],
    } as any;
    const enhanced = withEnhancedControls(conflict);
    const advanced = enhanced.controlPanelSections?.[1] as any;
    const flatNames = (advanced.controlSetRows as any[])
      .flat()
      .map((entry: any) => (typeof entry === 'string' ? entry : entry.name));
    expect(flatNames).not.toContain(ENHANCED_FORM_KEYS.logAxis);
  });

  it('handles an empty config', () => {
    const enhanced = withEnhancedControls(undefined as any);
    expect(enhanced.controlPanelSections).toHaveLength(1);
  });

  it('isEnhancedFormKey recognises the reserved keys', () => {
    expect(isEnhancedFormKey(ENHANCED_FORM_KEYS.chartTitle)).toBe(true);
    expect(isEnhancedFormKey('random_key')).toBe(false);
  });
});
