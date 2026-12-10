/*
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
import transformProps from './transformProps';

function makeChartProps(formData: Record<string, any>) {
  return {
    width: 600,
    height: 400,
    formData: {
      metrics: [{ label: 'Suspected Malaria Cases' }],
      ...formData,
    },
    queriesData: [{ data: [{ 'Suspected Malaria Cases': 4240000 }] }],
  } as any;
}

describe('Summary transformProps metric colors', () => {
  it('keeps saved per-metric colors when the chart mode is default', () => {
    const result = transformProps(
      makeChartProps({
        color_mode: 'default',
        metric_colors: { 'Suspected Malaria Cases': '#0099c6' },
      }),
    );

    expect(result.items[0].accentColor).toBe('#0099c6');
  });

  it('supports camel-cased metric color form data from Explore', () => {
    const result = transformProps(
      makeChartProps({
        colorMode: 'metric',
        metricColors: { 'Suspected Malaria Cases': '#55bb88' },
      }),
    );

    expect(result.items[0].accentColor).toBe('#55bb88');
  });
});
