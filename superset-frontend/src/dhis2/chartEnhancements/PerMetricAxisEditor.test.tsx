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
import PerMetricAxisEditor from './PerMetricAxisEditor';

afterEach(cleanup);

describe('PerMetricAxisEditor (no-JSON UX)', () => {
  test('empty state shows only the + Add button', () => {
    render(<PerMetricAxisEditor value={[]} onChange={jest.fn()} />);
    expect(
      screen.getByText(/add first axis assignment/i),
    ).toBeInTheDocument();
  });

  test('add appends a row defaulted to primary + first metric', () => {
    const onChange = jest.fn();
    render(
      <PerMetricAxisEditor
        value={[]}
        onChange={onChange}
        availableMetrics={['sales', 'cost']}
      />,
    );
    fireEvent.click(screen.getByText(/add first axis assignment/i));
    expect(onChange).toHaveBeenCalledWith([
      { metricKey: 'sales', axis: 'primary' },
    ]);
  });

  test('switching the axis dropdown updates the entry', () => {
    const onChange = jest.fn();
    render(
      <PerMetricAxisEditor
        value={[{ metricKey: 'sales', axis: 'primary' }]}
        onChange={onChange}
        availableMetrics={['sales']}
      />,
    );
    const selects = screen.getAllByRole('combobox');
    // selects[0] = metric, selects[1] = axis
    fireEvent.change(selects[1], { target: { value: 'secondary' } });
    expect(onChange).toHaveBeenCalledWith([
      { metricKey: 'sales', axis: 'secondary' },
    ]);
  });

  test('legacy saved JSON string input coerces to an array', () => {
    render(
      <PerMetricAxisEditor
        value={'[{"metricKey":"sales","axis":"secondary"}]'}
        onChange={jest.fn()}
        availableMetrics={['sales']}
      />,
    );
    // Row renders without throwing — covered by `getAllByRole('combobox')`.
    expect(screen.getAllByRole('combobox')).toHaveLength(2);
  });

  test('remove removes the correct row', () => {
    const onChange = jest.fn();
    render(
      <PerMetricAxisEditor
        value={[
          { metricKey: 'a', axis: 'primary' },
          { metricKey: 'b', axis: 'secondary' },
        ]}
        onChange={onChange}
        availableMetrics={['a', 'b']}
      />,
    );
    fireEvent.click(screen.getAllByLabelText(/remove axis assignment/i)[0]);
    expect(onChange).toHaveBeenCalledWith([
      { metricKey: 'b', axis: 'secondary' },
    ]);
  });
});
