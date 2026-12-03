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
/* eslint-disable no-restricted-imports, theme-colors/no-literal-colors, import/no-extraneous-dependencies */

import { CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import {
  getClientErrorObject,
  styled,
  SupersetClient,
  t,
  isFeatureEnabled,
  FeatureFlag,
} from '@superset-ui/core';
import {
  AppstoreOutlined,
  ArrowLeftOutlined,
  BgColorsOutlined,
  BlockOutlined,
  CopyOutlined,
  DeleteOutlined,
  EyeOutlined,
  FileImageOutlined,
  FileTextOutlined,
  FilterOutlined,
  FormatPainterOutlined,
  GlobalOutlined,
  HomeOutlined,
  LayoutOutlined,
  MenuOutlined,
  PlusOutlined,
  RocketOutlined,
  SaveOutlined,
  SearchOutlined,
  SettingOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Badge,
  Button,
  Collapse,
  Empty,
  Input,
  InputNumber,
  Popconfirm,
  Result,
  Select,
  Space,
  Spin,
  Switch,
  Tag,
  message,
} from 'antd';
import { useHistory, useLocation } from 'react-router-dom';
import getBootstrapData from 'src/utils/getBootstrapData';
import { userHasPermission } from 'src/dashboard/util/permissionUtils';
import {
  createDraftPage,
  createEmptySection,
  normalizeDraftPage,
  resolvePortalPagePath,
} from 'src/pages/PublicLandingPage/portalUtils';
import type {
  PortalAdminPayload,
  PortalBlockDefinition,
  PortalMediaAsset,
  PortalNavigationItem,
  PortalNavigationMenu,
  PortalPage,
  PortalPageSummary,
  PortalReusableBlock,
  PortalStarterPattern,
  PortalStyleBundle,
  PortalTemplate,
  PortalTheme,
} from 'src/pages/PublicLandingPage/types';
import BlockStudio from './BlockStudio';
import {
  buildPublishPagePayload,
  buildPublishStatePayload,
} from './publishPayload';

type AdminTab =
  | 'overview'
  | 'pages'
  | 'studio'
  | 'media'
  | 'menus'
  | 'portal'
  | 'themes'
  | 'templates'
  | 'styles'
  | 'settings';

const PAGE_QUERY_PARAM = 'page';
const TAB_QUERY_PARAM = 'tab';
const EMPTY_BLOCK_TYPES: PortalBlockDefinition[] = [];
const EMPTY_REUSABLE_BLOCKS: PortalReusableBlock[] = [];
const EMPTY_STARTER_PATTERNS: PortalStarterPattern[] = [];

function sanitizePageMediaReferences(
  page: PortalPage,
  mediaAssets: PortalMediaAsset[] = [],
): PortalPage {
  const assetIds = new Set(mediaAssets.map(asset => asset.id));
  const featuredImageExists =
    !page.featured_image_asset_id || assetIds.has(page.featured_image_asset_id);
  const ogImageExists =
    !page.og_image_asset_id || assetIds.has(page.og_image_asset_id);

  if (featuredImageExists && ogImageExists) {
    return page;
  }

  return {
    ...page,
    featured_image_asset_id: featuredImageExists
      ? page.featured_image_asset_id
      : null,
    featured_image_asset: featuredImageExists
      ? page.featured_image_asset
      : null,
    og_image_asset_id: ogImageExists ? page.og_image_asset_id : null,
    og_image_asset: ogImageExists ? page.og_image_asset : null,
  };
}

const SHELL_STYLE: CSSProperties = {
  minHeight: '100vh',
  background: '#f0f2f5',
};

const AdminShell = styled.div`
  min-height: 100vh;
  color: #1e293b;
  background: #f8fafc;
`;

const TopBar = styled.header`
  position: sticky;
  top: 0;
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 0 24px;
  height: 64px;
  background: linear-gradient(135deg, #0f766e 0%, #115e59 100%);
  color: #ffffff;
  box-shadow: 0 2px 8px rgba(15, 118, 110, 0.15);
`;

const TopBarBrand = styled.div`
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;

  .brand-text {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .brand-label {
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: rgba(255, 255, 255, 0.85);
  }

  .brand-title {
    font-size: 18px;
    font-weight: 700;
    color: #ffffff;
    letter-spacing: -0.01em;
  }
`;

const TopBarBrandIcon = styled.div`
  width: 42px;
  height: 42px;
  border-radius: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.15);
  backdrop-filter: blur(8px);
  color: #ffffff;
  font-size: 20px;
  border: 1px solid rgba(255, 255, 255, 0.2);
`;

const TopBarActions = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  justify-content: flex-end;

  .ant-btn {
    border-radius: 8px;
    font-weight: 600;
    height: 36px;
    padding: 0 16px;
  }

  .ant-btn-default {
    background: rgba(255, 255, 255, 0.12);
    border: 1px solid rgba(255, 255, 255, 0.25);
    color: #ffffff;

    &:hover {
      background: rgba(255, 255, 255, 0.2);
      border-color: rgba(255, 255, 255, 0.4);
      color: #ffffff;
    }
  }

  .ant-btn-primary {
    background: #ffffff;
    border-color: #ffffff;
    color: #0f766e;

    &:hover {
      background: #f0fdfa;
      border-color: #f0fdfa;
      color: #0d9488;
    }
  }
`;

const ShellBody = styled.div`
  display: flex;
  flex-direction: column;
  min-height: calc(100vh - 64px);
`;

const TabBar = styled.nav`
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 24px;
  height: 48px;
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
  overflow-x: auto;
  flex-shrink: 0;

  &::-webkit-scrollbar {
    height: 0;
  }

  @media (max-width: 640px) {
    padding: 0 12px;
    gap: 2px;
  }
`;

const TabButton = styled.button<{ $active?: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 0 16px;
  height: 40px;
  border: 0;
  border-radius: 8px;
  background: ${({ $active }) => ($active ? '#0f766e' : 'transparent')};
  color: ${({ $active }) => ($active ? '#ffffff' : '#475569')};
  font-weight: ${({ $active }) => ($active ? 600 : 500)};
  font-size: 14px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
  flex-shrink: 0;

  &:hover {
    background: ${({ $active }) => ($active ? '#0f766e' : '#f1f5f9')};
    color: ${({ $active }) => ($active ? '#ffffff' : '#0f766e')};
  }

  .anticon {
    font-size: 16px;
  }

  @media (max-width: 640px) {
    padding: 0 12px;
    font-size: 13px;

    span:not(.anticon) {
      display: none;
    }
  }
`;

const TabDivider = styled.div`
  width: 1px;
  height: 24px;
  background: #e2e8f0;
  margin: 0 8px;
  flex-shrink: 0;
`;

const ShellMain = styled.main`
  padding: 28px 32px;
  background: linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%);
  min-height: 100%;

  @media (max-width: 720px) {
    padding: 20px 16px;
  }
`;

const ContentStack = styled.div`
  display: flex;
  flex-direction: column;
  gap: 20px;
`;

const Header = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 28px;
  flex-wrap: wrap;
`;

const TitleGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const Eyebrow = styled.div`
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #0f766e;
`;

const Title = styled.h1`
  margin: 0;
  font-size: 32px;
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.03em;
  color: #0f172a;
`;

const Subtitle = styled.p`
  margin: 0;
  max-width: 72ch;
  color: #64748b;
  font-size: 15px;
  line-height: 1.5;
`;

const StatsGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 20px;
`;

const StatCard = styled.div`
  padding: 24px;
  border-radius: 16px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.04);
  transition: all 0.2s ease;

  &:hover {
    box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08);
    transform: translateY(-2px);
  }
`;

const StatValue = styled.div`
  font-size: 36px;
  font-weight: 800;
  letter-spacing: -0.04em;
  color: #0f766e;
`;

const StatLabel = styled.div`
  margin-top: 8px;
  color: #64748b;
  font-size: 14px;
  font-weight: 500;
`;

const Stack = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

const Panel = styled.div`
  padding: 20px;
  border-radius: 16px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
`;

const PanelHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
  flex-wrap: wrap;
`;

const PanelTitle = styled.h2`
  margin: 0;
  font-size: 16px;
  font-weight: 700;
`;

const SectionList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const ComponentCard = styled.button<{ $active?: boolean; $depth?: number }>`
  width: 100%;
  text-align: left;
  padding: 10px 12px;
  margin-left: ${({ $depth = 0 }) => $depth * 12}px;
  border-radius: 12px;
  border: 1px solid
    ${({ $active }) =>
      $active ? 'rgba(29, 78, 216, 0.34)' : 'rgba(148, 163, 184, 0.18)'};
  background: ${({ $active }) =>
    $active ? 'rgba(29, 78, 216, 0.07)' : '#ffffff'};
  cursor: pointer;
`;

const TinyMetaStyled = styled.div`
  color: ${({ theme }) => theme.colorTextSecondary};
  font-size: 12px;
`;

/**
 * Descriptive helper paragraph shown throughout the CMS composer.
 * Under UI_CLEAN_MODE these first-time hints are hidden so the admin
 * surface reads like a flat utilitarian editor; power users recover
 * the hints via the (i) tooltip Week 3 plan step. Suppressing the
 * wrapper removes ~17 paragraphs on the Studio tab alone.
 */
const TinyMeta: typeof TinyMetaStyled = (({ children, ...rest }: any) => {
  if (isFeatureEnabled(FeatureFlag.UiCleanMode)) {
    return null;
  }
  return <TinyMetaStyled {...rest}>{children}</TinyMetaStyled>;
}) as any;

const FieldLabel = styled.div`
  margin-bottom: 6px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: ${({ theme }) => theme.colorTextLabel};
`;

const FieldBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const FieldGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;

  @media (max-width: 640px) {
    grid-template-columns: 1fr;
  }
`;

const PreviewTitle = styled.h3`
  margin: 0 0 8px;
  font-size: 18px;
  letter-spacing: -0.02em;
`;

const RevisionList = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 16px;
`;

const RevisionCard = styled.div`
  padding: 16px;
  border-radius: 16px;
  background: #ffffff;
  border: 1px solid rgba(148, 163, 184, 0.22);
`;

const PagesToolbar = styled.div`
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
`;

const PagesToolbarFilters = styled.div`
  display: grid;
  grid-template-columns: minmax(220px, 1.3fr) repeat(2, minmax(160px, 0.8fr));
  gap: 12px;
  flex: 1;

  @media (max-width: 980px) {
    grid-template-columns: 1fr;
    width: 100%;
  }
`;

const PagesGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 16px;
`;

const PageCard = styled.div<{ $active?: boolean }>`
  width: 100%;
  text-align: left;
  padding: 18px;
  border-radius: 16px;
  border: 1px solid
    ${({ $active }) =>
      $active ? 'rgba(15, 118, 110, 0.34)' : 'rgba(148, 163, 184, 0.22)'};
  background: ${({ $active }) => ($active ? '#f0fdfa' : '#ffffff')};
  cursor: pointer;
`;

const PageCardMeta = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const PageCardActions = styled.div`
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 14px;
`;

const DesignLayout = styled.div`
  display: grid;
  grid-template-columns: minmax(280px, 0.9fr) minmax(0, 1.1fr);
  gap: 16px;

  @media (max-width: 1180px) {
    grid-template-columns: 1fr;
  }
`;

const DesignCard = styled.div<{ $active?: boolean }>`
  width: 100%;
  text-align: left;
  padding: 16px;
  border-radius: 16px;
  border: 1px solid
    ${({ $active }) =>
      $active ? 'rgba(15, 118, 110, 0.34)' : 'rgba(148, 163, 184, 0.22)'};
  background: ${({ $active }) =>
    $active ? 'rgba(15, 118, 110, 0.08)' : '#ffffff'};
  cursor: pointer;
`;

const TokenPreview = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 12px;
`;

const TokenSwatch = styled.div`
  padding: 14px;
  border-radius: 16px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  background: #f8fafc;
`;

const bootstrapData = getBootstrapData();

const buildCmsSearch = ({
  pageSlug,
  tab,
}: {
  pageSlug?: string | null;
  tab?: AdminTab | null;
}) => {
  const params = new URLSearchParams();
  if (pageSlug) {
    params.set(PAGE_QUERY_PARAM, pageSlug);
  }
  if (tab) {
    params.set(TAB_QUERY_PARAM, tab);
  }
  const query = params.toString();
  return query ? `?${query}` : '';
};

const readPageSlug = (search: string) =>
  new URLSearchParams(search).get(PAGE_QUERY_PARAM);

const readAdminTab = (search: string): AdminTab => {
  const value = new URLSearchParams(search).get(TAB_QUERY_PARAM);
  if (
    value === 'pages' ||
    value === 'studio' ||
    value === 'media' ||
    value === 'menus' ||
    value === 'portal' ||
    value === 'themes' ||
    value === 'templates' ||
    value === 'styles'
  ) {
    return value;
  }
  return 'overview';
};

const defaultMenuItem = (): PortalNavigationItem => ({
  id: `tmp-${Math.random().toString(36).slice(2)}`,
  label: 'New Item',
  item_type: 'page',
  path: '',
  display_order: 0,
  is_visible: true,
  visibility: 'public',
  settings: {},
  children: [],
});

const defaultMenu = (location: 'header' | 'footer'): PortalNavigationMenu => ({
  id: Number(`0${Math.floor(Math.random() * 100000)}`),
  slug: `${location}-${Math.random().toString(36).slice(2, 8)}`,
  title: location === 'header' ? 'Header Menu' : 'Footer Menu',
  description: '',
  location,
  visibility: 'public',
  display_order: 0,
  settings: {},
  items: [],
});

const defaultThemeDraft = (): PortalTheme => ({
  id: 0,
  slug: '',
  title: t('New Theme'),
  description: '',
  status: 'draft',
  is_active: false,
  is_default: false,
  preview_image_url: '',
  style_bundle_id: null,
  tokens: {},
  settings: {},
  style_bundle: null,
});

const defaultTemplateDraft = (): PortalTemplate => ({
  id: 0,
  slug: '',
  title: t('New Template'),
  description: '',
  status: 'draft',
  is_active: false,
  is_default: false,
  theme_id: null,
  style_bundle_id: null,
  structure: {},
  settings: {},
  theme: null,
  style_bundle: null,
});

const defaultStyleBundleDraft = (): PortalStyleBundle => ({
  id: 0,
  slug: '',
  title: t('New Style Bundle'),
  description: '',
  status: 'draft',
  is_active: false,
  variables: {},
  settings: {},
  css_text: '',
});

function stringifyJson(value: Record<string, any> | undefined | null) {
  return JSON.stringify(value || {}, null, 2);
}

function parseJsonInput(
  rawValue: string,
  fieldLabel: string,
): Record<string, any> {
  if (!rawValue.trim()) {
    return {};
  }
  try {
    const parsed = JSON.parse(rawValue);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, any>;
    }
  } catch (error) {
    throw new Error(t('%s must be valid JSON.', fieldLabel));
  }
  throw new Error(t('%s must be a JSON object.', fieldLabel));
}

async function resolveApiErrorMessage(
  caughtError: unknown,
  fallbackMessage: string,
) {
  if (
    caughtError instanceof Error &&
    caughtError.message &&
    !/^Request failed with status \d+/i.test(caughtError.message)
  ) {
    return caughtError.message;
  }
  try {
    const parsed = (await getClientErrorObject(
      caughtError as Parameters<typeof getClientErrorObject>[0],
    )) as {
      error?: string;
      message?: string;
    };
    return (
      parsed.error ||
      parsed.message ||
      (caughtError instanceof Error ? caughtError.message : fallbackMessage)
    );
  } catch {
    return caughtError instanceof Error && caughtError.message
      ? caughtError.message
      : fallbackMessage;
  }
}

function updateItemAtPath(
  items: PortalNavigationItem[],
  path: number[],
  updater: (item: PortalNavigationItem) => PortalNavigationItem,
): PortalNavigationItem[] {
  if (!path.length) {
    return items;
  }
  const [head, ...tail] = path;
  return items.map((item, index) => {
    if (index !== head) {
      return item;
    }
    if (!tail.length) {
      return updater(item);
    }
    return {
      ...item,
      children: updateItemAtPath(item.children || [], tail, updater),
    };
  });
}

function removeItemAtPath(
  items: PortalNavigationItem[],
  path: number[],
): PortalNavigationItem[] {
  if (!path.length) {
    return items;
  }
  const [head, ...tail] = path;
  if (!tail.length) {
    return items.filter((_, index) => index !== head);
  }
  return items.map((item, index) =>
    index === head
      ? {
          ...item,
          children: removeItemAtPath(item.children || [], tail),
        }
      : item,
  );
}

function serializeMenuItems(
  items: PortalNavigationItem[],
): Record<string, any>[] {
  return items.map((item, index) => ({
    id: typeof item.id === 'number' ? item.id : undefined,
    label: item.label,
    item_type: item.item_type,
    href: item.path || '',
    icon: item.icon || null,
    description: item.description || null,
    visibility: item.visibility || 'public',
    page_id: item.page_id || null,
    dashboard_id: item.dashboard_id || null,
    display_order: item.display_order ?? index,
    is_visible: item.is_visible !== false,
    open_in_new_tab: item.open_in_new_tab === true,
    settings: item.settings || {},
    children: serializeMenuItems(item.children || []),
  }));
}

function normalizePortalLayoutConfig(
  config?: Record<string, any> | null,
): Record<string, any> {
  const appearance =
    (config?.appearance as Record<string, any> | undefined) || {};
  const branding =
    (appearance.branding as Record<string, any> | undefined) || {};
  const typography =
    (appearance.typography as Record<string, any> | undefined) || {};
  const surfaces =
    (appearance.surfaces as Record<string, any> | undefined) || {};
  const links = (appearance.links as Record<string, any> | undefined) || {};

  return {
    ...(config || {}),
    authenticatedHomeDashboardId: config?.authenticatedHomeDashboardId || null,
    authenticatedHomeDashboardPath:
      config?.authenticatedHomeDashboardPath || '',
    authenticatedHomeMode: config?.authenticatedHomeMode || 'welcome',
    authenticatedHomeRoleDashboardPaths:
      config?.authenticatedHomeRoleDashboardPaths || {},
    accentColor: config?.accentColor || branding.accentColor || '',
    secondaryColor: config?.secondaryColor || branding.secondaryColor || '',
    surfaceColor: config?.surfaceColor || branding.surfaceColor || '',
    cardBackground: config?.cardBackground || branding.cardBackground || '',
    cardBorderColor: config?.cardBorderColor || branding.cardBorderColor || '',
    strongBorderColor:
      config?.strongBorderColor || branding.strongBorderColor || '',
    heroBackground: config?.heroBackground || branding.heroBackground || '',
    pageBackground: config?.pageBackground || branding.pageBackground || '',
    bodyFontFamily: config?.bodyFontFamily || typography.bodyFontFamily || '',
    headingFontFamily:
      config?.headingFontFamily || typography.headingFontFamily || '',
    baseFontSize: config?.baseFontSize || typography.baseFontSize || '',
    heroTitleSize: config?.heroTitleSize || typography.heroTitleSize || '',
    sectionTitleSize:
      config?.sectionTitleSize || typography.sectionTitleSize || '',
    cardTitleSize: config?.cardTitleSize || typography.cardTitleSize || '',
    radiusMd: config?.radiusMd || surfaces.radiusMd || '',
    radiusLg: config?.radiusLg || surfaces.radiusLg || '',
    blockGap: config?.blockGap || surfaces.blockGap || '',
    sectionGap: config?.sectionGap || surfaces.sectionGap || '',
    cardPadding: config?.cardPadding || surfaces.cardPadding || '',
    heroPadding: config?.heroPadding || surfaces.heroPadding || '',
    shadowCard: config?.shadowCard || surfaces.shadowCard || '',
    surfaceBackdropFilter:
      config?.surfaceBackdropFilter || surfaces.surfaceBackdropFilter || '',
    heroOverlayRgb: config?.heroOverlayRgb || surfaces.heroOverlayRgb || '',
    pageMaxWidth: config?.pageMaxWidth || surfaces.pageMaxWidth || '',
    linkDecoration: config?.linkDecoration || links.linkDecoration || '',
    linkHoverDecoration:
      config?.linkHoverDecoration || links.linkHoverDecoration || '',
    appearance,
  };
}

function buildPortalAppearanceConfig(layout: Record<string, any>) {
  return {
    branding: {
      accentColor: layout.accentColor || '',
      secondaryColor: layout.secondaryColor || '',
      surfaceColor: layout.surfaceColor || '',
      cardBackground: layout.cardBackground || '',
      cardBorderColor: layout.cardBorderColor || '',
      strongBorderColor: layout.strongBorderColor || '',
      heroBackground: layout.heroBackground || '',
      pageBackground: layout.pageBackground || '',
    },
    typography: {
      bodyFontFamily: layout.bodyFontFamily || '',
      headingFontFamily: layout.headingFontFamily || '',
      baseFontSize: layout.baseFontSize || '',
      heroTitleSize: layout.heroTitleSize || '',
      sectionTitleSize: layout.sectionTitleSize || '',
      cardTitleSize: layout.cardTitleSize || '',
    },
    surfaces: {
      radiusMd: layout.radiusMd || '',
      radiusLg: layout.radiusLg || '',
      blockGap: layout.blockGap || '',
      sectionGap: layout.sectionGap || '',
      cardPadding: layout.cardPadding || '',
      heroPadding: layout.heroPadding || '',
      shadowCard: layout.shadowCard || '',
      surfaceBackdropFilter: layout.surfaceBackdropFilter || '',
      heroOverlayRgb: layout.heroOverlayRgb || '',
      pageMaxWidth: Number(layout.pageMaxWidth) || 1280,
    },
    links: {
      linkDecoration: layout.linkDecoration || '',
      linkHoverDecoration: layout.linkHoverDecoration || '',
    },
  };
}

function appendChildAtPath(
  items: PortalNavigationItem[],
  path: number[],
): PortalNavigationItem[] {
  return updateItemAtPath(items, path, item => ({
    ...item,
    children: [...(item.children || []), defaultMenuItem()],
  }));
}

function renderDynamicPagesGuide() {
  return (
    <Collapse
      ghost
      size="small"
      items={[
        {
          key: 'guide',
          label: (
            <span style={{ fontWeight: 600, fontSize: 14 }}>
              {t('Dynamic Pages Guide')}
            </span>
          ),
          children: (
            <Stack>
              <TinyMeta>
                {t(
                  'Follow these steps in order. A page is visible to visitors only when its visibility is Public and it has been published.',
                )}
              </TinyMeta>
              <SectionList>
                <div>
                  <strong>{t('1. Create and save the page')}</strong>
                  <TinyMeta>
                    {t(
                      'Choose New Page, add a title, then Save Draft. Saving stores your work; it does not make the page public.',
                    )}
                  </TinyMeta>
                </div>
                <div>
                  <strong>{t('2. Set the page address (slug)')}</strong>
                  <TinyMeta>
                    {t(
                      'Use a short, unique slug such as malaria-trends: lowercase words joined with hyphens. The slug is only the last part of the address. A top-level page is /superset/public/malaria-trends/.',
                    )}
                  </TinyMeta>
                </div>
                <div>
                  <strong>{t('3. Choose visibility before publishing')}</strong>
                  <TinyMeta>
                    {t(
                      'In Page Studio → Config, set Visibility to Public for anyone to view, Authenticated for signed-in users, or leave it as Draft. Only Public pages can be the portal landing page.',
                    )}
                  </TinyMeta>
                </div>
                <div>
                  <strong>{t('4. Build, preview, and publish')}</strong>
                  <TinyMeta>
                    {t(
                      'Add and arrange content in Studio, then Preview to check it. Save your changes, choose Public visibility, and click Publish. A draft is not public until it is published.',
                    )}
                  </TinyMeta>
                </div>
                <div>
                  <strong>{t('5. Make it the landing page (optional)')}</strong>
                  <TinyMeta>
                    {t(
                      'From the Pages list, click Set as landing and confirm. This publishes an unpublished Public page and makes it the page visitors see at /superset/public/. It will not change an Authenticated page to Public for you.',
                    )}
                  </TinyMeta>
                </div>
                <div>
                  <strong>{t('6. Understand paths and navigation')}</strong>
                  <TinyMeta>
                    {t(
                      'A child page includes its parent slug in the URL: parent slug updates and changes the path too. Path Label is just the name shown in menus; it does not change the URL. Add the page to a Header or Footer menu if visitors should have a link to it.',
                    )}
                  </TinyMeta>
                </div>
                <TinyMeta>
                  {t(
                    'If a page is already published, unpublish it before changing its title, slug, parent, or visibility. Changing a slug changes the page URL, so update any menu links that use a custom URL.',
                  )}
                </TinyMeta>
              </SectionList>
            </Stack>
          ),
        },
      ]}
      style={{ background: '#fafafa', borderRadius: 8, marginBottom: 16 }}
    />
  );
}

export default function CMSAdminPage() {
  const history = useHistory();
  const location = useLocation();
  const requestedPageSlug = readPageSlug(location.search);
  const requestedTab = readAdminTab(location.search);
  const canViewCms = userHasPermission(
    bootstrapData.user || {},
    'CMS',
    'cms.pages.view',
  );
  const [messageApi, contextHolder] = message.useMessage();
  const [loading, setLoading] = useState(true);
  const [savingPage, setSavingPage] = useState(false);
  const [savingMenus, setSavingMenus] = useState(false);
  const [savingLayout, setSavingLayout] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<PortalAdminPayload | null>(null);
  const [draftPage, setDraftPage] = useState<PortalPage | null>(null);
  const [search, setSearch] = useState('');
  const [pagesSearch, setPagesSearch] = useState('');
  const [pagesStatusFilter, setPagesStatusFilter] = useState<
    'all' | 'published' | 'draft' | 'private' | 'archived'
  >('all');
  const [pagesSort, setPagesSort] = useState<
    'updated_desc' | 'updated_asc' | 'title_asc' | 'order_asc'
  >('updated_desc');
  const [menus, setMenus] = useState<{
    header: PortalNavigationMenu[];
    footer: PortalNavigationMenu[];
  }>({
    header: [],
    footer: [],
  });
  const [portalLayout, setPortalLayout] = useState<Record<string, any>>({});
  const [selectedThemeId, setSelectedThemeId] = useState<number | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | null>(
    null,
  );
  const [selectedStyleBundleId, setSelectedStyleBundleId] = useState<
    number | null
  >(null);
  const [themeDraft, setThemeDraft] = useState<PortalTheme | null>(null);
  const [templateDraft, setTemplateDraft] = useState<PortalTemplate | null>(
    null,
  );
  const [styleBundleDraft, setStyleBundleDraft] =
    useState<PortalStyleBundle | null>(null);
  const [themeTokensText, setThemeTokensText] = useState('{}');
  const [themeSettingsText, setThemeSettingsText] = useState('{}');
  const [templateStructureText, setTemplateStructureText] = useState('{}');
  const [templateSettingsText, setTemplateSettingsText] = useState('{}');
  const [styleVariablesText, setStyleVariablesText] = useState('{}');
  const [styleSettingsText, setStyleSettingsText] = useState('{}');
  const [styleCssText, setStyleCssText] = useState('');
  const [savingTheme, setSavingTheme] = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [savingStyleBundle, setSavingStyleBundle] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState(false);
  const isMountedRef = useRef(true);
  const bootstrapAbortControllerRef = useRef<AbortController | null>(null);
  const isCreatingNewPageRef = useRef(false);
  const [assetDraft, setAssetDraft] = useState<{
    file: File | null;
    title: string;
    description: string;
    visibility: 'private' | 'authenticated' | 'public';
    alt_text: string;
    caption: string;
  }>({
    file: null,
    title: '',
    description: '',
    visibility: 'public',
    alt_text: '',
    caption: '',
  });
  const authenticatedHomeDashboardOptions = useMemo(
    () =>
      (data?.dashboards || []).map(dashboard => ({
        value: dashboard.id,
        label: dashboard.dashboard_title,
      })),
    [data?.dashboards],
  );

  async function loadBootstrap(pageSlug = requestedPageSlug) {
    if (!canViewCms) {
      return null;
    }
    bootstrapAbortControllerRef.current?.abort();
    const controller = new AbortController();
    bootstrapAbortControllerRef.current = controller;
    if (isMountedRef.current) {
      setLoading(true);
      setError(null);
    }
    try {
      const endpoint = pageSlug
        ? `/api/v1/public_page/admin/bootstrap?page=${encodeURIComponent(pageSlug)}`
        : '/api/v1/public_page/admin/bootstrap';
      const response = await SupersetClient.get({
        endpoint,
        signal: controller.signal,
      });
      if (
        controller.signal.aborted ||
        bootstrapAbortControllerRef.current !== controller ||
        !isMountedRef.current
      ) {
        return null;
      }
      const payload = response.json?.result as PortalAdminPayload;
      setData(payload);
      setMenus(payload.menus);
      const nextLayout: Record<string, any> = normalizePortalLayoutConfig({
        title: payload.portal_layout.title,
        ...(payload.portal_layout.config || {}),
      });
      if (
        !nextLayout.authenticatedHomeDashboardId &&
        nextLayout.authenticatedHomeDashboardPath
      ) {
        const matchingDashboard = (payload.dashboards || []).find(
          (dashboard: any) =>
            dashboard.url === nextLayout.authenticatedHomeDashboardPath ||
            `/superset/dashboard/${dashboard.id}/` ===
              nextLayout.authenticatedHomeDashboardPath,
        );
        if (matchingDashboard) {
          nextLayout.authenticatedHomeDashboardId = matchingDashboard.id;
        }
      }
      setPortalLayout(nextLayout);
      setDraftPage(
        payload.current_page
          ? sanitizePageMediaReferences(
              createDraftPage(payload.current_page),
              payload.media_assets || [],
            )
          : null,
      );
      const nextTheme = payload.themes?.[0] || null;
      const nextTemplate = payload.templates?.[0] || null;
      const nextStyleBundle = payload.style_bundles?.[0] || null;
      setSelectedThemeId(nextTheme?.id || null);
      setSelectedTemplateId(nextTemplate?.id || null);
      setSelectedStyleBundleId(nextStyleBundle?.id || null);
      setThemeDraft(nextTheme ? { ...nextTheme } : null);
      setTemplateDraft(nextTemplate ? { ...nextTemplate } : null);
      setStyleBundleDraft(nextStyleBundle ? { ...nextStyleBundle } : null);
      setThemeTokensText(stringifyJson(nextTheme?.tokens));
      setThemeSettingsText(stringifyJson(nextTheme?.settings));
      setTemplateStructureText(stringifyJson(nextTemplate?.structure));
      setTemplateSettingsText(stringifyJson(nextTemplate?.settings));
      setStyleVariablesText(stringifyJson(nextStyleBundle?.variables));
      setStyleSettingsText(stringifyJson(nextStyleBundle?.settings));
      setStyleCssText(nextStyleBundle?.css_text || '');
      return payload;
    } catch (caughtError) {
      if (
        controller.signal.aborted ||
        bootstrapAbortControllerRef.current !== controller ||
        !isMountedRef.current
      ) {
        return null;
      }
      const messageText = await resolveApiErrorMessage(
        caughtError,
        t('Failed to load CMS Pages.'),
      );
      setError(messageText);
      return null;
    } finally {
      if (bootstrapAbortControllerRef.current === controller) {
        bootstrapAbortControllerRef.current = null;
      }
      if (!controller.signal.aborted && isMountedRef.current) {
        setLoading(false);
      }
    }
  }

  useEffect(
    () => () => {
      isMountedRef.current = false;
      bootstrapAbortControllerRef.current?.abort();
    },
    [],
  );

  useEffect(() => {
    // Skip bootstrap reload if we're creating a new page
    // This prevents the newly created draft from being overwritten
    if (isCreatingNewPageRef.current) {
      isCreatingNewPageRef.current = false;
      return;
    }
    loadBootstrap();
  }, [requestedPageSlug, canViewCms]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectedTheme = useMemo(
    () =>
      (data?.themes || []).find(theme => theme.id === selectedThemeId) || null,
    [data?.themes, selectedThemeId],
  );
  const selectedTemplate = useMemo(
    () =>
      (data?.templates || []).find(
        template => template.id === selectedTemplateId,
      ) || null,
    [data?.templates, selectedTemplateId],
  );
  const selectedStyleBundle = useMemo(
    () =>
      (data?.style_bundles || []).find(
        bundle => bundle.id === selectedStyleBundleId,
      ) || null,
    [data?.style_bundles, selectedStyleBundleId],
  );
  const filteredPages = useMemo(() => {
    const normalizedQuery = pagesSearch.trim().toLowerCase();
    const pages = [...(data?.pages || [])].filter(page => {
      const matchesQuery = normalizedQuery
        ? `${page.title} ${page.slug || ''} ${page.path || ''}`
            .toLowerCase()
            .includes(normalizedQuery)
        : true;
      const pageStatus =
        page.status === 'archived'
          ? 'archived'
          : page.visibility === 'authenticated'
            ? 'private'
            : page.is_published
              ? 'published'
              : 'draft';
      const matchesStatus =
        pagesStatusFilter === 'all' ? true : pageStatus === pagesStatusFilter;
      return matchesQuery && matchesStatus;
    });

    pages.sort((left, right) => {
      if (pagesSort === 'title_asc') {
        return left.title.localeCompare(right.title);
      }
      if (pagesSort === 'order_asc') {
        return (left.display_order || 0) - (right.display_order || 0);
      }
      const leftChanged = left.changed_on || '';
      const rightChanged = right.changed_on || '';
      if (pagesSort === 'updated_asc') {
        return leftChanged.localeCompare(rightChanged);
      }
      return rightChanged.localeCompare(leftChanged);
    });
    return pages;
  }, [data?.pages, pagesSearch, pagesStatusFilter, pagesSort]);

  useEffect(() => {
    if (!selectedTheme) {
      return;
    }
    setThemeDraft({ ...selectedTheme });
    setThemeTokensText(stringifyJson(selectedTheme.tokens));
    setThemeSettingsText(stringifyJson(selectedTheme.settings));
  }, [selectedTheme]);

  useEffect(() => {
    if (!selectedTemplate) {
      return;
    }
    setTemplateDraft({ ...selectedTemplate });
    setTemplateStructureText(stringifyJson(selectedTemplate.structure));
    setTemplateSettingsText(stringifyJson(selectedTemplate.settings));
  }, [selectedTemplate]);

  useEffect(() => {
    if (!selectedStyleBundle) {
      return;
    }
    setStyleBundleDraft({ ...selectedStyleBundle });
    setStyleVariablesText(stringifyJson(selectedStyleBundle.variables));
    setStyleSettingsText(stringifyJson(selectedStyleBundle.settings));
    setStyleCssText(selectedStyleBundle.css_text || '');
  }, [selectedStyleBundle]);

  function setQueryState(next: {
    pageSlug?: string | null;
    tab?: AdminTab | null;
  }) {
    history.push(`/superset/cms/${buildCmsSearch(next)}`);
  }

  function pageStateLabel(page: PortalPageSummary | PortalPage | null) {
    if (!page) {
      return t('Draft');
    }
    if (page.status === 'archived') {
      return t('Archived');
    }
    if (page.visibility === 'authenticated') {
      return page.is_published ? t('Private') : t('Private Draft');
    }
    return page.is_published ? t('Published') : t('Draft');
  }

  function pageStateColor(page: PortalPageSummary | PortalPage | null) {
    if (!page) {
      return 'default';
    }
    if (page.status === 'archived') {
      return 'default';
    }
    if (page.visibility === 'authenticated') {
      return 'blue';
    }
    return page.is_published ? 'green' : 'gold';
  }

  function openStudioPage(pageSlug?: string | null) {
    setQueryState({
      pageSlug,
      tab: 'studio',
    });
  }

  function previewPage(page: PortalPageSummary | PortalPage | null) {
    if (!page) {
      return;
    }
    if (page.slug && page.visibility === 'public' && page.is_published) {
      window.open(resolvePortalPagePath(page), '_blank', 'noopener');
      return;
    }
    openStudioPage(page.slug || null);
  }

  function loadNewPage() {
    // Mark that we're creating a new page so bootstrap doesn't overwrite it
    isCreatingNewPageRef.current = true;
    setDraftPage(
      createDraftPage({
        id: undefined,
        slug: '',
        title: t('New Page'),
        subtitle: '',
        description: '',
        excerpt: '',
        is_published: false,
        is_homepage: false,
        display_order: data?.pages.length || 0,
        parent_page_id: null,
        navigation_label: '',
        status: 'draft',
        visibility: 'draft',
        page_type: 'content',
        template_key:
          data?.templates.find(template => template.is_default)?.slug ||
          'default',
        theme_id: data?.themes.find(theme => theme.is_default)?.id || null,
        template_id:
          data?.templates.find(template => template.is_default)?.id || null,
        style_bundle_id: null,
        featured_image_asset_id: null,
        og_image_asset_id: null,
        settings: {},
        blocks: [],
        sections: [createEmptySection('hero'), createEmptySection('content')],
      } as PortalPage),
    );
    setQueryState({ pageSlug: null, tab: 'studio' });
  }

  async function savePage() {
    if (!draftPage) {
      return;
    }
    if (!draftPage.title.trim()) {
      messageApi.error(t('Page title is required.'));
      return;
    }
    setSavingPage(true);
    try {
      const response = await SupersetClient.post({
        endpoint: '/api/v1/public_page/admin/pages',
        jsonPayload: normalizeDraftPage(
          sanitizePageMediaReferences(draftPage, data?.media_assets || []),
        ),
      });
      const savedPage = response.json?.result as PortalPage;
      if (isMountedRef.current) {
        setDraftPage(createDraftPage(savedPage));
      }
      await loadBootstrap(savedPage.slug);
      if (isMountedRef.current) {
        setQueryState({ pageSlug: savedPage.slug || null, tab: 'studio' });
        messageApi.success(t('Page saved.'));
      }
    } catch (caughtError) {
      messageApi.error(
        await resolveApiErrorMessage(caughtError, t('Failed to save page.')),
      );
    } finally {
      if (isMountedRef.current) {
        setSavingPage(false);
      }
    }
  }

  async function duplicatePage() {
    if (!draftPage?.id) {
      return;
    }
    setSavingPage(true);
    try {
      const response = await SupersetClient.post({
        endpoint: `/api/v1/public_page/admin/pages/${draftPage.id}/duplicate`,
      });
      const duplicatedPage = response.json?.result as PortalPage;
      await loadBootstrap(duplicatedPage.slug);
      if (isMountedRef.current) {
        setQueryState({
          pageSlug: duplicatedPage.slug || null,
          tab: 'studio',
        });
        messageApi.success(t('Page duplicated.'));
      }
    } catch (caughtError) {
      messageApi.error(
        caughtError instanceof Error
          ? caughtError.message
          : t('Failed to duplicate page.'),
      );
    } finally {
      setSavingPage(false);
    }
  }

  async function togglePublish(isPublished: boolean) {
    if (!draftPage?.id) {
      return;
    }
    setSavingPage(true);
    try {
      const response = await SupersetClient.post({
        endpoint: `/api/v1/public_page/admin/pages/${draftPage.id}/publish`,
        jsonPayload: buildPublishPagePayload(
          sanitizePageMediaReferences(draftPage!, data?.media_assets || []),
          isPublished,
        ),
      });
      const savedPage = response.json?.result as PortalPage;
      await loadBootstrap(savedPage.slug);
      if (isMountedRef.current) {
        setQueryState({ pageSlug: savedPage.slug || null, tab: 'studio' });
        messageApi.success(
          isPublished ? t('Page published.') : t('Page unpublished.'),
        );
      }
    } catch (caughtError) {
      messageApi.error(
        caughtError instanceof Error
          ? caughtError.message
          : t('Failed to update publish state.'),
      );
    } finally {
      setSavingPage(false);
    }
  }

  /**
   * Make `page` the portal's landing page.
   *
   * The backend only keeps `is_homepage` on a page that is both published and
   * publicly visible (`_page_is_publicly_viewable`), and it clears the flag
   * from whichever page held it before — so there is nothing to unset first.
   * Publishing here is therefore part of the operation, not a side effect, and
   * the confirmation says so.
   *
   * The publish endpoint merges the request body onto the page's own
   * serialized state, so this minimal payload cannot disturb the page content.
   */
  async function setLandingPage(page: PortalPageSummary) {
    if (!page.id) {
      return;
    }
    setSavingPage(true);
    try {
      const response = await SupersetClient.post({
        endpoint: `/api/v1/public_page/admin/pages/${page.id}/publish`,
        jsonPayload: {
          ...buildPublishStatePayload(page, true),
          is_homepage: true,
        },
      });
      const savedPage = response.json?.result as PortalPage;
      await loadBootstrap();
      if (isMountedRef.current) {
        messageApi.success(
          t('“%s” is now the landing page.', savedPage.title || page.title),
        );
      }
    } catch (caughtError) {
      messageApi.error(
        caughtError instanceof Error
          ? caughtError.message
          : t('Failed to set the landing page.'),
      );
    } finally {
      setSavingPage(false);
    }
  }

  async function archivePage() {
    if (!draftPage?.id) {
      return;
    }
    setSavingPage(true);
    try {
      const response = await SupersetClient.post({
        endpoint: `/api/v1/public_page/admin/pages/${draftPage.id}/archive`,
      });
      const archivedPage = response.json?.result as PortalPage;
      await loadBootstrap(archivedPage.slug);
      if (isMountedRef.current) {
        setQueryState({ pageSlug: archivedPage.slug || null, tab: 'studio' });
        messageApi.success(t('Page archived.'));
      }
    } catch (caughtError) {
      messageApi.error(
        caughtError instanceof Error
          ? caughtError.message
          : t('Failed to archive page.'),
      );
    } finally {
      setSavingPage(false);
    }
  }

  async function deletePage(pageId: number, pageSlug?: string | null) {
    setSavingPage(true);
    try {
      await SupersetClient.delete({
        endpoint: `/api/v1/public_page/admin/pages/${pageId}`,
      });
      const fallbackSlug =
        draftPage?.id === pageId ? null : draftPage?.slug || undefined;
      await loadBootstrap(fallbackSlug);
      if (isMountedRef.current) {
        if (draftPage?.id === pageId || pageSlug === requestedPageSlug) {
          setQueryState({ pageSlug: null, tab: 'pages' });
        }
        messageApi.success(t('Page deleted.'));
      }
    } catch (caughtError) {
      messageApi.error(
        caughtError instanceof Error
          ? caughtError.message
          : t('Failed to delete page.'),
      );
    } finally {
      setSavingPage(false);
    }
  }

  async function uploadAsset() {
    if (!assetDraft.file) {
      messageApi.error(t('Choose a file to upload.'));
      return;
    }
    setUploadingAsset(true);
    try {
      const csrfToken = await SupersetClient.getCSRFToken();
      const formData = new FormData();
      formData.append('file', assetDraft.file);
      formData.append('title', assetDraft.title || assetDraft.file.name);
      formData.append('description', assetDraft.description);
      formData.append('visibility', assetDraft.visibility);
      formData.append('alt_text', assetDraft.alt_text);
      formData.append('caption', assetDraft.caption);
      if (assetDraft.visibility === 'public') {
        formData.append('is_public', 'true');
      }
      const response = await fetch('/api/v1/public_page/admin/assets', {
        method: 'POST',
        credentials: 'same-origin',
        headers: csrfToken ? { 'X-CSRFToken': csrfToken } : undefined,
        body: formData,
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json?.message || t('Failed to upload asset.'));
      }
      const uploadedAsset = json?.result as PortalMediaAsset | undefined;
      setAssetDraft({
        file: null,
        title: '',
        description: '',
        visibility: 'public',
        alt_text: '',
        caption: '',
      });
      await loadBootstrap(draftPage?.slug);
      if (uploadedAsset?.asset_type === 'image') {
        setDraftPage(previous =>
          previous && !previous.featured_image_asset_id
            ? {
                ...previous,
                featured_image_asset_id: uploadedAsset.id,
                featured_image_asset: uploadedAsset,
              }
            : previous,
        );
      }
      messageApi.success(t('Asset uploaded.'));
    } catch (caughtError) {
      messageApi.error(
        caughtError instanceof Error
          ? caughtError.message
          : t('Failed to upload asset.'),
      );
    } finally {
      setUploadingAsset(false);
    }
  }

  async function archiveAsset(assetId: number) {
    try {
      await SupersetClient.delete({
        endpoint: `/api/v1/public_page/admin/assets/${assetId}`,
      });
      await loadBootstrap(draftPage?.slug);
      messageApi.success(t('Asset archived.'));
    } catch (caughtError) {
      messageApi.error(
        caughtError instanceof Error
          ? caughtError.message
          : t('Failed to archive asset.'),
      );
    }
  }

  function updateMenu(
    location: 'header' | 'footer',
    menuIndex: number,
    patch: Partial<PortalNavigationMenu>,
  ) {
    setMenus(previous => ({
      ...previous,
      [location]: previous[location].map((menu, index) =>
        index === menuIndex ? { ...menu, ...patch } : menu,
      ),
    }));
  }

  function updateMenuItems(
    location: 'header' | 'footer',
    menuIndex: number,
    items: PortalNavigationItem[],
  ) {
    updateMenu(location, menuIndex, { items });
  }

  function saveMenuConfiguration() {
    setSavingMenus(true);
    SupersetClient.post({
      endpoint: '/api/v1/public_page/admin/menus',
      jsonPayload: {
        menus: [...menus.header, ...menus.footer].map((menu, index) => ({
          id: menu.id,
          slug: menu.slug,
          title: menu.title,
          description: menu.description || '',
          location: menu.location,
          visibility: menu.visibility || 'public',
          display_order: menu.display_order ?? index,
          is_enabled: menu.is_enabled !== false,
          settings: menu.settings || {},
          items: serializeMenuItems(menu.items || []),
        })),
      },
    })
      .then(async () => {
        await loadBootstrap(draftPage?.slug);
        messageApi.success(t('Menus saved.'));
      })
      .catch(caughtError =>
        messageApi.error(
          caughtError instanceof Error
            ? caughtError.message
            : t('Failed to save menus.'),
        ),
      )
      .finally(() => setSavingMenus(false));
  }

  function savePortalLayout() {
    setSavingLayout(true);
    const selectedHomeDashboard =
      (data?.dashboards || []).find(
        dashboard =>
          dashboard.id === Number(portalLayout.authenticatedHomeDashboardId),
      ) || null;
    SupersetClient.post({
      endpoint: '/api/v1/public_page/admin/layout',
      jsonPayload: {
        title: portalLayout.title || t('Public Portal'),
        config: {
          ...portalLayout,
          portalTitle: portalLayout.portalTitle || '',
          portalSubtitle: portalLayout.portalSubtitle || '',
          welcomeBadge: portalLayout.welcomeBadge || '',
          accentColor: portalLayout.accentColor || '',
          secondaryColor: portalLayout.secondaryColor || '',
          surfaceColor: portalLayout.surfaceColor || '',
          cardBackground: portalLayout.cardBackground || '',
          cardBorderColor: portalLayout.cardBorderColor || '',
          strongBorderColor: portalLayout.strongBorderColor || '',
          heroBackground: portalLayout.heroBackground || '',
          pageBackground: portalLayout.pageBackground || '',
          radiusMd: portalLayout.radiusMd || '',
          radiusLg: portalLayout.radiusLg || '',
          blockGap: portalLayout.blockGap || '',
          sectionGap: portalLayout.sectionGap || '',
          cardPadding: portalLayout.cardPadding || '',
          heroPadding: portalLayout.heroPadding || '',
          shadowCard: portalLayout.shadowCard || '',
          surfaceBackdropFilter: portalLayout.surfaceBackdropFilter || '',
          heroOverlayRgb: portalLayout.heroOverlayRgb || '',
          customCss: portalLayout.customCss || '',
          pageMaxWidth: Number(portalLayout.pageMaxWidth) || 1280,
          bodyFontFamily: portalLayout.bodyFontFamily || '',
          headingFontFamily: portalLayout.headingFontFamily || '',
          baseFontSize: portalLayout.baseFontSize || '',
          heroTitleSize: portalLayout.heroTitleSize || '',
          sectionTitleSize: portalLayout.sectionTitleSize || '',
          cardTitleSize: portalLayout.cardTitleSize || '',
          linkDecoration: portalLayout.linkDecoration || '',
          linkHoverDecoration: portalLayout.linkHoverDecoration || '',
          appearance: buildPortalAppearanceConfig(portalLayout),
          showThemeToggle: portalLayout.showThemeToggle !== false,
          lightModeLabel: portalLayout.lightModeLabel || '',
          darkModeLabel: portalLayout.darkModeLabel || '',
          loginButtonText: portalLayout.loginButtonText || '',
          loginButtonUrl: portalLayout.loginButtonUrl || '',
          footerText: portalLayout.footerText || '',
          emptyPageMessage: portalLayout.emptyPageMessage || '',
          noPublicPageMessage: portalLayout.noPublicPageMessage || '',
          dashboardBadgeLabel: portalLayout.dashboardBadgeLabel || '',
          dashboardEmbedSubtitle: portalLayout.dashboardEmbedSubtitle || '',
          dashboardEmbedIntro: portalLayout.dashboardEmbedIntro || '',
          dashboardBackLabel: portalLayout.dashboardBackLabel || '',
          dashboardLoadingLabel: portalLayout.dashboardLoadingLabel || '',
          authenticatedHomeMode:
            portalLayout.authenticatedHomeMode || 'welcome',
          authenticatedHomeDashboardId:
            Number(portalLayout.authenticatedHomeDashboardId) || null,
          authenticatedHomeDashboardPath: selectedHomeDashboard?.url || '',
          authenticatedHomeRoleDashboardPaths:
            portalLayout.authenticatedHomeRoleDashboardPaths || {},
        },
      },
    })
      .then(async () => {
        await loadBootstrap(draftPage?.slug);
        messageApi.success(t('Portal layout saved.'));
      })
      .catch(caughtError =>
        messageApi.error(
          caughtError instanceof Error
            ? caughtError.message
            : t('Failed to save portal layout.'),
        ),
      )
      .finally(() => setSavingLayout(false));
  }

  function renderMenuItems(
    location: 'header' | 'footer',
    menuIndex: number,
    rootItems: PortalNavigationItem[],
    items: PortalNavigationItem[] = rootItems,
    parentPath: number[] = [],
  ): JSX.Element[] {
    return items.map((item, itemIndex) => {
      const path = [...parentPath, itemIndex];
      return (
        <Stack key={`${location}-${menuIndex}-${path.join('-')}`}>
          <ComponentCard
            as="div"
            $depth={parentPath.length}
            style={{ cursor: 'default' }}
          >
            <FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Label')}</FieldLabel>
                <Input
                  value={item.label}
                  onChange={event =>
                    updateMenuItems(
                      location,
                      menuIndex,
                      updateItemAtPath(rootItems, path, current => ({
                        ...current,
                        label: event.target.value,
                      })),
                    )
                  }
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('Type')}</FieldLabel>
                <Select
                  value={item.item_type}
                  onChange={value =>
                    updateMenuItems(
                      location,
                      menuIndex,
                      updateItemAtPath(rootItems, path, current => ({
                        ...current,
                        item_type: value,
                      })),
                    )
                  }
                  options={[
                    { value: 'page', label: t('Page') },
                    { value: 'page_collection', label: t('Page Collection') },
                    { value: 'dashboard', label: t('Dashboard') },
                    {
                      value: 'dashboard_collection',
                      label: t('Dashboard Collection'),
                    },
                    { value: 'external', label: t('External Link') },
                  ]}
                />
              </FieldBlock>
            </FieldGrid>
            <FieldGrid style={{ marginTop: 12 }}>
              <FieldBlock>
                <FieldLabel>{t('Page')}</FieldLabel>
                <Select
                  allowClear
                  value={item.page_id || undefined}
                  options={(data?.pages || []).map(page => ({
                    value: page.id,
                    label: page.title,
                  }))}
                  onChange={value =>
                    updateMenuItems(
                      location,
                      menuIndex,
                      updateItemAtPath(rootItems, path, current => ({
                        ...current,
                        page_id: value || null,
                      })),
                    )
                  }
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('Dashboard')}</FieldLabel>
                <Select
                  allowClear
                  value={item.dashboard_id || undefined}
                  options={(data?.dashboards || []).map(dashboard => ({
                    value: dashboard.id,
                    label: dashboard.dashboard_title,
                  }))}
                  onChange={value =>
                    updateMenuItems(
                      location,
                      menuIndex,
                      updateItemAtPath(rootItems, path, current => ({
                        ...current,
                        dashboard_id: value || null,
                      })),
                    )
                  }
                />
              </FieldBlock>
            </FieldGrid>
            <FieldGrid style={{ marginTop: 12 }}>
              <FieldBlock>
                <FieldLabel>{t('URL')}</FieldLabel>
                <Input
                  value={item.path || ''}
                  onChange={event =>
                    updateMenuItems(
                      location,
                      menuIndex,
                      updateItemAtPath(rootItems, path, current => ({
                        ...current,
                        path: event.target.value,
                      })),
                    )
                  }
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('Visibility')}</FieldLabel>
                <Select
                  value={item.visibility || 'public'}
                  onChange={value =>
                    updateMenuItems(
                      location,
                      menuIndex,
                      updateItemAtPath(rootItems, path, current => ({
                        ...current,
                        visibility: value,
                      })),
                    )
                  }
                  options={[
                    { value: 'public', label: t('Public') },
                    { value: 'authenticated', label: t('Authenticated') },
                    { value: 'draft', label: t('Draft') },
                  ]}
                />
              </FieldBlock>
            </FieldGrid>
            <Space style={{ marginTop: 12 }}>
              <Button
                size="small"
                onClick={() =>
                  updateMenuItems(
                    location,
                    menuIndex,
                    appendChildAtPath(rootItems, path),
                  )
                }
              >
                {t('Add Child')}
              </Button>
              <Button
                size="small"
                danger
                onClick={() =>
                  updateMenuItems(
                    location,
                    menuIndex,
                    removeItemAtPath(rootItems, path),
                  )
                }
              >
                {t('Remove')}
              </Button>
            </Space>
          </ComponentCard>
          {(item.children || []).length
            ? renderMenuItems(
                location,
                menuIndex,
                rootItems,
                item.children || [],
                path,
              )
            : null}
        </Stack>
      );
    });
  }

  function startNewTheme() {
    setSelectedThemeId(null);
    const nextDraft = defaultThemeDraft();
    setThemeDraft(nextDraft);
    setThemeTokensText(stringifyJson(nextDraft.tokens));
    setThemeSettingsText(stringifyJson(nextDraft.settings));
  }

  function startNewTemplate() {
    setSelectedTemplateId(null);
    const nextDraft = defaultTemplateDraft();
    setTemplateDraft(nextDraft);
    setTemplateStructureText(stringifyJson(nextDraft.structure));
    setTemplateSettingsText(stringifyJson(nextDraft.settings));
  }

  function startNewStyleBundle() {
    setSelectedStyleBundleId(null);
    const nextDraft = defaultStyleBundleDraft();
    setStyleBundleDraft(nextDraft);
    setStyleVariablesText(stringifyJson(nextDraft.variables));
    setStyleSettingsText(stringifyJson(nextDraft.settings));
    setStyleCssText(nextDraft.css_text || '');
  }

  async function saveThemeDefinition() {
    if (!themeDraft?.title.trim()) {
      messageApi.error(t('Theme title is required.'));
      return;
    }
    setSavingTheme(true);
    try {
      const response = await SupersetClient.post({
        endpoint: '/api/v1/public_page/admin/themes',
        jsonPayload: {
          id: themeDraft.id || undefined,
          slug: themeDraft.slug || undefined,
          title: themeDraft.title,
          description: themeDraft.description || '',
          status: themeDraft.status || 'draft',
          is_active: themeDraft.is_active !== false,
          is_default: themeDraft.is_default === true,
          preview_image_url: themeDraft.preview_image_url || '',
          style_bundle_id: themeDraft.style_bundle_id || null,
          tokens: parseJsonInput(themeTokensText, t('Theme tokens')),
          settings: parseJsonInput(themeSettingsText, t('Theme settings')),
        },
      });
      const savedTheme = response.json?.result as PortalTheme;
      await loadBootstrap(draftPage?.slug);
      setSelectedThemeId(savedTheme.id);
      messageApi.success(t('Theme saved.'));
    } catch (caughtError) {
      messageApi.error(
        caughtError instanceof Error
          ? caughtError.message
          : t('Failed to save theme.'),
      );
    } finally {
      setSavingTheme(false);
    }
  }

  async function duplicateThemeDefinition() {
    if (!selectedThemeId) {
      return;
    }
    setSavingTheme(true);
    try {
      const response = await SupersetClient.post({
        endpoint: `/api/v1/public_page/admin/themes/${selectedThemeId}/duplicate`,
      });
      const clonedTheme = response.json?.result as PortalTheme;
      await loadBootstrap(draftPage?.slug);
      setSelectedThemeId(clonedTheme.id);
      messageApi.success(t('Theme duplicated.'));
    } catch (caughtError) {
      messageApi.error(
        caughtError instanceof Error
          ? caughtError.message
          : t('Failed to duplicate theme.'),
      );
    } finally {
      setSavingTheme(false);
    }
  }

  async function activateThemeDefinition() {
    if (!selectedThemeId) {
      return;
    }
    setSavingTheme(true);
    try {
      await SupersetClient.post({
        endpoint: `/api/v1/public_page/admin/themes/${selectedThemeId}/activate`,
        jsonPayload: { is_default: themeDraft?.is_default !== false },
      });
      await loadBootstrap(draftPage?.slug);
      setSelectedThemeId(selectedThemeId);
      messageApi.success(t('Theme activated.'));
    } catch (caughtError) {
      messageApi.error(
        caughtError instanceof Error
          ? caughtError.message
          : t('Failed to activate theme.'),
      );
    } finally {
      setSavingTheme(false);
    }
  }

  async function archiveThemeDefinition() {
    if (!selectedThemeId) {
      return;
    }
    setSavingTheme(true);
    try {
      await SupersetClient.post({
        endpoint: `/api/v1/public_page/admin/themes/${selectedThemeId}/archive`,
      });
      await loadBootstrap(draftPage?.slug);
      messageApi.success(t('Theme archived.'));
    } catch (caughtError) {
      messageApi.error(
        caughtError instanceof Error
          ? caughtError.message
          : t('Failed to archive theme.'),
      );
    } finally {
      setSavingTheme(false);
    }
  }

  async function saveTemplateDefinition() {
    if (!templateDraft?.title.trim()) {
      messageApi.error(t('Template title is required.'));
      return;
    }
    setSavingTemplate(true);
    try {
      const response = await SupersetClient.post({
        endpoint: '/api/v1/public_page/admin/templates',
        jsonPayload: {
          id: templateDraft.id || undefined,
          slug: templateDraft.slug || undefined,
          title: templateDraft.title,
          description: templateDraft.description || '',
          status: templateDraft.status || 'draft',
          is_active: templateDraft.is_active !== false,
          is_default: templateDraft.is_default === true,
          theme_id: templateDraft.theme_id || null,
          style_bundle_id: templateDraft.style_bundle_id || null,
          structure: parseJsonInput(
            templateStructureText,
            t('Template structure'),
          ),
          settings: parseJsonInput(
            templateSettingsText,
            t('Template settings'),
          ),
        },
      });
      const savedTemplate = response.json?.result as PortalTemplate;
      await loadBootstrap(draftPage?.slug);
      setSelectedTemplateId(savedTemplate.id);
      messageApi.success(t('Template saved.'));
    } catch (caughtError) {
      messageApi.error(
        caughtError instanceof Error
          ? caughtError.message
          : t('Failed to save template.'),
      );
    } finally {
      setSavingTemplate(false);
    }
  }

  async function duplicateTemplateDefinition() {
    if (!selectedTemplateId) {
      return;
    }
    setSavingTemplate(true);
    try {
      const response = await SupersetClient.post({
        endpoint: `/api/v1/public_page/admin/templates/${selectedTemplateId}/duplicate`,
      });
      const clonedTemplate = response.json?.result as PortalTemplate;
      await loadBootstrap(draftPage?.slug);
      setSelectedTemplateId(clonedTemplate.id);
      messageApi.success(t('Template duplicated.'));
    } catch (caughtError) {
      messageApi.error(
        caughtError instanceof Error
          ? caughtError.message
          : t('Failed to duplicate template.'),
      );
    } finally {
      setSavingTemplate(false);
    }
  }

  async function activateTemplateDefinition() {
    if (!selectedTemplateId) {
      return;
    }
    setSavingTemplate(true);
    try {
      await SupersetClient.post({
        endpoint: `/api/v1/public_page/admin/templates/${selectedTemplateId}/activate`,
        jsonPayload: { is_default: templateDraft?.is_default !== false },
      });
      await loadBootstrap(draftPage?.slug);
      setSelectedTemplateId(selectedTemplateId);
      messageApi.success(t('Template activated.'));
    } catch (caughtError) {
      messageApi.error(
        caughtError instanceof Error
          ? caughtError.message
          : t('Failed to activate template.'),
      );
    } finally {
      setSavingTemplate(false);
    }
  }

  async function archiveTemplateDefinition() {
    if (!selectedTemplateId) {
      return;
    }
    setSavingTemplate(true);
    try {
      await SupersetClient.post({
        endpoint: `/api/v1/public_page/admin/templates/${selectedTemplateId}/archive`,
      });
      await loadBootstrap(draftPage?.slug);
      messageApi.success(t('Template archived.'));
    } catch (caughtError) {
      messageApi.error(
        caughtError instanceof Error
          ? caughtError.message
          : t('Failed to archive template.'),
      );
    } finally {
      setSavingTemplate(false);
    }
  }

  async function saveStyleBundleDefinition() {
    if (!styleBundleDraft?.title.trim()) {
      messageApi.error(t('Style bundle title is required.'));
      return;
    }
    setSavingStyleBundle(true);
    try {
      const response = await SupersetClient.post({
        endpoint: '/api/v1/public_page/admin/styles',
        jsonPayload: {
          id: styleBundleDraft.id || undefined,
          slug: styleBundleDraft.slug || undefined,
          title: styleBundleDraft.title,
          description: styleBundleDraft.description || '',
          status: styleBundleDraft.status || 'draft',
          is_active: styleBundleDraft.is_active !== false,
          variables: parseJsonInput(styleVariablesText, t('Style variables')),
          settings: parseJsonInput(styleSettingsText, t('Style settings')),
          css_text: styleCssText,
        },
      });
      const savedStyleBundle = response.json?.result as PortalStyleBundle;
      await loadBootstrap(draftPage?.slug);
      setSelectedStyleBundleId(savedStyleBundle.id);
      messageApi.success(t('Style bundle saved.'));
    } catch (caughtError) {
      messageApi.error(
        caughtError instanceof Error
          ? caughtError.message
          : t('Failed to save style bundle.'),
      );
    } finally {
      setSavingStyleBundle(false);
    }
  }

  async function duplicateStyleBundleDefinition() {
    if (!selectedStyleBundleId) {
      return;
    }
    setSavingStyleBundle(true);
    try {
      const response = await SupersetClient.post({
        endpoint: `/api/v1/public_page/admin/styles/${selectedStyleBundleId}/duplicate`,
      });
      const clonedStyleBundle = response.json?.result as PortalStyleBundle;
      await loadBootstrap(draftPage?.slug);
      setSelectedStyleBundleId(clonedStyleBundle.id);
      messageApi.success(t('Style bundle duplicated.'));
    } catch (caughtError) {
      messageApi.error(
        caughtError instanceof Error
          ? caughtError.message
          : t('Failed to duplicate style bundle.'),
      );
    } finally {
      setSavingStyleBundle(false);
    }
  }

  async function activateStyleBundleDefinition() {
    if (!selectedStyleBundleId) {
      return;
    }
    setSavingStyleBundle(true);
    try {
      await SupersetClient.post({
        endpoint: `/api/v1/public_page/admin/styles/${selectedStyleBundleId}/activate`,
      });
      await loadBootstrap(draftPage?.slug);
      setSelectedStyleBundleId(selectedStyleBundleId);
      messageApi.success(t('Style bundle activated.'));
    } catch (caughtError) {
      messageApi.error(
        caughtError instanceof Error
          ? caughtError.message
          : t('Failed to activate style bundle.'),
      );
    } finally {
      setSavingStyleBundle(false);
    }
  }

  async function archiveStyleBundleDefinition() {
    if (!selectedStyleBundleId) {
      return;
    }
    setSavingStyleBundle(true);
    try {
      await SupersetClient.post({
        endpoint: `/api/v1/public_page/admin/styles/${selectedStyleBundleId}/archive`,
      });
      await loadBootstrap(draftPage?.slug);
      messageApi.success(t('Style bundle archived.'));
    } catch (caughtError) {
      messageApi.error(
        caughtError instanceof Error
          ? caughtError.message
          : t('Failed to archive style bundle.'),
      );
    } finally {
      setSavingStyleBundle(false);
    }
  }

  function renderThemeManager() {
    return (
      <DesignLayout>
        <Panel>
          <PanelHeader>
            <PanelTitle>{t('Themes')}</PanelTitle>
            <Button
              size="small"
              onClick={startNewTheme}
              disabled={!data?.permissions.can_manage_themes}
            >
              {t('New Theme')}
            </Button>
          </PanelHeader>
          <SectionList>
            {(data?.themes || []).map(theme => (
              <DesignCard
                key={theme.id}
                $active={theme.id === selectedThemeId}
                onClick={() => setSelectedThemeId(theme.id)}
                onKeyDown={event => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setSelectedThemeId(theme.id);
                  }
                }}
                role="button"
                tabIndex={0}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 8,
                    marginBottom: 8,
                  }}
                >
                  <strong>{theme.title}</strong>
                  <Space size={4}>
                    {theme.is_default && <Tag color="gold">{t('Default')}</Tag>}
                    <Tag color={theme.is_active ? 'green' : 'default'}>
                      {theme.status || 'draft'}
                    </Tag>
                  </Space>
                </div>
                <TinyMeta>{theme.slug}</TinyMeta>
              </DesignCard>
            ))}
          </SectionList>
        </Panel>
        <Panel>
          <PanelHeader>
            <PanelTitle>{t('Theme Studio')}</PanelTitle>
            <Space>
              <Button
                onClick={duplicateThemeDefinition}
                disabled={
                  !selectedThemeId || !data?.permissions.can_manage_themes
                }
              >
                {t('Duplicate')}
              </Button>
              <Button
                onClick={activateThemeDefinition}
                disabled={
                  !selectedThemeId || !data?.permissions.can_manage_themes
                }
              >
                {t('Activate')}
              </Button>
              <Button
                danger
                onClick={archiveThemeDefinition}
                disabled={
                  !selectedThemeId || !data?.permissions.can_manage_themes
                }
              >
                {t('Archive')}
              </Button>
              <Button
                type="primary"
                loading={savingTheme}
                onClick={saveThemeDefinition}
                disabled={!data?.permissions.can_manage_themes}
              >
                {t('Save Theme')}
              </Button>
            </Space>
          </PanelHeader>
          {themeDraft ? (
            <Stack>
              <FieldGrid>
                <FieldBlock>
                  <FieldLabel>{t('Title')}</FieldLabel>
                  <Input
                    value={themeDraft.title}
                    onChange={event =>
                      setThemeDraft(previous =>
                        previous
                          ? { ...previous, title: event.target.value }
                          : previous,
                      )
                    }
                  />
                </FieldBlock>
                <FieldBlock>
                  <FieldLabel>{t('Slug')}</FieldLabel>
                  <Input
                    value={themeDraft.slug || ''}
                    onChange={event =>
                      setThemeDraft(previous =>
                        previous
                          ? { ...previous, slug: event.target.value }
                          : previous,
                      )
                    }
                  />
                </FieldBlock>
              </FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Description')}</FieldLabel>
                <Input.TextArea
                  rows={2}
                  value={themeDraft.description || ''}
                  onChange={event =>
                    setThemeDraft(previous =>
                      previous
                        ? { ...previous, description: event.target.value }
                        : previous,
                    )
                  }
                />
              </FieldBlock>
              <FieldGrid>
                <FieldBlock>
                  <FieldLabel>{t('Status')}</FieldLabel>
                  <Select
                    value={themeDraft.status || 'draft'}
                    onChange={value =>
                      setThemeDraft(previous =>
                        previous ? { ...previous, status: value } : previous,
                      )
                    }
                    options={[
                      { value: 'draft', label: t('Draft') },
                      { value: 'active', label: t('Active') },
                      { value: 'archived', label: t('Archived') },
                    ]}
                  />
                </FieldBlock>
                <FieldBlock>
                  <FieldLabel>{t('Style Bundle')}</FieldLabel>
                  <Select
                    allowClear
                    value={themeDraft.style_bundle_id || undefined}
                    options={(data?.style_bundles || []).map(bundle => ({
                      value: bundle.id,
                      label: bundle.title,
                    }))}
                    onChange={value =>
                      setThemeDraft(previous =>
                        previous
                          ? { ...previous, style_bundle_id: value || null }
                          : previous,
                      )
                    }
                  />
                </FieldBlock>
              </FieldGrid>
              <FieldGrid>
                <FieldBlock>
                  <FieldLabel>{t('Active')}</FieldLabel>
                  <Switch
                    checked={themeDraft.is_active !== false}
                    onChange={checked =>
                      setThemeDraft(previous =>
                        previous
                          ? { ...previous, is_active: checked }
                          : previous,
                      )
                    }
                  />
                </FieldBlock>
                <FieldBlock>
                  <FieldLabel>{t('Default')}</FieldLabel>
                  <Switch
                    checked={themeDraft.is_default === true}
                    onChange={checked =>
                      setThemeDraft(previous =>
                        previous
                          ? { ...previous, is_default: checked }
                          : previous,
                      )
                    }
                  />
                </FieldBlock>
              </FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Preview Image URL')}</FieldLabel>
                <Input
                  value={themeDraft.preview_image_url || ''}
                  onChange={event =>
                    setThemeDraft(previous =>
                      previous
                        ? {
                            ...previous,
                            preview_image_url: event.target.value,
                          }
                        : previous,
                    )
                  }
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('Theme Tokens JSON')}</FieldLabel>
                <Input.TextArea
                  rows={12}
                  value={themeTokensText}
                  onChange={event => setThemeTokensText(event.target.value)}
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('Theme Settings JSON')}</FieldLabel>
                <Input.TextArea
                  rows={6}
                  value={themeSettingsText}
                  onChange={event => setThemeSettingsText(event.target.value)}
                />
              </FieldBlock>
              <TokenPreview>
                <TokenSwatch>
                  <TinyMeta>{t('Accent')}</TinyMeta>
                  <div style={{ fontWeight: 700 }}>
                    {themeDraft.tokens?.colors?.accent || '—'}
                  </div>
                </TokenSwatch>
                <TokenSwatch>
                  <TinyMeta>{t('Surface')}</TinyMeta>
                  <div style={{ fontWeight: 700 }}>
                    {themeDraft.tokens?.colors?.surface || '—'}
                  </div>
                </TokenSwatch>
                <TokenSwatch>
                  <TinyMeta>{t('Heading Font')}</TinyMeta>
                  <div style={{ fontWeight: 700 }}>
                    {themeDraft.tokens?.fonts?.heading || '—'}
                  </div>
                </TokenSwatch>
              </TokenPreview>
            </Stack>
          ) : (
            <Empty description={t('Select a theme or create a new one.')} />
          )}
        </Panel>
      </DesignLayout>
    );
  }

  function renderTemplateManager() {
    return (
      <DesignLayout>
        <Panel>
          <PanelHeader>
            <PanelTitle>{t('Templates')}</PanelTitle>
            <Button
              size="small"
              onClick={startNewTemplate}
              disabled={!data?.permissions.can_manage_templates}
            >
              {t('New Template')}
            </Button>
          </PanelHeader>
          <SectionList>
            {(data?.templates || []).map(template => (
              <DesignCard
                key={template.id}
                $active={template.id === selectedTemplateId}
                onClick={() => setSelectedTemplateId(template.id)}
                onKeyDown={event => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setSelectedTemplateId(template.id);
                  }
                }}
                role="button"
                tabIndex={0}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 8,
                    marginBottom: 8,
                  }}
                >
                  <strong>{template.title}</strong>
                  <Space size={4}>
                    {template.is_default && (
                      <Tag color="gold">{t('Default')}</Tag>
                    )}
                    <Tag color={template.is_active ? 'green' : 'default'}>
                      {template.status || 'draft'}
                    </Tag>
                  </Space>
                </div>
                <TinyMeta>{template.slug}</TinyMeta>
              </DesignCard>
            ))}
          </SectionList>
        </Panel>
        <Panel>
          <PanelHeader>
            <PanelTitle>{t('Template Studio')}</PanelTitle>
            <Space>
              <Button
                onClick={duplicateTemplateDefinition}
                disabled={
                  !selectedTemplateId || !data?.permissions.can_manage_templates
                }
              >
                {t('Duplicate')}
              </Button>
              <Button
                onClick={activateTemplateDefinition}
                disabled={
                  !selectedTemplateId || !data?.permissions.can_manage_templates
                }
              >
                {t('Activate')}
              </Button>
              <Button
                danger
                onClick={archiveTemplateDefinition}
                disabled={
                  !selectedTemplateId || !data?.permissions.can_manage_templates
                }
              >
                {t('Archive')}
              </Button>
              <Button
                type="primary"
                loading={savingTemplate}
                onClick={saveTemplateDefinition}
                disabled={!data?.permissions.can_manage_templates}
              >
                {t('Save Template')}
              </Button>
            </Space>
          </PanelHeader>
          {templateDraft ? (
            <Stack>
              <FieldGrid>
                <FieldBlock>
                  <FieldLabel>{t('Title')}</FieldLabel>
                  <Input
                    value={templateDraft.title}
                    onChange={event =>
                      setTemplateDraft(previous =>
                        previous
                          ? { ...previous, title: event.target.value }
                          : previous,
                      )
                    }
                  />
                </FieldBlock>
                <FieldBlock>
                  <FieldLabel>{t('Slug')}</FieldLabel>
                  <Input
                    value={templateDraft.slug || ''}
                    onChange={event =>
                      setTemplateDraft(previous =>
                        previous
                          ? { ...previous, slug: event.target.value }
                          : previous,
                      )
                    }
                  />
                </FieldBlock>
              </FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Description')}</FieldLabel>
                <Input.TextArea
                  rows={2}
                  value={templateDraft.description || ''}
                  onChange={event =>
                    setTemplateDraft(previous =>
                      previous
                        ? { ...previous, description: event.target.value }
                        : previous,
                    )
                  }
                />
              </FieldBlock>
              <FieldGrid>
                <FieldBlock>
                  <FieldLabel>{t('Status')}</FieldLabel>
                  <Select
                    value={templateDraft.status || 'draft'}
                    onChange={value =>
                      setTemplateDraft(previous =>
                        previous ? { ...previous, status: value } : previous,
                      )
                    }
                    options={[
                      { value: 'draft', label: t('Draft') },
                      { value: 'active', label: t('Active') },
                      { value: 'archived', label: t('Archived') },
                    ]}
                  />
                </FieldBlock>
                <FieldBlock>
                  <FieldLabel>{t('Theme')}</FieldLabel>
                  <Select
                    allowClear
                    value={templateDraft.theme_id || undefined}
                    options={(data?.themes || []).map(theme => ({
                      value: theme.id,
                      label: theme.title,
                    }))}
                    onChange={value =>
                      setTemplateDraft(previous =>
                        previous
                          ? { ...previous, theme_id: value || null }
                          : previous,
                      )
                    }
                  />
                </FieldBlock>
              </FieldGrid>
              <FieldGrid>
                <FieldBlock>
                  <FieldLabel>{t('Style Bundle')}</FieldLabel>
                  <Select
                    allowClear
                    value={templateDraft.style_bundle_id || undefined}
                    options={(data?.style_bundles || []).map(bundle => ({
                      value: bundle.id,
                      label: bundle.title,
                    }))}
                    onChange={value =>
                      setTemplateDraft(previous =>
                        previous
                          ? { ...previous, style_bundle_id: value || null }
                          : previous,
                      )
                    }
                  />
                </FieldBlock>
                <FieldBlock>
                  <FieldLabel>{t('Default')}</FieldLabel>
                  <Switch
                    checked={templateDraft.is_default === true}
                    onChange={checked =>
                      setTemplateDraft(previous =>
                        previous
                          ? { ...previous, is_default: checked }
                          : previous,
                      )
                    }
                  />
                </FieldBlock>
              </FieldGrid>
              <FieldGrid>
                <FieldBlock>
                  <FieldLabel>{t('Active')}</FieldLabel>
                  <Switch
                    checked={templateDraft.is_active !== false}
                    onChange={checked =>
                      setTemplateDraft(previous =>
                        previous
                          ? { ...previous, is_active: checked }
                          : previous,
                      )
                    }
                  />
                </FieldBlock>
                <FieldBlock>
                  <FieldLabel>{t('Regions')}</FieldLabel>
                  <TinyMeta>
                    {Object.keys(templateDraft.structure?.regions || {}).join(
                      ', ',
                    ) || '—'}
                  </TinyMeta>
                </FieldBlock>
              </FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Template Structure JSON')}</FieldLabel>
                <Input.TextArea
                  rows={12}
                  value={templateStructureText}
                  onChange={event =>
                    setTemplateStructureText(event.target.value)
                  }
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('Template Settings JSON')}</FieldLabel>
                <Input.TextArea
                  rows={6}
                  value={templateSettingsText}
                  onChange={event =>
                    setTemplateSettingsText(event.target.value)
                  }
                />
              </FieldBlock>
            </Stack>
          ) : (
            <Empty description={t('Select a template or create a new one.')} />
          )}
        </Panel>
      </DesignLayout>
    );
  }

  function renderStyleManager() {
    return (
      <DesignLayout>
        <Panel>
          <PanelHeader>
            <PanelTitle>{t('Style Bundles')}</PanelTitle>
            <Button
              size="small"
              onClick={startNewStyleBundle}
              disabled={!data?.permissions.can_manage_styles}
            >
              {t('New Style')}
            </Button>
          </PanelHeader>
          <SectionList>
            {(data?.style_bundles || []).map(bundle => (
              <DesignCard
                key={bundle.id}
                $active={bundle.id === selectedStyleBundleId}
                onClick={() => setSelectedStyleBundleId(bundle.id)}
                onKeyDown={event => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setSelectedStyleBundleId(bundle.id);
                  }
                }}
                role="button"
                tabIndex={0}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 8,
                    marginBottom: 8,
                  }}
                >
                  <strong>{bundle.title}</strong>
                  <Tag color={bundle.is_active ? 'green' : 'default'}>
                    {bundle.status || 'draft'}
                  </Tag>
                </div>
                <TinyMeta>{bundle.slug}</TinyMeta>
              </DesignCard>
            ))}
          </SectionList>
        </Panel>
        <Panel>
          <PanelHeader>
            <PanelTitle>{t('Style Studio')}</PanelTitle>
            <Space>
              <Button
                onClick={duplicateStyleBundleDefinition}
                disabled={
                  !selectedStyleBundleId || !data?.permissions.can_manage_styles
                }
              >
                {t('Duplicate')}
              </Button>
              <Button
                onClick={activateStyleBundleDefinition}
                disabled={
                  !selectedStyleBundleId || !data?.permissions.can_manage_styles
                }
              >
                {t('Activate')}
              </Button>
              <Button
                danger
                onClick={archiveStyleBundleDefinition}
                disabled={
                  !selectedStyleBundleId || !data?.permissions.can_manage_styles
                }
              >
                {t('Archive')}
              </Button>
              <Button
                type="primary"
                loading={savingStyleBundle}
                onClick={saveStyleBundleDefinition}
                disabled={!data?.permissions.can_manage_styles}
              >
                {t('Save Style')}
              </Button>
            </Space>
          </PanelHeader>
          {styleBundleDraft ? (
            <Stack>
              <FieldGrid>
                <FieldBlock>
                  <FieldLabel>{t('Title')}</FieldLabel>
                  <Input
                    value={styleBundleDraft.title}
                    onChange={event =>
                      setStyleBundleDraft(previous =>
                        previous
                          ? { ...previous, title: event.target.value }
                          : previous,
                      )
                    }
                  />
                </FieldBlock>
                <FieldBlock>
                  <FieldLabel>{t('Slug')}</FieldLabel>
                  <Input
                    value={styleBundleDraft.slug || ''}
                    onChange={event =>
                      setStyleBundleDraft(previous =>
                        previous
                          ? { ...previous, slug: event.target.value }
                          : previous,
                      )
                    }
                  />
                </FieldBlock>
              </FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Description')}</FieldLabel>
                <Input.TextArea
                  rows={2}
                  value={styleBundleDraft.description || ''}
                  onChange={event =>
                    setStyleBundleDraft(previous =>
                      previous
                        ? { ...previous, description: event.target.value }
                        : previous,
                    )
                  }
                />
              </FieldBlock>
              <FieldGrid>
                <FieldBlock>
                  <FieldLabel>{t('Status')}</FieldLabel>
                  <Select
                    value={styleBundleDraft.status || 'draft'}
                    onChange={value =>
                      setStyleBundleDraft(previous =>
                        previous ? { ...previous, status: value } : previous,
                      )
                    }
                    options={[
                      { value: 'draft', label: t('Draft') },
                      { value: 'active', label: t('Active') },
                      { value: 'archived', label: t('Archived') },
                    ]}
                  />
                </FieldBlock>
                <FieldBlock>
                  <FieldLabel>{t('Active')}</FieldLabel>
                  <Switch
                    checked={styleBundleDraft.is_active !== false}
                    onChange={checked =>
                      setStyleBundleDraft(previous =>
                        previous
                          ? { ...previous, is_active: checked }
                          : previous,
                      )
                    }
                  />
                </FieldBlock>
              </FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Style Variables JSON')}</FieldLabel>
                <Input.TextArea
                  rows={8}
                  value={styleVariablesText}
                  onChange={event => setStyleVariablesText(event.target.value)}
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('Scoped CSS')}</FieldLabel>
                <Input.TextArea
                  rows={8}
                  value={styleCssText}
                  onChange={event => setStyleCssText(event.target.value)}
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('Style Settings JSON')}</FieldLabel>
                <Input.TextArea
                  rows={6}
                  value={styleSettingsText}
                  onChange={event => setStyleSettingsText(event.target.value)}
                />
              </FieldBlock>
            </Stack>
          ) : (
            <Empty
              description={t('Select a style bundle or create a new one.')}
            />
          )}
        </Panel>
      </DesignLayout>
    );
  }

  function renderPagesManager() {
    return (
      <Stack>
        <PagesToolbar>
          <PagesToolbarFilters>
            <FieldBlock>
              <FieldLabel>{t('Search Pages')}</FieldLabel>
              <Input
                value={pagesSearch}
                onChange={event => setPagesSearch(event.target.value)}
                prefix={<SearchOutlined />}
                placeholder={t('Search title, slug, or path')}
              />
            </FieldBlock>
            <FieldBlock>
              <FieldLabel>{t('Status')}</FieldLabel>
              <Select
                value={pagesStatusFilter}
                onChange={value => setPagesStatusFilter(value)}
                suffixIcon={<FilterOutlined />}
                options={[
                  { value: 'all', label: t('All Pages') },
                  { value: 'published', label: t('Published') },
                  { value: 'draft', label: t('Drafts') },
                  { value: 'private', label: t('Private') },
                  { value: 'archived', label: t('Archived') },
                ]}
              />
            </FieldBlock>
            <FieldBlock>
              <FieldLabel>{t('Sort')}</FieldLabel>
              <Select
                value={pagesSort}
                onChange={value => setPagesSort(value)}
                options={[
                  { value: 'updated_desc', label: t('Recently Updated') },
                  { value: 'updated_asc', label: t('Oldest Updated') },
                  { value: 'title_asc', label: t('Title A-Z') },
                  { value: 'order_asc', label: t('Display Order') },
                ]}
              />
            </FieldBlock>
          </PagesToolbarFilters>
          <Button type="primary" icon={<PlusOutlined />} onClick={loadNewPage}>
            {t('Create Page')}
          </Button>
        </PagesToolbar>
        <PagesGrid>
          {filteredPages.length ? (
            filteredPages.map(page => (
              <PageCard
                key={page.id || page.slug}
                $active={page.slug === draftPage?.slug}
                onClick={() => openStudioPage(page.slug || null)}
                onKeyDown={event => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    openStudioPage(page.slug || null);
                  }
                }}
                role="button"
                tabIndex={0}
              >
                <PageCardMeta>
                  <Space wrap>
                    <Tag color={pageStateColor(page)}>
                      {pageStateLabel(page)}
                    </Tag>
                    {page.is_homepage ? (
                      <Tag color="gold">{t('Landing Page')}</Tag>
                    ) : null}
                    {page.page_type ? <Tag>{page.page_type}</Tag> : null}
                  </Space>
                  <div style={{ fontSize: 18, fontWeight: 700 }}>
                    {page.title}
                  </div>
                  <TinyMeta>
                    {page.path || page.slug || page.is_homepage
                      ? resolvePortalPagePath(page)
                      : '—'}
                  </TinyMeta>
                  <TinyMeta>
                    {page.changed_on
                      ? t('Updated %s', page.changed_on)
                      : t('Not yet published')}
                  </TinyMeta>
                </PageCardMeta>
                <PageCardActions onClick={event => event.stopPropagation()}>
                  <Button
                    size="small"
                    icon={<FileTextOutlined />}
                    onClick={() => openStudioPage(page.slug || null)}
                  >
                    {t('Edit')}
                  </Button>
                  <Button
                    size="small"
                    icon={<EyeOutlined />}
                    onClick={() => previewPage(page)}
                  >
                    {t('Preview')}
                  </Button>
                  {(() => {
                    /*
                      A landing page must be public and published. We will
                      publish a draft as part of this action, but we will not
                      quietly turn an `authenticated` page into a public one —
                      that is a visibility decision the admin has to make
                      deliberately.
                    */
                    const isArchived = page.status === 'archived';
                    const needsPublicVisibility =
                      page.visibility === 'authenticated';
                    if (page.is_homepage || isArchived) {
                      return null;
                    }
                    return (
                      <Popconfirm
                        title={t('Set as landing page')}
                        description={
                          page.is_published
                            ? t(
                                'Visitors to the portal will land on this page instead of the current one.',
                              )
                            : t(
                                'This will publish the page and make it the portal landing page.',
                              )
                        }
                        okText={t('Set as landing page')}
                        cancelText={t('Cancel')}
                        disabled={needsPublicVisibility}
                        onConfirm={() => setLandingPage(page)}
                      >
                        <Button
                          size="small"
                          icon={<HomeOutlined />}
                          disabled={
                            !page.id || savingPage || needsPublicVisibility
                          }
                          title={
                            needsPublicVisibility
                              ? t(
                                  'Only a public page can be the landing page. Change this page to Public visibility first.',
                                )
                              : undefined
                          }
                        >
                          {t('Set as landing')}
                        </Button>
                      </Popconfirm>
                    );
                  })()}
                  <Button
                    size="small"
                    icon={<CopyOutlined />}
                    disabled={!page.id || savingPage}
                    onClick={async () => {
                      if (!page.id) {
                        return;
                      }
                      setSavingPage(true);
                      try {
                        const response = await SupersetClient.post({
                          endpoint: `/api/v1/public_page/admin/pages/${page.id}/duplicate`,
                        });
                        const duplicatedPage = response.json
                          ?.result as PortalPage;
                        await loadBootstrap(duplicatedPage.slug);
                        openStudioPage(duplicatedPage.slug || null);
                        messageApi.success(t('Page duplicated.'));
                      } catch (caughtError) {
                        messageApi.error(
                          caughtError instanceof Error
                            ? caughtError.message
                            : t('Failed to duplicate page.'),
                        );
                      } finally {
                        setSavingPage(false);
                      }
                    }}
                  >
                    {t('Duplicate')}
                  </Button>
                  <Button
                    size="small"
                    icon={
                      page.is_published ? (
                        <GlobalOutlined />
                      ) : (
                        <RocketOutlined />
                      )
                    }
                    disabled={!page.id || savingPage}
                    onClick={() => {
                      if (!page.id) {
                        return;
                      }
                      (async () => {
                        setSavingPage(true);
                        try {
                          await SupersetClient.post({
                            endpoint: `/api/v1/public_page/admin/pages/${page.id}/publish`,
                            jsonPayload:
                              draftPage?.id === page.id
                                ? buildPublishPagePayload(
                                    draftPage!,
                                    !page.is_published,
                                  )
                                : buildPublishStatePayload(
                                    {
                                      visibility: page.visibility,
                                      scheduled_publish_at:
                                        page.scheduled_publish_at,
                                    },
                                    !page.is_published,
                                  ),
                          });
                          await loadBootstrap(draftPage?.slug || undefined);
                          messageApi.success(
                            page.is_published
                              ? t('Page unpublished.')
                              : t('Page published.'),
                          );
                        } catch (caughtError) {
                          messageApi.error(
                            caughtError instanceof Error
                              ? caughtError.message
                              : t('Failed to update page status.'),
                          );
                        } finally {
                          setSavingPage(false);
                        }
                      })();
                    }}
                  >
                    {page.is_published ? t('Unpublish') : t('Publish')}
                  </Button>
                  <Button
                    size="small"
                    danger
                    icon={<DeleteOutlined />}
                    disabled={!page.id || savingPage}
                    onClick={() => {
                      if (!page.id) {
                        return;
                      }
                      deletePage(page.id, page.slug || null);
                    }}
                  >
                    {t('Delete')}
                  </Button>
                </PageCardActions>
              </PageCard>
            ))
          ) : (
            <Panel>
              <Empty description={t('No pages match the current filters.')} />
            </Panel>
          )}
        </PagesGrid>
      </Stack>
    );
  }

  const adminNavItems: Array<{
    key: AdminTab;
    label: string;
    icon: JSX.Element;
    hidden?: boolean;
  }> = [
    {
      key: 'overview' as const,
      label: t('Overview'),
      icon: <AppstoreOutlined />,
    },
    {
      key: 'pages' as const,
      label: t('Pages'),
      icon: <UnorderedListOutlined />,
    },
    {
      key: 'studio' as const,
      label: t('Studio'),
      icon: <LayoutOutlined />,
    },
    {
      key: 'media' as const,
      label: t('Media'),
      icon: <FileImageOutlined />,
      hidden: !data?.permissions.can_manage_media,
    },
    {
      key: 'settings' as const,
      label: t('Settings'),
      icon: <SettingOutlined />,
    },
  ].filter(item => !item.hidden);

  const settingsSubNavItems: Array<{
    key: AdminTab;
    label: string;
    icon: JSX.Element;
  }> = [
    {
      key: 'portal' as const,
      label: t('Portal'),
      icon: <GlobalOutlined />,
    },
    {
      key: 'menus' as const,
      label: t('Menus'),
      icon: <MenuOutlined />,
    },
    {
      key: 'themes' as const,
      label: t('Themes'),
      icon: <BgColorsOutlined />,
    },
    {
      key: 'templates' as const,
      label: t('Templates'),
      icon: <BlockOutlined />,
    },
    {
      key: 'styles' as const,
      label: t('Styles'),
      icon: <FormatPainterOutlined />,
    },
  ];

  function renderActiveTab() {
    if (requestedTab === 'overview') {
      return (
        <Stack>
          {renderDynamicPagesGuide()}
          <StatsGrid>
            <StatCard>
              <StatValue>{data?.stats.total_pages || 0}</StatValue>
              <StatLabel>{t('Total Pages')}</StatLabel>
            </StatCard>
            <StatCard>
              <StatValue>{data?.stats.published_pages || 0}</StatValue>
              <StatLabel>{t('Published Pages')}</StatLabel>
            </StatCard>
            <StatCard>
              <StatValue>{data?.stats.draft_pages || 0}</StatValue>
              <StatLabel>{t('Drafts')}</StatLabel>
            </StatCard>
            <StatCard>
              <StatValue>{data?.stats.private_pages || 0}</StatValue>
              <StatLabel>{t('Private Pages')}</StatLabel>
            </StatCard>
            <StatCard>
              <StatValue>{data?.stats.menus || 0}</StatValue>
              <StatLabel>{t('Menus')}</StatLabel>
            </StatCard>
            <StatCard>
              <StatValue>{data?.stats.chart_enabled_pages || 0}</StatValue>
              <StatLabel>{t('Chart-enabled Pages')}</StatLabel>
            </StatCard>
            <StatCard>
              <StatValue>{data?.stats.themes || 0}</StatValue>
              <StatLabel>{t('Themes')}</StatLabel>
            </StatCard>
            <StatCard>
              <StatValue>{data?.stats.templates || 0}</StatValue>
              <StatLabel>{t('Templates')}</StatLabel>
            </StatCard>
            <StatCard>
              <StatValue>{data?.stats.style_bundles || 0}</StatValue>
              <StatLabel>{t('Style Bundles')}</StatLabel>
            </StatCard>
            <StatCard>
              <StatValue>{data?.stats.media_assets || 0}</StatValue>
              <StatLabel>{t('Media Assets')}</StatLabel>
            </StatCard>
          </StatsGrid>
          <RevisionList>
            {(data?.recent_edits || []).map(revision => (
              <RevisionCard key={revision.id}>
                <Badge
                  color={
                    revision.action === 'published' ? '#0f766e' : '#1d4ed8'
                  }
                  text={revision.action}
                />
                <PreviewTitle style={{ fontSize: 16, marginTop: 10 }}>
                  {revision.summary ||
                    t('Revision %s', revision.revision_number)}
                </PreviewTitle>
                <TinyMeta>
                  {revision.created_by?.name ||
                    revision.created_by?.username ||
                    t('System')}
                  {' · '}
                  {revision.created_on || '—'}
                </TinyMeta>
              </RevisionCard>
            ))}
          </RevisionList>
        </Stack>
      );
    }

    if (requestedTab === 'pages') {
      return renderPagesManager();
    }

    if (requestedTab === 'studio') {
      return (
        <ContentStack>
          {renderDynamicPagesGuide()}
          <BlockStudio
            draftPage={draftPage}
            pages={data?.pages || []}
            charts={data?.available_charts || []}
            dashboards={data?.dashboards || []}
            mediaAssets={data?.media_assets || []}
            portalLayout={portalLayout}
            navigationMenus={menus}
            styleBundles={data?.style_bundles || []}
            blockTypes={data?.block_types || EMPTY_BLOCK_TYPES}
            reusableBlocks={data?.reusable_blocks || EMPTY_REUSABLE_BLOCKS}
            starterPatterns={data?.starter_patterns || EMPTY_STARTER_PATTERNS}
            themes={data?.themes || []}
            templates={data?.templates || []}
            search={search}
            onSearchChange={setSearch}
            onNewPage={loadNewPage}
            onSelectPage={(pageSlug: string) => openStudioPage(pageSlug)}
            onChangeDraftPage={(nextPage: PortalPage) => {
              setDraftPage(nextPage);
            }}
            onChangePortalLayout={setPortalLayout}
            onSavePortalLayout={savePortalLayout}
            onSaveDraft={savePage}
            savingDraft={savingPage}
            savingPortalLayout={savingLayout}
          />
        </ContentStack>
      );
    }

    if (requestedTab === 'media' && data?.permissions.can_manage_media) {
      return (
        <DesignLayout>
          <Panel>
            <PanelHeader>
              <PanelTitle>{t('Upload Asset')}</PanelTitle>
            </PanelHeader>
            <Stack>
              <FieldBlock>
                <FieldLabel>{t('File')}</FieldLabel>
                <input
                  type="file"
                  onChange={event =>
                    setAssetDraft(previous => ({
                      ...previous,
                      file: event.target.files?.[0] || null,
                    }))
                  }
                />
              </FieldBlock>
              <FieldGrid>
                <FieldBlock>
                  <FieldLabel>{t('Title')}</FieldLabel>
                  <Input
                    value={assetDraft.title}
                    onChange={event =>
                      setAssetDraft(previous => ({
                        ...previous,
                        title: event.target.value,
                      }))
                    }
                  />
                </FieldBlock>
                <FieldBlock>
                  <FieldLabel>{t('Visibility')}</FieldLabel>
                  <Select
                    value={assetDraft.visibility}
                    onChange={value =>
                      setAssetDraft(previous => ({
                        ...previous,
                        visibility: value,
                      }))
                    }
                    options={[
                      { value: 'public', label: t('Public') },
                      {
                        value: 'authenticated',
                        label: t('Authenticated'),
                      },
                      { value: 'private', label: t('Private') },
                    ]}
                  />
                </FieldBlock>
                <FieldBlock>
                  <FieldLabel>{t('Alt Text')}</FieldLabel>
                  <Input
                    value={assetDraft.alt_text}
                    onChange={event =>
                      setAssetDraft(previous => ({
                        ...previous,
                        alt_text: event.target.value,
                      }))
                    }
                  />
                </FieldBlock>
                <FieldBlock>
                  <FieldLabel>{t('Caption')}</FieldLabel>
                  <Input
                    value={assetDraft.caption}
                    onChange={event =>
                      setAssetDraft(previous => ({
                        ...previous,
                        caption: event.target.value,
                      }))
                    }
                  />
                </FieldBlock>
              </FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Description')}</FieldLabel>
                <Input.TextArea
                  rows={4}
                  value={assetDraft.description}
                  onChange={event =>
                    setAssetDraft(previous => ({
                      ...previous,
                      description: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                loading={uploadingAsset}
                onClick={uploadAsset}
              >
                {t('Upload Asset')}
              </Button>
            </Stack>
          </Panel>
          <Panel>
            <PanelHeader>
              <PanelTitle>{t('Assets')}</PanelTitle>
              <Tag>{data?.stats.media_assets || 0}</Tag>
            </PanelHeader>
            <SectionList>
              {(data?.media_assets || []).length ? (
                (data?.media_assets || []).map(asset => (
                  <DesignCard key={asset.id}>
                    <Stack>
                      <div>
                        <strong>{asset.title}</strong>
                        <TinyMeta>
                          {asset.asset_type} ·{' '}
                          {asset.original_filename || asset.slug}
                        </TinyMeta>
                      </div>
                      <Space wrap>
                        <Tag>{asset.visibility}</Tag>
                        <Tag>{asset.status}</Tag>
                        {asset.file_extension ? (
                          <Tag>{asset.file_extension}</Tag>
                        ) : null}
                      </Space>
                      <Space wrap>
                        <Button
                          size="small"
                          icon={<EyeOutlined />}
                          onClick={() =>
                            window.open(
                              asset.download_url || '#',
                              '_blank',
                              'noopener',
                            )
                          }
                        >
                          {t('Preview')}
                        </Button>
                        <Button
                          size="small"
                          danger
                          icon={<DeleteOutlined />}
                          onClick={() => archiveAsset(asset.id)}
                        >
                          {t('Archive')}
                        </Button>
                      </Space>
                    </Stack>
                  </DesignCard>
                ))
              ) : (
                <Empty description={t('No media assets yet.')} />
              )}
            </SectionList>
          </Panel>
        </DesignLayout>
      );
    }

    if (requestedTab === 'menus') {
      return (
        <Stack>
          <Panel>
            <PanelHeader>
              <PanelTitle>{t('Header Menus')}</PanelTitle>
              <Button
                size="small"
                icon={<PlusOutlined />}
                onClick={() =>
                  setMenus(previous => ({
                    ...previous,
                    header: [...previous.header, defaultMenu('header')],
                  }))
                }
              >
                {t('Add Header Menu')}
              </Button>
            </PanelHeader>
            {menus.header.map((menu, menuIndex) => (
              <Stack key={`${menu.slug}-${menuIndex}`}>
                <FieldGrid>
                  <FieldBlock>
                    <FieldLabel>{t('Menu Title')}</FieldLabel>
                    <Input
                      value={menu.title}
                      onChange={event =>
                        updateMenu('header', menuIndex, {
                          title: event.target.value,
                        })
                      }
                    />
                  </FieldBlock>
                  <FieldBlock>
                    <FieldLabel>{t('Slug')}</FieldLabel>
                    <Input
                      value={menu.slug}
                      onChange={event =>
                        updateMenu('header', menuIndex, {
                          slug: event.target.value,
                        })
                      }
                    />
                  </FieldBlock>
                </FieldGrid>
                <FieldGrid>
                  <FieldBlock>
                    <FieldLabel>{t('Description')}</FieldLabel>
                    <Input
                      value={menu.description || ''}
                      onChange={event =>
                        updateMenu('header', menuIndex, {
                          description: event.target.value,
                        })
                      }
                    />
                  </FieldBlock>
                  <FieldBlock>
                    <FieldLabel>{t('Visibility')}</FieldLabel>
                    <Select
                      value={menu.visibility || 'public'}
                      onChange={value =>
                        updateMenu('header', menuIndex, {
                          visibility: value,
                        })
                      }
                      options={[
                        { value: 'public', label: t('Public') },
                        { value: 'authenticated', label: t('Authenticated') },
                        { value: 'draft', label: t('Draft') },
                      ]}
                    />
                  </FieldBlock>
                </FieldGrid>
                <Space>
                  <Switch
                    checked={menu.is_enabled !== false}
                    onChange={checked =>
                      updateMenu('header', menuIndex, {
                        is_enabled: checked,
                      })
                    }
                  />
                  <Button
                    size="small"
                    onClick={() =>
                      updateMenu('header', menuIndex, {
                        items: [...menu.items, defaultMenuItem()],
                      })
                    }
                  >
                    {t('Add Item')}
                  </Button>
                </Space>
                {renderMenuItems('header', menuIndex, menu.items || [])}
              </Stack>
            ))}
          </Panel>
          <Panel>
            <PanelHeader>
              <PanelTitle>{t('Footer Menus')}</PanelTitle>
              <Button
                size="small"
                icon={<PlusOutlined />}
                onClick={() =>
                  setMenus(previous => ({
                    ...previous,
                    footer: [...previous.footer, defaultMenu('footer')],
                  }))
                }
              >
                {t('Add Footer Menu')}
              </Button>
            </PanelHeader>
            {menus.footer.map((menu, menuIndex) => (
              <Stack key={`${menu.slug}-${menuIndex}`}>
                <FieldGrid>
                  <FieldBlock>
                    <FieldLabel>{t('Menu Title')}</FieldLabel>
                    <Input
                      value={menu.title}
                      onChange={event =>
                        updateMenu('footer', menuIndex, {
                          title: event.target.value,
                        })
                      }
                    />
                  </FieldBlock>
                  <FieldBlock>
                    <FieldLabel>{t('Slug')}</FieldLabel>
                    <Input
                      value={menu.slug}
                      onChange={event =>
                        updateMenu('footer', menuIndex, {
                          slug: event.target.value,
                        })
                      }
                    />
                  </FieldBlock>
                </FieldGrid>
                <Space>
                  <Switch
                    checked={menu.is_enabled !== false}
                    onChange={checked =>
                      updateMenu('footer', menuIndex, {
                        is_enabled: checked,
                      })
                    }
                  />
                  <Button
                    size="small"
                    onClick={() =>
                      updateMenu('footer', menuIndex, {
                        items: [...menu.items, defaultMenuItem()],
                      })
                    }
                  >
                    {t('Add Item')}
                  </Button>
                </Space>
                {renderMenuItems('footer', menuIndex, menu.items || [])}
              </Stack>
            ))}
          </Panel>
          <Button
            type="primary"
            loading={savingMenus}
            icon={<SaveOutlined />}
            onClick={saveMenuConfiguration}
          >
            {t('Save Menus')}
          </Button>
        </Stack>
      );
    }

    if (requestedTab === 'settings' || requestedTab === 'portal') {
      return (
        <Panel>
          <Stack>
            <FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Portal Layout Title')}</FieldLabel>
                <Input
                  value={portalLayout.title || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      title: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('Portal Title')}</FieldLabel>
                <Input
                  value={portalLayout.portalTitle || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      portalTitle: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
            </FieldGrid>
            <FieldBlock>
              <FieldLabel>{t('Portal Subtitle')}</FieldLabel>
              <Input
                value={portalLayout.portalSubtitle || ''}
                onChange={event =>
                  setPortalLayout(previous => ({
                    ...previous,
                    portalSubtitle: event.target.value,
                  }))
                }
              />
            </FieldBlock>
            <FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Welcome Badge')}</FieldLabel>
                <Input
                  value={portalLayout.welcomeBadge || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      welcomeBadge: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
              {isFeatureEnabled(FeatureFlag.UiCleanMode) && (
                <FieldBlock style={{ gridColumn: '1 / -1' }}>
                  <h3 style={{ margin: '16px 0 0', fontWeight: 600 }}>
                    {t('Layout & access')}
                  </h3>
                </FieldBlock>
              )}
              <FieldBlock>
                <FieldLabel>{t('Page Max Width')}</FieldLabel>
                <InputNumber
                  style={{ width: '100%' }}
                  value={Number(portalLayout.pageMaxWidth) || 1280}
                  onChange={value =>
                    setPortalLayout(previous => ({
                      ...previous,
                      pageMaxWidth: Number(value) || 1280,
                    }))
                  }
                />
              </FieldBlock>
            </FieldGrid>
            <FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Login Button Text')}</FieldLabel>
                <Input
                  value={portalLayout.loginButtonText || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      loginButtonText: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('Login Button URL')}</FieldLabel>
                <Input
                  value={portalLayout.loginButtonUrl || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      loginButtonUrl: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
            </FieldGrid>
            <FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Authenticated Home')}</FieldLabel>
                <Select
                  value={portalLayout.authenticatedHomeMode || 'welcome'}
                  options={[
                    { value: 'welcome', label: t('Default Welcome Page') },
                    { value: 'dashboard', label: t('Redirect to Dashboard') },
                  ]}
                  onChange={value =>
                    setPortalLayout(previous => ({
                      ...previous,
                      authenticatedHomeMode: value,
                    }))
                  }
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('Beginner Home Dashboard')}</FieldLabel>
                <Select
                  value={
                    portalLayout.authenticatedHomeDashboardId
                      ? Number(portalLayout.authenticatedHomeDashboardId)
                      : undefined
                  }
                  placeholder={t('Select a dashboard')}
                  options={authenticatedHomeDashboardOptions}
                  showSearch
                  optionFilterProp="label"
                  disabled={
                    (portalLayout.authenticatedHomeMode || 'welcome') !==
                    'dashboard'
                  }
                  onChange={value =>
                    setPortalLayout(previous => ({
                      ...previous,
                      authenticatedHomeDashboardId: value || null,
                    }))
                  }
                />
              </FieldBlock>
            </FieldGrid>
            {(portalLayout.authenticatedHomeMode || 'welcome') ===
            'dashboard' ? (
              <>
                <TinyMeta>
                  {t(
                    'Authenticated users will land on the selected dashboard after login when they have access to it. If they do not, the standard welcome page is used.',
                  )}
                </TinyMeta>
                <PanelTitle style={{ marginTop: 16, marginBottom: 8 }}>
                  {t('Role-Based Home Dashboards (Optional)')}
                </PanelTitle>
                <TinyMeta style={{ marginBottom: 12 }}>
                  {t(
                    'Configure specific home dashboards for different user roles. These override the general home dashboard for users with matching roles.',
                  )}
                </TinyMeta>
                <FieldGrid>
                  <FieldBlock>
                    <FieldLabel>{t('End User Role Dashboard')}</FieldLabel>
                    <Select
                      value={
                        portalLayout.authenticatedHomeRoleDashboardPaths?.[
                          'End user'
                        ]
                          ? data?.dashboards.find(
                              d =>
                                `/superset/dashboard/${d.id}/` ===
                                portalLayout
                                  .authenticatedHomeRoleDashboardPaths?.[
                                  'End user'
                                ],
                            )?.id
                          : undefined
                      }
                      placeholder={t('Use general home dashboard')}
                      options={authenticatedHomeDashboardOptions}
                      showSearch
                      optionFilterProp="label"
                      allowClear
                      onChange={value => {
                        setPortalLayout(previous => ({
                          ...previous,
                          authenticatedHomeRoleDashboardPaths: {
                            ...(previous.authenticatedHomeRoleDashboardPaths ||
                              {}),
                            'End user': value
                              ? `/superset/dashboard/${value}/`
                              : '',
                          },
                        }));
                      }}
                    />
                  </FieldBlock>
                  <FieldBlock>
                    <FieldLabel>{t('Analytics Role Dashboard')}</FieldLabel>
                    <Select
                      value={
                        portalLayout.authenticatedHomeRoleDashboardPaths
                          ?.Analytics
                          ? data?.dashboards.find(
                              d =>
                                `/superset/dashboard/${d.id}/` ===
                                portalLayout.authenticatedHomeRoleDashboardPaths
                                  ?.Analytics,
                            )?.id
                          : undefined
                      }
                      placeholder={t('Use general home dashboard')}
                      options={authenticatedHomeDashboardOptions}
                      showSearch
                      optionFilterProp="label"
                      allowClear
                      onChange={value => {
                        setPortalLayout(previous => ({
                          ...previous,
                          authenticatedHomeRoleDashboardPaths: {
                            ...(previous.authenticatedHomeRoleDashboardPaths ||
                              {}),
                            Analytics: value
                              ? `/superset/dashboard/${value}/`
                              : '',
                          },
                        }));
                      }}
                    />
                  </FieldBlock>
                </FieldGrid>
                <FieldGrid>
                  <FieldBlock>
                    <FieldLabel>
                      {t('Data Management Role Dashboard')}
                    </FieldLabel>
                    <Select
                      value={
                        portalLayout.authenticatedHomeRoleDashboardPaths?.[
                          'Data Management'
                        ]
                          ? data?.dashboards.find(
                              d =>
                                `/superset/dashboard/${d.id}/` ===
                                portalLayout
                                  .authenticatedHomeRoleDashboardPaths?.[
                                  'Data Management'
                                ],
                            )?.id
                          : undefined
                      }
                      placeholder={t('Use general home dashboard')}
                      options={authenticatedHomeDashboardOptions}
                      showSearch
                      optionFilterProp="label"
                      allowClear
                      onChange={value => {
                        setPortalLayout(previous => ({
                          ...previous,
                          authenticatedHomeRoleDashboardPaths: {
                            ...(previous.authenticatedHomeRoleDashboardPaths ||
                              {}),
                            'Data Management': value
                              ? `/superset/dashboard/${value}/`
                              : '',
                          },
                        }));
                      }}
                    />
                  </FieldBlock>
                  <FieldBlock>
                    <FieldLabel>{t('Admin Role Dashboard')}</FieldLabel>
                    <Select
                      value={
                        portalLayout.authenticatedHomeRoleDashboardPaths?.Admin
                          ? data?.dashboards.find(
                              d =>
                                `/superset/dashboard/${d.id}/` ===
                                portalLayout.authenticatedHomeRoleDashboardPaths
                                  ?.Admin,
                            )?.id
                          : undefined
                      }
                      placeholder={t('Use general home dashboard')}
                      options={authenticatedHomeDashboardOptions}
                      showSearch
                      optionFilterProp="label"
                      allowClear
                      onChange={value => {
                        setPortalLayout(previous => ({
                          ...previous,
                          authenticatedHomeRoleDashboardPaths: {
                            ...(previous.authenticatedHomeRoleDashboardPaths ||
                              {}),
                            Admin: value ? `/superset/dashboard/${value}/` : '',
                          },
                        }));
                      }}
                    />
                  </FieldBlock>
                </FieldGrid>
              </>
            ) : null}
            <PanelTitle style={{ marginTop: 16 }}>
              {t('Appearance Settings')}
            </PanelTitle>
            <TinyMeta>
              {t(
                'These controls set the default visual language for public pages and authenticated portal views. Page Studio can still override them per page or block.',
              )}
            </TinyMeta>
            {isFeatureEnabled(FeatureFlag.UiCleanMode) && (
              <h3 style={{ margin: '24px 0 0', fontWeight: 600 }}>
                {t('Appearance')}
              </h3>
            )}
            <FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Accent Color')}</FieldLabel>
                <Input
                  value={portalLayout.accentColor || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      accentColor: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('Secondary Color')}</FieldLabel>
                <Input
                  value={portalLayout.secondaryColor || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      secondaryColor: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
            </FieldGrid>
            <FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Body Font Family')}</FieldLabel>
                <Input
                  value={portalLayout.bodyFontFamily || ''}
                  placeholder="'Inter', 'Segoe UI', sans-serif"
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      bodyFontFamily: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('Heading Font Family')}</FieldLabel>
                <Input
                  value={portalLayout.headingFontFamily || ''}
                  placeholder="'Public Sans', 'Segoe UI', sans-serif"
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      headingFontFamily: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
            </FieldGrid>
            <FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Base Font Size')}</FieldLabel>
                <Input
                  value={portalLayout.baseFontSize || ''}
                  placeholder="16px"
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      baseFontSize: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('Hero Title Size')}</FieldLabel>
                <Input
                  value={portalLayout.heroTitleSize || ''}
                  placeholder="clamp(2.5rem, 5vw, 4rem)"
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      heroTitleSize: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
            </FieldGrid>
            <FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Section Title Size')}</FieldLabel>
                <Input
                  value={portalLayout.sectionTitleSize || ''}
                  placeholder="24px"
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      sectionTitleSize: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('Card Title Size')}</FieldLabel>
                <Input
                  value={portalLayout.cardTitleSize || ''}
                  placeholder="18px"
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      cardTitleSize: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
            </FieldGrid>
            <FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Surface Color')}</FieldLabel>
                <Input
                  value={portalLayout.surfaceColor || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      surfaceColor: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('Card Background')}</FieldLabel>
                <Input
                  value={portalLayout.cardBackground || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      cardBackground: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
            </FieldGrid>
            <FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Card Border Color')}</FieldLabel>
                <Input
                  value={portalLayout.cardBorderColor || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      cardBorderColor: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('Hero Background')}</FieldLabel>
                <Input
                  value={portalLayout.heroBackground || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      heroBackground: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('Page Background')}</FieldLabel>
                <Input
                  value={portalLayout.pageBackground || ''}
                  placeholder={t(
                    'e.g. linear-gradient(180deg, #0f172a, #334155)',
                  )}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      pageBackground: event.target.value,
                    }))
                  }
                />
                <TinyMeta>
                  {t(
                    'Any CSS background value, including gradients. Cards, hero and footer paint their own opaque backgrounds over this — give those translucent colours if you want the gradient to show through.',
                  )}
                </TinyMeta>
              </FieldBlock>
            </FieldGrid>
            <FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Link Decoration')}</FieldLabel>
                <Select
                  value={portalLayout.linkDecoration || 'none'}
                  options={[
                    { value: 'none', label: t('None') },
                    { value: 'underline', label: t('Underline') },
                  ]}
                  onChange={value =>
                    setPortalLayout(previous => ({
                      ...previous,
                      linkDecoration: value,
                    }))
                  }
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('Link Hover Decoration')}</FieldLabel>
                <Select
                  value={portalLayout.linkHoverDecoration || 'underline'}
                  options={[
                    { value: 'underline', label: t('Underline') },
                    { value: 'none', label: t('None') },
                  ]}
                  onChange={value =>
                    setPortalLayout(previous => ({
                      ...previous,
                      linkHoverDecoration: value,
                    }))
                  }
                />
              </FieldBlock>
            </FieldGrid>
            <FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Card Shadow')}</FieldLabel>
                <Input
                  value={portalLayout.shadowCard || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      shadowCard: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('Strong Border Color')}</FieldLabel>
                <Input
                  value={portalLayout.strongBorderColor || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      strongBorderColor: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
            </FieldGrid>
            <FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Card Radius')}</FieldLabel>
                <Input
                  value={portalLayout.radiusLg || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      radiusLg: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('Inner Radius')}</FieldLabel>
                <Input
                  value={portalLayout.radiusMd || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      radiusMd: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
            </FieldGrid>
            <FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Block Gap')}</FieldLabel>
                <Input
                  value={portalLayout.blockGap || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      blockGap: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('Section Gap')}</FieldLabel>
                <Input
                  value={portalLayout.sectionGap || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      sectionGap: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
            </FieldGrid>
            <FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Card Padding')}</FieldLabel>
                <Input
                  value={portalLayout.cardPadding || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      cardPadding: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('Hero Padding')}</FieldLabel>
                <Input
                  value={portalLayout.heroPadding || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      heroPadding: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
            </FieldGrid>
            <FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Backdrop Filter')}</FieldLabel>
                <Input
                  value={portalLayout.surfaceBackdropFilter || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      surfaceBackdropFilter: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('Hero Overlay RGB')}</FieldLabel>
                <Input
                  value={portalLayout.heroOverlayRgb || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      heroOverlayRgb: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
            </FieldGrid>
            {isFeatureEnabled(FeatureFlag.UiCleanMode) && (
              <h3 style={{ margin: '24px 0 0', fontWeight: 600 }}>
                {t('Advanced')}
              </h3>
            )}
            <FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Custom CSS')}</FieldLabel>
                <Input.TextArea
                  rows={4}
                  value={portalLayout.customCss || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      customCss: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('Theme Toggle')}</FieldLabel>
                <Switch
                  checked={portalLayout.showThemeToggle !== false}
                  onChange={checked =>
                    setPortalLayout(previous => ({
                      ...previous,
                      showThemeToggle: checked,
                    }))
                  }
                />
              </FieldBlock>
            </FieldGrid>
            <FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Light Mode Label')}</FieldLabel>
                <Input
                  value={portalLayout.lightModeLabel || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      lightModeLabel: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('Dark Mode Label')}</FieldLabel>
                <Input
                  value={portalLayout.darkModeLabel || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      darkModeLabel: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
            </FieldGrid>
            <FieldBlock>
              <FieldLabel>{t('Footer Text')}</FieldLabel>
              <Input
                value={portalLayout.footerText || ''}
                onChange={event =>
                  setPortalLayout(previous => ({
                    ...previous,
                    footerText: event.target.value,
                  }))
                }
              />
            </FieldBlock>
            <FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Empty Page Message')}</FieldLabel>
                <Input
                  value={portalLayout.emptyPageMessage || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      emptyPageMessage: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('No Public Page Message')}</FieldLabel>
                <Input
                  value={portalLayout.noPublicPageMessage || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      noPublicPageMessage: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
            </FieldGrid>
            <FieldGrid>
              <FieldBlock>
                <FieldLabel>{t('Dashboard Badge Label')}</FieldLabel>
                <Input
                  value={portalLayout.dashboardBadgeLabel || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      dashboardBadgeLabel: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
              <FieldBlock>
                <FieldLabel>{t('Dashboard Back Label')}</FieldLabel>
                <Input
                  value={portalLayout.dashboardBackLabel || ''}
                  onChange={event =>
                    setPortalLayout(previous => ({
                      ...previous,
                      dashboardBackLabel: event.target.value,
                    }))
                  }
                />
              </FieldBlock>
            </FieldGrid>
            <FieldBlock>
              <FieldLabel>{t('Dashboard Embed Subtitle')}</FieldLabel>
              <Input
                value={portalLayout.dashboardEmbedSubtitle || ''}
                onChange={event =>
                  setPortalLayout(previous => ({
                    ...previous,
                    dashboardEmbedSubtitle: event.target.value,
                  }))
                }
              />
            </FieldBlock>
            <FieldBlock>
              <FieldLabel>{t('Dashboard Embed Intro')}</FieldLabel>
              <Input.TextArea
                rows={3}
                value={portalLayout.dashboardEmbedIntro || ''}
                onChange={event =>
                  setPortalLayout(previous => ({
                    ...previous,
                    dashboardEmbedIntro: event.target.value,
                  }))
                }
              />
            </FieldBlock>
            <FieldBlock>
              <FieldLabel>{t('Dashboard Loading Label')}</FieldLabel>
              <Input
                value={portalLayout.dashboardLoadingLabel || ''}
                onChange={event =>
                  setPortalLayout(previous => ({
                    ...previous,
                    dashboardLoadingLabel: event.target.value,
                  }))
                }
              />
            </FieldBlock>
            <Button
              type="primary"
              icon={<SaveOutlined />}
              loading={savingLayout}
              onClick={savePortalLayout}
            >
              {t('Save Portal Settings')}
            </Button>
          </Stack>
        </Panel>
      );
    }

    if (requestedTab === 'themes') {
      return renderThemeManager();
    }
    if (requestedTab === 'templates') {
      return renderTemplateManager();
    }
    if (requestedTab === 'styles') {
      return renderStyleManager();
    }

    return null;
  }

  if (!canViewCms) {
    return (
      <Result
        status="403"
        title={t('CMS access denied')}
        subTitle={t('You do not have permission to manage portal pages.')}
      />
    );
  }

  const currentStatus = draftPage?.status || 'draft';
  const currentPath =
    draftPage && (draftPage.is_homepage || draftPage.path || draftPage.slug)
      ? resolvePortalPagePath(draftPage)
      : null;
  const tabTitleMap: Record<AdminTab, string> = {
    overview: t('Portal Administration'),
    pages: t('Pages'),
    studio: t('Page Studio'),
    media: t('Media Library'),
    menus: t('Navigation Menus'),
    portal: t('Portal Settings'),
    themes: t('Themes'),
    templates: t('Templates'),
    styles: t('Styles'),
    settings: t('Settings'),
  };
  const tabSubtitleMap: Record<AdminTab, string> = {
    overview: t(
      'Track recent publishing activity, page volume, and CMS design-system coverage.',
    ),
    pages: t(
      'Search, filter, and manage CMS pages, routing, hierarchy, and publish state.',
    ),
    studio: t(
      'Compose pages with reusable blocks, responsive regions, and typed content settings.',
    ),
    media: t(
      'Upload and manage images, files, and downloadable resources for CMS-authored pages.',
    ),
    menus: t(
      'Configure header and footer navigation, nested menus, and page-linked items.',
    ),
    portal: t(
      'Manage shared branding, portal chrome, and public layout defaults.',
    ),
    themes: t(
      'Maintain active themes, token palettes, and portal-wide design settings.',
    ),
    templates: t(
      'Design layout templates, slots, and reusable structural rules for pages.',
    ),
    styles: t(
      'Control shared style bundles, CSS variables, and scoped presentation overrides.',
    ),
    settings: t(
      'Configure portal settings, navigation menus, themes, templates, and style bundles.',
    ),
  };
  const adminActions =
    requestedTab === 'studio' ? (
      <Space wrap>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() =>
            setQueryState({
              pageSlug: draftPage?.slug || requestedPageSlug,
              tab: 'pages',
            })
          }
        >
          {t('Back to Pages')}
        </Button>
        <Button icon={<PlusOutlined />} onClick={loadNewPage}>
          {t('New Page')}
        </Button>
        <Button
          icon={<CopyOutlined />}
          onClick={duplicatePage}
          disabled={!draftPage?.id || savingPage}
        >
          {t('Duplicate')}
        </Button>
        <Button
          type="primary"
          icon={<SaveOutlined />}
          loading={savingPage}
          onClick={savePage}
          disabled={!draftPage || draftPage.is_published}
        >
          {t('Save Draft')}
        </Button>
        <Button
          icon={
            draftPage?.is_published ? <GlobalOutlined /> : <RocketOutlined />
          }
          onClick={() => togglePublish(!draftPage?.is_published)}
          disabled={!draftPage?.id || savingPage}
        >
          {draftPage?.is_published ? t('Unpublish') : t('Publish')}
        </Button>
        <Button
          icon={<EyeOutlined />}
          disabled={!draftPage?.slug || draftPage.visibility !== 'public'}
          onClick={() => previewPage(draftPage)}
        >
          {t('Open Public Page')}
        </Button>
        <Button
          danger
          icon={<DeleteOutlined />}
          onClick={archivePage}
          disabled={
            !draftPage?.id || currentStatus === 'archived' || savingPage
          }
        >
          {t('Archive')}
        </Button>
      </Space>
    ) : (
      <Space wrap>
        <Button type="primary" icon={<PlusOutlined />} onClick={loadNewPage}>
          {t('Create Page')}
        </Button>
        <Button
          icon={<LayoutOutlined />}
          disabled={!draftPage}
          onClick={() =>
            setQueryState({
              pageSlug: draftPage?.slug || requestedPageSlug,
              tab: 'studio',
            })
          }
        >
          {t('Open Studio')}
        </Button>
      </Space>
    );

  return (
    <AdminShell style={SHELL_STYLE}>
      {contextHolder}
      {/*
        UI_CLEAN_MODE drops the green secondary TopBar entirely — the
        CMS page title is already surfaced via the Header below, and
        action buttons move alongside the tab bar through adminActions.
        Non-clean mode keeps the original two-header layout.
      */}
      {!isFeatureEnabled(FeatureFlag.UiCleanMode) && (
        <TopBar>
          <TopBarBrand>
            <TopBarBrandIcon>
              <LayoutOutlined />
            </TopBarBrandIcon>
            <div className="brand-text">
              <span className="brand-label">{t('Portal Administration')}</span>
              <span className="brand-title">{t('CMS Pages')}</span>
            </div>
          </TopBarBrand>
          <TopBarActions>{adminActions}</TopBarActions>
        </TopBar>
      )}
      <ShellBody>
        <TabBar>
          {adminNavItems.map(item => (
            <TabButton
              key={item.key}
              $active={
                requestedTab === item.key ||
                (item.key === 'settings' &&
                  [
                    'settings',
                    'portal',
                    'menus',
                    'themes',
                    'templates',
                    'styles',
                  ].includes(requestedTab))
              }
              onClick={() =>
                setQueryState({
                  pageSlug: draftPage?.slug || requestedPageSlug,
                  tab: item.key === 'settings' ? 'portal' : item.key,
                })
              }
              title={item.label}
            >
              {item.icon}
              <span>{item.label}</span>
            </TabButton>
          ))}
          {[
            'settings',
            'portal',
            'menus',
            'themes',
            'templates',
            'styles',
          ].includes(requestedTab) && (
            <>
              <TabDivider />
              {settingsSubNavItems.map(item => (
                <TabButton
                  key={item.key}
                  $active={requestedTab === item.key}
                  onClick={() =>
                    setQueryState({
                      pageSlug: draftPage?.slug || requestedPageSlug,
                      tab: item.key,
                    })
                  }
                  title={item.label}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </TabButton>
              ))}
            </>
          )}
        </TabBar>
        <ShellMain>
          <ContentStack>
            <Header>
              <TitleGroup>
                {/* UI_CLEAN_MODE drops the redundant Eyebrow (small gray
                    text above the Title that just repeats the tab name)
                    and the Subtitle (one-line description that moves
                    into tooltips per the plan). */}
                {!isFeatureEnabled(FeatureFlag.UiCleanMode) && (
                  <Eyebrow>{tabTitleMap[requestedTab]}</Eyebrow>
                )}
                <Title>
                  {requestedTab === 'studio'
                    ? draftPage?.title || t('Page Studio')
                    : tabTitleMap[requestedTab]}
                </Title>
                {!isFeatureEnabled(FeatureFlag.UiCleanMode) && (
                  <Subtitle>{tabSubtitleMap[requestedTab]}</Subtitle>
                )}
              </TitleGroup>
              {/* In clean mode the TopBar is gone, so render the admin
                  action buttons here next to the title. */}
              {isFeatureEnabled(FeatureFlag.UiCleanMode) && (
                <Space wrap>{adminActions}</Space>
              )}
              {requestedTab === 'pages' ? (
                <Tag color="blue">{t('%s pages', data?.pages.length || 0)}</Tag>
              ) : requestedTab === 'studio' && draftPage ? (
                <Space wrap>
                  <Tag color={pageStateColor(draftPage)}>
                    {pageStateLabel(draftPage)}
                  </Tag>
                  {currentPath ? <Tag>{currentPath}</Tag> : null}
                </Space>
              ) : null}
            </Header>

            {error ? (
              <Alert
                type="error"
                showIcon
                message={error}
                action={
                  <Button onClick={() => loadBootstrap()}>{t('Retry')}</Button>
                }
              />
            ) : null}

            {loading && !data ? <Spin size="large" /> : renderActiveTab()}
          </ContentStack>
        </ShellMain>
      </ShellBody>
    </AdminShell>
  );
}
