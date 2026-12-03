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

import { getCategoricalSchemeRegistry } from '@superset-ui/core';
import {
  CUSTOM_LEGEND_SCHEME_PREFIX,
  CustomLegendSetPayload,
  customLegendSetToColors,
  isCustomLegendScheme,
  registerCustomLegendSets,
} from './customLegendColorSchemes';
import { isDeferredColorScheme } from './dhis2LegendColorSchemes';

const samplePayload: CustomLegendSetPayload = {
  uuid: 'abc-123',
  scheme_id: `${CUSTOM_LEGEND_SCHEME_PREFIX}abc-123`,
  name: 'Malaria RAG',
  scheme_type: 'categorical',
  bands: [
    { sort_order: 2, label: 'High', color: '#c62828' },
    { sort_order: 0, label: 'Low', color: '#2e7d32' },
    { sort_order: 1, label: 'Medium', color: '#f9a825' },
  ],
};

describe('customLegendColorSchemes', () => {
  test('customLegendSetToColors sorts bands by sort_order', () => {
    expect(customLegendSetToColors(samplePayload)).toEqual([
      '#2e7d32',
      '#f9a825',
      '#c62828',
    ]);
  });

  test('customLegendSetToColors returns empty on malformed payload', () => {
    expect(customLegendSetToColors({} as CustomLegendSetPayload)).toEqual([]);
    expect(
      customLegendSetToColors({ bands: null } as unknown as CustomLegendSetPayload),
    ).toEqual([]);
  });

  test('registerCustomLegendSets registers into the categorical scheme registry', () => {
    expect(registerCustomLegendSets([samplePayload])).toBe(true);
    const registry = getCategoricalSchemeRegistry();
    const scheme = registry.get(samplePayload.scheme_id);
    expect(scheme).toBeDefined();
    expect((scheme as any).colors).toEqual(['#2e7d32', '#f9a825', '#c62828']);
  });

  test('registerCustomLegendSets short-circuits when colours have not changed', () => {
    expect(registerCustomLegendSets([samplePayload])).toBe(false);
  });

  test('registerCustomLegendSets re-registers when colours change', () => {
    const next = {
      ...samplePayload,
      bands: [
        { sort_order: 0, label: 'Low', color: '#1a5c18' },
        { sort_order: 1, label: 'Medium', color: '#eb9a00' },
        { sort_order: 2, label: 'High', color: '#b71c1c' },
      ],
    };
    expect(registerCustomLegendSets([next])).toBe(true);
    const scheme = getCategoricalSchemeRegistry().get(samplePayload.scheme_id);
    expect((scheme as any).colors).toEqual(['#1a5c18', '#eb9a00', '#b71c1c']);
  });

  test('isCustomLegendScheme detects the prefix', () => {
    expect(isCustomLegendScheme(samplePayload.scheme_id)).toBe(true);
    expect(isCustomLegendScheme('supersetColors')).toBe(false);
    expect(isCustomLegendScheme(null)).toBe(false);
  });

  test('isDeferredColorScheme covers the custom prefix', () => {
    expect(isDeferredColorScheme(samplePayload.scheme_id)).toBe(true);
  });
});
