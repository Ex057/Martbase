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

/**
 * End-user threshold editor: pins the key UX contract — authors
 * click, pick, and type (never JSON / never CSS).
 */

import { render, screen, fireEvent, cleanup } from 'spec/helpers/testing-library';
import ThresholdsEditor from './ThresholdsEditor';

afterEach(cleanup);

describe('ThresholdsEditor (no-JSON UX)', () => {
  test('empty state shows "+ Add first threshold" button only', () => {
    const onChange = jest.fn();
    render(<ThresholdsEditor value={[]} onChange={onChange} />);
    expect(
      screen.getByText(/add first threshold/i),
    ).toBeInTheDocument();
    // No row header when empty.
    expect(screen.queryByText(/^Value$/)).not.toBeInTheDocument();
  });

  test('clicking + Add appends a row with a default colour + empty value', () => {
    const onChange = jest.fn();
    render(<ThresholdsEditor value={[]} onChange={onChange} />);
    fireEvent.click(screen.getByText(/add first threshold/i));
    expect(onChange).toHaveBeenCalledTimes(1);
    const added = onChange.mock.calls[0][0];
    expect(added).toHaveLength(1);
    expect(added[0].id).toMatch(/^t/); // generated id
    expect(added[0].value).toBe('');
    expect(added[0].color).toMatch(/^#[0-9a-f]{6}$/i); // hex colour
    expect(added[0].label).toBe('');
  });

  test('two rows pick different default colours (cycles palette)', () => {
    const onChange = jest.fn();
    const { rerender } = render(
      <ThresholdsEditor value={[]} onChange={onChange} />,
    );
    fireEvent.click(screen.getByText(/add first threshold/i));
    const first = onChange.mock.calls[0][0];
    rerender(<ThresholdsEditor value={first} onChange={onChange} />);
    fireEvent.click(screen.getByText(/add threshold/i));
    const second = onChange.mock.calls[1][0];
    expect(second[1].color).not.toBe(first[0].color);
  });

  test('typing in the value field converts to number', () => {
    const existing = [{ id: 'x', value: '' as const, color: '#f00', label: '' }];
    const onChange = jest.fn();
    render(<ThresholdsEditor value={existing} onChange={onChange} />);
    const input = screen.getByLabelText(/threshold value/i) as HTMLInputElement;
    fireEvent.change(input, { target: { value: '80' } });
    expect(onChange).toHaveBeenCalledWith([
      { id: 'x', value: 80, color: '#f00', label: '' },
    ]);
  });

  test('clearing value leaves empty string (not NaN / not 0)', () => {
    const existing = [{ id: 'x', value: 80, color: '#f00', label: '' }];
    const onChange = jest.fn();
    render(<ThresholdsEditor value={existing} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText(/threshold value/i), {
      target: { value: '' },
    });
    expect(onChange).toHaveBeenCalledWith([
      { id: 'x', value: '', color: '#f00', label: '' },
    ]);
  });

  test('colour picker updates the row colour as a hex string', () => {
    const existing = [{ id: 'x', value: 80, color: '#f00', label: '' }];
    const onChange = jest.fn();
    render(<ThresholdsEditor value={existing} onChange={onChange} />);
    fireEvent.input(screen.getByLabelText(/threshold colour/i), {
      target: { value: '#00ff00' },
    });
    expect(onChange).toHaveBeenCalledWith([
      { id: 'x', value: 80, color: '#00ff00', label: '' },
    ]);
  });

  test('label field updates row label', () => {
    const existing = [{ id: 'x', value: 80, color: '#f00', label: '' }];
    const onChange = jest.fn();
    render(<ThresholdsEditor value={existing} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText(/threshold label/i), {
      target: { value: 'High' },
    });
    expect(onChange).toHaveBeenCalledWith([
      { id: 'x', value: 80, color: '#f00', label: 'High' },
    ]);
  });

  test('× button removes the row by id', () => {
    const existing = [
      { id: 'a', value: 30, color: '#111', label: 'Low' },
      { id: 'b', value: 80, color: '#222', label: 'High' },
    ];
    const onChange = jest.fn();
    render(<ThresholdsEditor value={existing} onChange={onChange} />);
    const removeButtons = screen.getAllByLabelText(/remove threshold/i);
    fireEvent.click(removeButtons[0]);
    expect(onChange).toHaveBeenCalledWith([
      { id: 'b', value: 80, color: '#222', label: 'High' },
    ]);
  });

  test('ids are stable across edits (save/reload identity preserved)', () => {
    const existing = [{ id: 'stable-id', value: 30, color: '#111', label: '' }];
    const onChange = jest.fn();
    render(<ThresholdsEditor value={existing} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText(/threshold label/i), {
      target: { value: 'Low' },
    });
    expect(onChange).toHaveBeenCalledWith([
      { id: 'stable-id', value: 30, color: '#111', label: 'Low' },
    ]);
  });
});
