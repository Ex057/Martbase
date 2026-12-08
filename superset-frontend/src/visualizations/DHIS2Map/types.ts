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

export interface BoundaryFeature {
  type: 'Feature';
  id: string;
  properties: {
    id: string;
    name: string;
    level: number;
    parentId: string;
    parentName: string;
    hasChildrenWithCoordinates: boolean;
    hasParentWithCoordinates: boolean;
  };
  geometry: {
    type: 'Point' | 'Polygon' | 'MultiPolygon';
    coordinates: number[] | number[][] | number[][][];
  };
}

export interface DrillState {
  currentLevel: number;
  parentId: string | null;
  parentName: string | null;
  breadcrumbs: Array<{
    id: string;
    name: string;
    level: number;
  }>;
}

export interface LevelBorderColor {
  level: number;
  color: { r: number; g: number; b: number; a: number };
  width?: number;
}

export type AggregationMethod =
  | 'none'
  | 'sum'
  | 'average'
  | 'max'
  | 'min'
  | 'count'
  | 'latest';
export type MapCornerPosition =
  | 'topleft'
  | 'top'
  | 'topright'
  | 'left'
  | 'right'
  | 'bottomleft'
  | 'bottom'
  | 'bottomright';

export type LegendDisplayType =
  | 'vertical_list'
  | 'horizontal_chips'
  | 'compact';

export type CompassStyle = 'north_badge' | 'arrow_north' | 'minimal_n';
export type BoundaryFocusMaskStyle = 'off' | 'light' | 'dark' | 'transparent';
export type BasemapStyle =
  | 'none'
  | 'osmLight'
  | 'osm'
  | 'dark'
  | 'terrain'
  | 'naturalEsri'
  | 'satellite';
export type LegendType =
  | 'auto'
  | 'equal_interval'
  | 'quantile'
  | 'manual'
  | 'staged';

export interface DHIS2LegendItem {
  id?: string | null;
  label?: string | null;
  startValue?: number | null;
  endValue?: number | null;
  color: string;
}

export interface DHIS2LegendDefinition {
  source?: string;
  setId?: string | null;
  setName?: string | null;
  min?: number | null;
  max?: number | null;
  items: DHIS2LegendItem[];
}

export interface DHIS2DatasourceColumn {
  column_name?: string;
  verbose_name?: string;
  extra?: unknown;
}

export interface DHIS2LoaderColumnDefinition {
  dataIndex?: string;
  key?: string;
  title?: string;
  de_id?: string;
}

export interface DHIS2MapProps {
  width: number;
  height: number;
  chartTitle?: string;
  chartSubtitle?: string;
  chartTitleColor?: { r: number; g: number; b: number; a?: number };
  chartSubtitleColor?: { r: number; g: number; b: number; a?: number };
  chartTitleAlign?: 'left' | 'center';
  data: Record<string, any>[];
  databaseId: number;
  isStagedLocalDataset?: boolean;
  stagedDatasetId?: number;
  sourceInstanceIds?: number[];
  orgUnitColumn: string;
  metric: string;
  metricLabel?: string;
  primaryBoundaryLevel?: number;
  aggregationMethod?: AggregationMethod;
  boundaryLevels: number[];
  boundaryLevelLabels?: Record<number, string>;
  boundaryLevelColumns?: Record<number, string>;
  enableDrill: boolean;
  colorScheme: string;
  linearColorScheme?: string;
  useLinearColorScheme?: boolean;
  chartBackgroundColor?: string;
  transparentCardContainer?: boolean;
  boundaryFocusMaskStyle?: BoundaryFocusMaskStyle;
  basemapStyle?: BasemapStyle;
  opacity: number;
  strokeColor: { r: number; g: number; b: number; a: number };
  strokeWidth: number;
  autoThemeBorders?: boolean;
  levelBorderColors?: LevelBorderColor[];
  showAllBoundaries?: boolean;
  focusSelectedBoundaryWithChildren?: boolean;
  styleUnselectedAreas?: boolean;
  unselectedAreaFillColor?: { r: number; g: number; b: number; a: number };
  unselectedAreaFillOpacity?: number;
  unselectedAreaBorderColor?: { r: number; g: number; b: number; a: number };
  unselectedAreaBorderWidth?: number;
  showLabels: boolean;
  labelType: 'name' | 'value' | 'name_value' | 'percent';
  labelFontSize: number;
  labelTextColor?: string;
  showLegend: boolean;
  legendPosition: MapCornerPosition;
  legendDisplayType?: LegendDisplayType;
  legendFontSize?: number;
  mapDescription?: string;
  legendClasses: number;
  legendType?: LegendType;
  legendMin?: number;
  legendMax?: number;
  manualBreaks?: number[];
  manualColors?: string[];
  stagedLegendDefinition?: DHIS2LegendDefinition;
  stagedLegendColumn?: string;
  stagedLegendMetric?: string;
  legendReverseColors?: boolean;
  legendNoDataColor?: { r: number; g: number; b: number; a: number };
  tooltipColumns: string[];
  hideQuickFilters?: boolean;
  onDrillDown?: (orgUnitId: string, orgUnitName: string) => void;
  setDataMask?: (dataMask: any) => void;
  activeFilters?: Array<{
    col: string;
    op: string;
    val: any;
  }>;
  dashboardFilters?: Array<{
    col: string;
    op: string;
    val: any;
  }>;
  nativeFilters?: Record<string, any>;
  // DHIS2 specific props for fallback data fetching
  datasetSql?: string;
  isDHIS2Dataset?: boolean;
  datasetId?: number;
  chartId?: number;
  dashboardId?: number;
  datasourceColumns?: DHIS2DatasourceColumn[];
  // Boundary loading method: 'geoFeatures' (default), 'geoJSON', or local Uganda geojson
  boundaryLoadMethod?: 'geoFeatures' | 'geoJSON' | 'ug_geojson';
  // Compass
  compassVisible?: boolean;
  compassPosition?: MapCornerPosition;
  compassStyle?: CompassStyle;
  ouHierarchyColumns?: string[];
  periodColumns?: string[];
  // When true, render the period data-zoom slider below the map; the slider
  // window selects which periods are aggregated into the polygon values.
  showPeriodSlider?: boolean;
  // Milliseconds between steps when the period slider's play button animates.
  periodSliderPlaySpeed?: number;
  // 'choropleth' fills areas by value; 'bubble' draws value-sized circles.
  mapRenderMode?: 'choropleth' | 'bubble';
  // Circle radius range (px) for bubble mode.
  bubbleLowRadius?: number;
  bubbleHighRadius?: number;
  // Flexibility + fallback banner (G16/G28 + flex contract).
  metricFallbackState?: {
    active: boolean;
    reason: 'missing_metric' | 'unresolved_metric' | null;
    message: string;
  };
  availableMetricLabels?: string[];
  activeMetricIndex?: number;
}

export interface ThematicLayerConfig {
  boundaries: BoundaryFeature[];
  metric: string;
  colorScale: (value: number) => string;
  opacity: number;
  strokeColor: string;
  strokeWidth: number;
}

export interface FacilityData {
  id: string;
  name: string;
  coordinates: {
    lat: number;
    lng: number;
  } | null;
  level: number;
  parentId: string;
}

export interface MapLegendBreak {
  min: number;
  max: number;
  color: string;
  label: string;
}
