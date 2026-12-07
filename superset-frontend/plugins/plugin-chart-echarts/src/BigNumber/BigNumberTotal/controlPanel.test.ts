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
import { SqlaFormData } from '@superset-ui/core';
import * as ChartControls from '@superset-ui/chart-controls';
import controlPanel from './controlPanel';

const { __mockShiftMetric } = ChartControls as any;

// Only override the getStandardizedControls helper so we can assert
// it was called with the shifted metric; everything else uses the
// real @superset-ui/core and @superset-ui/chart-controls modules so
// the controlPanel's deep import chain resolves normally.
jest.mock('@superset-ui/chart-controls', () => {
  const actual = jest.requireActual('@superset-ui/chart-controls');
  const mockShiftMetric = jest.fn(() => 'shiftedMetric');
  return {
    ...actual,
    getStandardizedControls: () => ({
      shiftMetric: mockShiftMetric,
    }),
    __mockShiftMetric: mockShiftMetric,
  };
});

describe('BigNumber Total Control Panel Config', () => {
  it('should have the required control panel sections', () => {
    expect(controlPanel).toHaveProperty('controlPanelSections');
    const sections = controlPanel.controlPanelSections;
    expect(Array.isArray(sections)).toBe(true);
    // Resolve sections by label rather than positional index — the
    // panel composition evolves (chartTitleSection, Appearance, DHIS2
    // filters) and positional assertions regress on every edit.
    const bySectionLabel = (label: string) =>
      sections.find((s: any) => s && s.label === label);
    const querySection = bySectionLabel('Query');
    expect(querySection).toBeDefined();
    expect(Array.isArray(querySection!.controlSetRows)).toBe(true);
    expect(querySection!.controlSetRows[0]).toEqual(['metric']);
    expect(querySection!.controlSetRows[1]).toEqual(['adhoc_filters']);

    const chartOptions = bySectionLabel('Chart Options');
    expect(chartOptions).toBeDefined();
    const rows = chartOptions!.controlSetRows;
    // subtitle control is present somewhere in Chart Options.
    const subtitleRow = rows.find((row: any[]) =>
      row.some((control: any) => control?.name === 'subtitle'),
    );
    expect(subtitleRow).toBeTruthy();
    // time_format + conditional_formatting controls exist.
    expect(
      rows.find((row: any[]) =>
        row.some((control: any) => control?.name === 'time_format'),
      ),
    ).toBeTruthy();
    expect(
      rows.find((row: any[]) =>
        row.some((control: any) => control?.name === 'conditional_formatting'),
      ),
    ).toBeTruthy();
  });

  it('should have y_axis_format override with correct label', () => {
    expect(controlPanel).toHaveProperty('controlOverrides');
    expect(controlPanel.controlOverrides).toHaveProperty('y_axis_format');
    expect(controlPanel.controlOverrides!.y_axis_format!.label).toBe(
      'Number format',
    );
  });

  it('should override formData metric using getStandardizedControls', () => {
    const dummyFormData = { someProp: 'test' } as unknown as SqlaFormData;
    const newFormData = controlPanel.formDataOverrides!(dummyFormData);

    // The original properties are spread correctly.
    expect(newFormData.someProp).toBe('test');
    // The metric property should be replaced by the output of shiftMetric.
    expect(newFormData.metric).toBe('shiftedMetric');

    // Ensure that the mockShiftMetric function was called.
    expect(__mockShiftMetric).toHaveBeenCalled();
  });
});
