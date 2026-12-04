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
 */

import { render, screen, fireEvent, cleanup } from 'spec/helpers/testing-library';
import PerMetricTypeEditor from './PerMetricTypeEditor';

afterEach(cleanup);

describe('PerMetricTypeEditor (no-JSON UX)', () => {
  test('empty state shows only the + Add button', () => {
    render(<PerMetricTypeEditor value={[]} onChange={jest.fn()} />);
    expect(
      screen.getByText(/add first chart-type override/i),
    ).toBeInTheDocument();
  });

  test('add appends a row defaulted to line + first metric', () => {
    const onChange = jest.fn();
    render(
      <PerMetricTypeEditor
        value={[]}
        onChange={onChange}
        availableMetrics={['sales']}
      />,
    );
    fireEvent.click(screen.getByText(/add first chart-type override/i));
    expect(onChange).toHaveBeenCalledWith([
      { metricKey: 'sales', type: 'line' },
    ]);
  });

  test('dropdown restricts to bar / line / area', () => {
    const onChange = jest.fn();
    render(
      <PerMetricTypeEditor
        value={[{ metricKey: 'sales', type: 'line' }]}
        onChange={onChange}
        availableMetrics={['sales']}
      />,
    );
    const selects = screen.getAllByRole('combobox');
    fireEvent.change(selects[1], { target: { value: 'area' } });
    expect(onChange).toHaveBeenCalledWith([
      { metricKey: 'sales', type: 'area' },
    ]);
  });

  test('legacy JSON string input coerces to array', () => {
    render(
      <PerMetricTypeEditor
        value={'[{"metricKey":"sales","type":"bar"}]'}
        onChange={jest.fn()}
        availableMetrics={['sales']}
      />,
    );
    expect(screen.getAllByRole('combobox')).toHaveLength(2);
  });
});
