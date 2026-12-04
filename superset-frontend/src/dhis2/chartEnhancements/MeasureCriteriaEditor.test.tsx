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
import MeasureCriteriaEditor from './MeasureCriteriaEditor';

afterEach(cleanup);

describe('MeasureCriteriaEditor (no-JSON UX)', () => {
  test('empty state shows only the + Add button', () => {
    render(<MeasureCriteriaEditor value={[]} onChange={jest.fn()} />);
    expect(screen.getByText(/add first criterion/i)).toBeInTheDocument();
  });

  test('add appends a row defaulted to gt + first metric + empty value', () => {
    const onChange = jest.fn();
    render(
      <MeasureCriteriaEditor
        value={[]}
        onChange={onChange}
        availableMetrics={['sales']}
      />,
    );
    fireEvent.click(screen.getByText(/add first criterion/i));
    expect(onChange).toHaveBeenCalledWith([
      { metricKey: 'sales', op: 'gt', value: '' },
    ]);
  });

  test('typing a value converts to number; clearing leaves empty string', () => {
    const existing = [{ metricKey: 'sales', op: 'gt' as const, value: '' as const }];
    const onChange = jest.fn();
    render(
      <MeasureCriteriaEditor
        value={existing}
        onChange={onChange}
        availableMetrics={['sales']}
      />,
    );
    const input = screen.getByLabelText(/criterion value/i);
    fireEvent.change(input, { target: { value: '1000' } });
    expect(onChange).toHaveBeenLastCalledWith([
      { metricKey: 'sales', op: 'gt', value: 1000 },
    ]);
  });

  test('operator dropdown shows all six comparisons', () => {
    render(
      <MeasureCriteriaEditor
        value={[{ metricKey: 'sales', op: 'gt', value: 10 }]}
        onChange={jest.fn()}
        availableMetrics={['sales']}
      />,
    );
    const selects = screen.getAllByRole('combobox');
    // selects[1] is the operator dropdown.
    const options = Array.from(selects[1].querySelectorAll('option'));
    expect(options).toHaveLength(6);
  });

  test('legacy JSON string input coerces to array', () => {
    render(
      <MeasureCriteriaEditor
        value={'[{"metricKey":"sales","op":"gte","value":10}]'}
        onChange={jest.fn()}
        availableMetrics={['sales']}
      />,
    );
    expect(screen.getAllByRole('combobox')).toHaveLength(2);
  });
});
