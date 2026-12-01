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
import { ChartProps, QueryFormData, supersetTheme } from '@superset-ui/core';
import buildQuery from './buildQuery';
import transformProps from './transformProps';
import { componentSignature } from './roles';

const base: QueryFormData = {
  datasource: '1__table',
  viz_type: 'dhis2_bar',
  metrics: ['Tests performed', 'Positive tests'],
};
const districtRows = [
  { district: 'Gulu', 'Tests performed': 120, 'Positive tests': 40 },
  { district: 'Kitgum', 'Tests performed': 100, 'Positive tests': 30 },
];

function props(
  formData = base,
  data: Record<string, unknown>[] = districtRows,
) {
  return new ChartProps({
    formData,
    theme: supersetTheme,
    queriesData: [{ data }],
  });
}

test('queries selected measures and uses only assigned dimensions for grouping', () => {
  const query = buildQuery(
    {
      ...base,
      groupby: ['district'],
      dhis2_column_filters: [{ column: 'ownership', values: ['Public'] }],
    },
    'bar',
  ).queries[0];
  expect(query.columns).toEqual(['district']);
  expect(query.metrics).toEqual(base.metrics);
  expect(query.filters).toContainEqual({
    col: 'ownership',
    op: 'IN',
    val: ['Public'],
  });
  expect(query.is_timeseries).toBe(false);
});

test('puts both variable names on the categorical axis, then swaps the roles', () => {
  const formData = { ...base, groupby: ['district'] };
  const unswapped = transformProps(props(formData), 'bar').panels[0].option;
  expect(unswapped?.xAxis).toMatchObject({
    data: ['Tests performed', 'Positive tests'],
  });
  expect(unswapped?.series).toMatchObject([
    { name: 'Gulu', data: [120, 40] },
    { name: 'Kitgum', data: [100, 30] },
  ]);
  const swapped = transformProps(
    props({ ...formData, dhis2_swap_roles: true }),
    'bar',
  ).panels[0].option;
  expect(swapped?.xAxis).toMatchObject({ data: ['Gulu', 'Kitgum'] });
  expect(swapped?.series).toMatchObject([
    { name: 'Tests performed', data: [120, 100] },
    { name: 'Positive tests', data: [40, 30] },
  ]);
});

test('draws a confirmed 72/28 composition without a disaggregation column', () => {
  const formData = {
    ...base,
    metrics: ['Facility deliveries', 'Community deliveries'],
  };
  const data = [{ 'Facility deliveries': 72, 'Community deliveries': 28 }];
  expect(
    transformProps(props(formData, data), 'pie').panels[0].option,
  ).toBeUndefined();
  const rendered = transformProps(
    props(
      {
        ...formData,
        dhis2_confirm_components: componentSignature(formData.metrics),
      },
      data,
    ),
    'pie',
  );
  expect(
    transformProps(
      props(
        {
          ...formData,
          metrics: ['Some other measure', 'Community deliveries'],
          dhis2_confirm_components: componentSignature(formData.metrics),
        },
        data,
      ),
      'pie',
    ).panels[0].message,
  ).toMatch(/confirm/);
  expect(rendered.panels[0].option?.series).toMatchObject([
    {
      data: [
        { name: 'Facility deliveries', value: 72 },
        { name: 'Community deliveries', value: 28 },
      ],
    },
  ]);
});

test('draws an independent distribution for each metric and rejects missing shares', () => {
  const formData = { ...base, groupby: ['district'] };
  const { panels } = transformProps(
    props(formData, [
      ...districtRows.slice(0, 1),
      { ...districtRows[1], 'Positive tests': null },
    ]),
    'pie',
  );
  expect(panels.map(panel => panel.label)).toEqual(base.metrics);
  expect(panels[0].option?.series).toMatchObject([
    {
      data: [
        { name: 'Gulu', value: 120 },
        { name: 'Kitgum', value: 100 },
      ],
    },
  ]);
  expect(panels[1].option).toBeUndefined();
  expect(panels[1].message).toMatch(/complete/);
});
