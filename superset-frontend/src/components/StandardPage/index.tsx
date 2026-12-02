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

/**
 * StandardPage — the single admin-surface layout kit.
 *
 * Every admin page (Home, Dashboards, Charts, Datasets, Data landing,
 * Dynamic Pages, AI Management, DHIS2 Health/Instances/etc.) should
 * wrap its content in <StandardPage> when UI_CLEAN_MODE is on. This
 * enforces the layout rules (R1–R10) in
 * docs/osx-dec-changes/UI_Enhancements_Plan.md:
 *   - one page header (title + primary + overflow)
 *   - one filter bar with essentials + a More disclosure
 *   - no secondary green headers
 *   - no hover-shadow cards unless the user opts in
 *   - consistent spacing across pages
 */

import { ReactNode, useState } from 'react';
import { styled, css, t } from '@superset-ui/core';
import { Button, Dropdown } from 'antd';
import {
  MoreOutlined,
  UnorderedListOutlined,
  AppstoreOutlined,
} from '@ant-design/icons';

export type OverflowAction = {
  key: string;
  label: string;
  onClick: () => void;
  danger?: boolean;
};

export type PrimaryAction = {
  label: string;
  onClick: () => void;
  icon?: ReactNode;
  disabled?: boolean;
};

export type ViewMode = 'list' | 'grid';

export interface StandardPageProps {
  /** H1 shown in the page header. */
  title: string;
  /** Primary CTA (top-right). */
  primaryAction?: PrimaryAction;
  /** Items in the overflow kebab menu next to the primary action. */
  overflowActions?: OverflowAction[];
  /** The essential filter controls (search, 1–3 dropdowns). */
  filters?: ReactNode;
  /** Secondary filter controls hidden behind a “More filters” toggle. */
  moreFilters?: ReactNode;
  /** Optional view toggle (list ↔ grid). Controlled by the parent. */
  viewMode?: ViewMode;
  /** Called when the user toggles the view. Pass undefined to hide the toggle. */
  onViewModeChange?: (next: ViewMode) => void;
  /** Main body (table, grid, form, dashboard, …). */
  children: ReactNode;
  /** Optional sticky footer (pagination, Save button for forms). */
  footer?: ReactNode;
  /**
   * When true, the page header is suppressed so the component acts as a
   * pure layout wrapper for a sub-tab panel that inherits the outer
   * page header (e.g. CMS settings sub-tabs under one parent header).
   */
  inheritHeader?: boolean;
}

const PageRoot = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    min-height: 100%;
    padding: ${theme.sizeUnit * 4}px ${theme.sizeUnit * 6}px;
    gap: ${theme.sizeUnit * 3}px;
    background: ${theme.colorBgLayout};
  `}
`;

const HeaderRow = styled.div`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: ${theme.sizeUnit * 3}px;
    min-height: ${theme.sizeUnit * 10}px;

    h1 {
      font-size: ${theme.fontSizeXL}px;
      line-height: ${theme.sizeUnit * 8}px;
      font-weight: ${theme.fontWeightStrong};
      color: ${theme.colorText};
      margin: 0;
    }
  `}
`;

const HeaderActions = styled.div`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: ${theme.sizeUnit * 2}px;
  `}
`;

const FilterBar = styled.div`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: ${theme.sizeUnit * 2}px;
    padding: ${theme.sizeUnit * 2}px 0;
  `}
`;

const FilterTrailing = styled.div`
  ${({ theme }) => css`
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: ${theme.sizeUnit * 2}px;
  `}
`;

const ContentArea = styled.div`
  flex: 1;
  min-height: 0;
`;

const FooterRow = styled.div`
  ${({ theme }) => css`
    padding: ${theme.sizeUnit * 2}px 0 0;
    border-top: 1px solid ${theme.colorBorderSecondary};
    display: flex;
    justify-content: flex-end;
    gap: ${theme.sizeUnit * 2}px;
  `}
`;

export default function StandardPage({
  title,
  primaryAction,
  overflowActions,
  filters,
  moreFilters,
  viewMode,
  onViewModeChange,
  children,
  footer,
  inheritHeader = false,
}: StandardPageProps) {
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  const overflow =
    overflowActions && overflowActions.length > 0 ? (
      <Dropdown
        trigger={['click']}
        menu={{
          items: overflowActions.map(a => ({
            key: a.key,
            label: a.label,
            danger: a.danger,
            onClick: a.onClick,
          })),
        }}
      >
        <Button icon={<MoreOutlined />} aria-label={t('More actions')} />
      </Dropdown>
    ) : null;

  const viewToggle =
    onViewModeChange && viewMode ? (
      <Button.Group>
        <Button
          icon={<UnorderedListOutlined />}
          type={viewMode === 'list' ? 'primary' : 'default'}
          onClick={() => onViewModeChange('list')}
          aria-label={t('List view')}
        />
        <Button
          icon={<AppstoreOutlined />}
          type={viewMode === 'grid' ? 'primary' : 'default'}
          onClick={() => onViewModeChange('grid')}
          aria-label={t('Grid view')}
        />
      </Button.Group>
    ) : null;

  return (
    <PageRoot>
      {!inheritHeader && (
        <HeaderRow>
          <h1>{title}</h1>
          <HeaderActions>
            {primaryAction && (
              <Button
                type="primary"
                onClick={primaryAction.onClick}
                disabled={primaryAction.disabled}
                icon={primaryAction.icon}
              >
                {primaryAction.label}
              </Button>
            )}
            {overflow}
          </HeaderActions>
        </HeaderRow>
      )}

      {(filters || moreFilters || viewToggle) && (
        <FilterBar>
          {filters}
          <FilterTrailing>
            {moreFilters && (
              <Button
                type="text"
                size="small"
                onClick={() => setShowMoreFilters(v => !v)}
              >
                {showMoreFilters ? t('Less filters') : t('More filters')}
              </Button>
            )}
            {viewToggle}
          </FilterTrailing>
          {showMoreFilters && moreFilters && (
            <div style={{ flexBasis: '100%' }}>{moreFilters}</div>
          )}
        </FilterBar>
      )}

      <ContentArea>{children}</ContentArea>

      {footer && <FooterRow>{footer}</FooterRow>}
    </PageRoot>
  );
}
