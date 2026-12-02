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

import { render, screen, fireEvent } from '@testing-library/react';
import { ThemeProvider, supersetTheme } from '@superset-ui/core';
import StandardPage from './index';

const wrap = (ui: React.ReactElement) => (
  <ThemeProvider theme={supersetTheme}>{ui}</ThemeProvider>
);

describe('StandardPage', () => {
  it('renders the page title as an H1', () => {
    render(wrap(<StandardPage title="Dashboards">body</StandardPage>));
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboards' })).toBeInTheDocument();
  });

  it('renders the primary action button and invokes onClick', () => {
    const onClick = jest.fn();
    render(
      wrap(
        <StandardPage title="X" primaryAction={{ label: '+ New', onClick }}>
          body
        </StandardPage>,
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: /\+ New/i }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders the overflow kebab only when overflowActions is non-empty', () => {
    const { rerender } = render(wrap(<StandardPage title="X">body</StandardPage>));
    expect(screen.queryByRole('button', { name: /More actions/i })).not.toBeInTheDocument();
    rerender(
      wrap(
        <StandardPage
          title="X"
          overflowActions={[{ key: 'd', label: 'Delete', onClick: () => {} }]}
        >
          body
        </StandardPage>,
      ),
    );
    expect(screen.getByRole('button', { name: /More actions/i })).toBeInTheDocument();
  });

  it('toggles the more-filters disclosure', () => {
    render(
      wrap(
        <StandardPage
          title="X"
          filters={<span>primary</span>}
          moreFilters={<span data-test="more">extra</span>}
        >
          body
        </StandardPage>,
      ),
    );
    expect(screen.queryByTestId('more')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /More filters/i }));
    expect(screen.getByTestId('more')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Less filters/i }));
    expect(screen.queryByTestId('more')).not.toBeInTheDocument();
  });

  it('renders the view toggle only when onViewModeChange is supplied', () => {
    const { rerender } = render(wrap(<StandardPage title="X">body</StandardPage>));
    expect(screen.queryByRole('button', { name: /List view/i })).not.toBeInTheDocument();

    const onChange = jest.fn();
    rerender(
      wrap(
        <StandardPage title="X" viewMode="list" onViewModeChange={onChange}>
          body
        </StandardPage>,
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: /Grid view/i }));
    expect(onChange).toHaveBeenCalledWith('grid');
  });

  it('suppresses the page header when inheritHeader is true', () => {
    render(
      wrap(
        <StandardPage title="X" inheritHeader>
          body
        </StandardPage>,
      ),
    );
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
  });
});
