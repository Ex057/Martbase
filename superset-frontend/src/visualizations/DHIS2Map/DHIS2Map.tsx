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

import {
  useEffect,
  useState,
  useCallback,
  useMemo,
  useRef,
  ReactElement,
  FC,
} from 'react';
import {
  styled,
  SupersetClient,
  t,
  formatDHIS2Period,
} from '@superset-ui/core';
import PeriodDataZoom from './components/PeriodDataZoom';
import BubbleLayer from './components/BubbleLayer';
import LabelLayer from './components/LabelLayer';
import { Spin } from 'antd';
import { FilterOutlined } from '@ant-design/icons';
import { MapContainer, GeoJSON, useMap } from 'react-leaflet';
// @ts-ignore - react-leaflet types
import L from 'leaflet';
// @ts-ignore - leaflet styles
import 'leaflet/dist/leaflet.css';

// Ensure critical Leaflet CSS is injected at runtime (fixes production build issue
// where entry CSS may not load, causing panes to have position:static instead of absolute)
if (typeof document !== 'undefined') {
  const leafletStyles = document.getElementById('leaflet-critical-css');
  if (!leafletStyles) {
    const style = document.createElement('style');
    style.id = 'leaflet-critical-css';
    style.textContent = `
      .leaflet-pane, .leaflet-tile, .leaflet-marker-icon, .leaflet-marker-shadow,
      .leaflet-tile-container, .leaflet-pane > svg, .leaflet-pane > canvas,
      .leaflet-zoom-box, .leaflet-image-layer, .leaflet-layer {
        position: absolute;
        left: 0;
        top: 0;
      }
      .leaflet-container {
        overflow: hidden;
      }
      .leaflet-tile, .leaflet-marker-icon, .leaflet-marker-shadow {
        -webkit-user-select: none;
        -moz-user-select: none;
        user-select: none;
        -webkit-user-drag: none;
      }
      .leaflet-tile-pane { z-index: 200; }
      .leaflet-overlay-pane { z-index: 400; }
      .leaflet-shadow-pane { z-index: 500; }
      .leaflet-marker-pane { z-index: 600; }
      .leaflet-tooltip-pane { z-index: 650; }
      .leaflet-popup-pane { z-index: 700; }
      .leaflet-map-pane canvas { z-index: 100; }
      .leaflet-map-pane svg { z-index: 200; }

      /* Interaction + tooltip rules from leaflet.css that this critical subset
         omitted. Without them the SVG boundary paths don't receive mouse events
         (so hover never fires even though a tooltip is bound), and an opened
         tooltip has no box styling. */
      .leaflet-pane > svg path.leaflet-interactive,
      .leaflet-pane > canvas {
        pointer-events: auto;
        pointer-events: visiblePainted;
      }
      .leaflet-interactive {
        cursor: pointer;
      }
      .leaflet-tooltip {
        position: absolute;
        padding: 6px 8px;
        background-color: #fff;
        border: 1px solid #fff;
        border-radius: 3px;
        color: #222;
        white-space: nowrap;
        pointer-events: none;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.4);
      }
      .leaflet-tooltip-pane { pointer-events: none; }
    `;
    document.head.appendChild(style);
  }
}
import {
  clearGeoFeatureCache,
  GeoFeatureLoadResult,
  loadDHIS2GeoFeatures,
  DHIS2GeoJSONFeature,
} from 'src/utils/dhis2GeoFeatureLoader';
import { syncDHIS2LegendSchemesForDatabase } from 'src/utils/dhis2LegendColorSchemes';
import { colorValueToCss } from 'src/utils/colorValue';
import {
  AggregationMethod,
  BoundaryFocusMaskStyle,
  CompassStyle,
  DHIS2DatasourceColumn,
  DHIS2LegendDefinition,
  DHIS2MapProps,
  BoundaryFeature,
  DHIS2LoaderColumnDefinition,
  DrillState,
  LegendDisplayType,
} from './types';
import { DHIS2DataLoader } from './dhis2DataLoader';
import {
  resolveEffectiveBoundaryLevels,
  resolvePrimaryBoundaryLevel,
} from './boundaryLevels';
import {
  FocusedBoundaryRequest,
  resolveFocusedBoundaryRequest,
  resolveFocusedDataLevel,
} from './focusMode';
import LegendPanel, { computeLegendItems } from './components/LegendPanel';
import MapCompass from './components/MapCompass';
import DrillControls from './components/DrillControls';
import {
  EXPORT_HIDE_ATTRIBUTE,
  MAP_EXPORTING_CLASS,
} from '../mapExport/constants';
import {
  MAP_EXPORT_ID_ATTRIBUTE,
  registerMapExporter,
  unregisterMapExporter,
  useMapExportId,
} from '../mapExport/registry';
import { countFeaturesPerClass } from '../mapExport/legendCounts';
import type { MapExportSpec } from '../mapExport/types';
import DataPreviewPanel from './components/DataPreviewPanel';
import FiltersPanel from './components/FiltersPanel';
import {
  BASE_MAPS,
  BaseMapLayer,
  BaseMapSelector,
  BaseMapType,
} from './components/BaseMaps';
import {
  buildLegendEntries,
  getColorScale,
  formatValue,
  calculateBounds,
  getMapFitViewportConfig,
  filterValidFeatures,
  darkenColor,
  buildOrgUnitMatchKeys,
  getLegendRangeFromDefinition,
  normalizeOrgUnitMatchKey,
  getRadiusScale,
} from './utils';
import {
  getStagedDatasetIdFromSql,
  hasDHIS2SqlComment,
  hasStagedLocalServingSql,
  hasActiveGeographyFilter,
  resolveDHIS2MapData,
  resolveDisplayedBoundaries,
  resolveViewportFocusBoundaries,
  shouldLoadStagedLocalFocusData,
  shouldResolveDHIS2DatasetSql,
  shouldUseDHIS2LoaderData,
} from './dataMode';
import {
  buildFocusedStagedLocalAggregateQuery,
  buildFocusedStagedLocalQueryFilters,
  buildHierarchyColumns,
  serializeStagedLocalQueryFilters,
} from './stagedLocalFilters';
import {
  resolveLoaderDimensionColumnName,
  resolveLoaderMetricColumnName,
  resolveQueryDimensionColumnName,
  resolveQueryMetricColumnName,
} from './loaderColumns';
import { sanitizeDHIS2ColumnName } from '../../features/datasets/AddDataset/DHIS2ParameterBuilder/sanitize';
import { resolveDhis2PeriodColumn } from './periodColumnResolver';
import ugandaGeoJson from '../../../plugins/legacy-plugin-chart-country-map/src/countries/uganda.geojson';

/* eslint-disable theme-colors/no-literal-colors */

function parseColumnExtra(extra: unknown): Record<string, any> | undefined {
  if (!extra) return undefined;
  if (typeof extra === 'string') {
    try {
      return JSON.parse(extra);
    } catch {
      return undefined;
    }
  }
  if (typeof extra === 'object') return extra as Record<string, any>;
  return undefined;
}

// Use hardcoded values for map styling to avoid theme context issues
// These are legitimate map styling values, not UI theming
const MapWrapper = styled.div<{ $transparentCardContainer?: boolean }>`
  width: 100%;
  height: 100%;
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 0;
  isolation: isolate;
  z-index: 0;
  background: ${({ $transparentCardContainer }) =>
    $transparentCardContainer ? 'transparent' : 'inherit'};
  border: ${({ $transparentCardContainer }) =>
    $transparentCardContainer ? 'none' : 'inherit'};
  box-shadow: ${({ $transparentCardContainer }) =>
    $transparentCardContainer ? 'none' : 'inherit'};

  /*
    Applied by the image exporter while it rasterises the Leaflet canvas.
    Everything marked screen-only — zoom buttons, the focus button, the basemap
    picker, the Leaflet attribution control — is dropped so the export can
    compose its own title/legend/scale-bar furniture instead. All of these are
    absolutely positioned, so hiding them cannot resize the map container.
  */
  &.${MAP_EXPORTING_CLASS} [${EXPORT_HIDE_ATTRIBUTE}],
  &.${MAP_EXPORTING_CLASS} .leaflet-control-container,
  /* Transient hover chrome — the permanent value labels (.map-label,
     .dhis2-bubble-value-label) are data and must survive. */
  &.${MAP_EXPORTING_CLASS} .dhis2-map-tooltip-container,
  &.${MAP_EXPORTING_CLASS} .leaflet-popup {
    display: none !important;
  }
`;

const MapCanvas = styled.div<{ $backgroundColor?: string }>`
  position: relative;
  flex: 1 1 0;
  min-height: 0;
  overflow: hidden;
  background: ${({ $backgroundColor }) => $backgroundColor || '#ffffff'};

  .leaflet-container {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    background: ${({ $backgroundColor }) => $backgroundColor || '#ffffff'};
  }

  /* Ensure tiles render without gaps */
  .leaflet-tile-container img,
  .leaflet-tile {
    image-rendering: -webkit-optimize-contrast;
    -webkit-backface-visibility: hidden;
    backface-visibility: hidden;
  }

  .leaflet-tile-pane {
    will-change: transform;
  }

  .leaflet-container .leaflet-interactive:focus,
  .leaflet-container .leaflet-interactive:focus-visible,
  .leaflet-container svg path:focus,
  .leaflet-container svg path:focus-visible {
    outline: none;
  }

  .map-label {
    background: transparent;
    border: none;
    box-shadow: none;
    font-weight: 500;
    pointer-events: none;
    text-shadow:
      1px 1px 1px #ffffff,
      -1px -1px 1px #ffffff,
      1px -1px 1px #ffffff,
      -1px 1px 1px #ffffff;
  }

  /* Permanent value label centred on each bubble in bubble-map mode. */
  .dhis2-bubble-value-label,
  .dhis2-bubble-value-label.leaflet-tooltip {
    background: transparent;
    border: none;
    box-shadow: none;
    padding: 0;
    margin: 0;
    font-size: 11px;
    font-weight: 600;
    color: #1f2937;
    pointer-events: none;
    text-shadow:
      1px 1px 1px #ffffff,
      -1px -1px 1px #ffffff,
      1px -1px 1px #ffffff,
      -1px 1px 1px #ffffff;
  }
  .dhis2-bubble-value-label.leaflet-tooltip::before {
    display: none;
  }

  .dhis2-map-tooltip-container {
    pointer-events: none;
  }

  .map-loading-overlay {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(255, 255, 255, 0.85);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-direction: column;
    gap: 16px;
    z-index: 4;
  }

  .map-error-message {
    position: absolute;
    top: 8px;
    right: 8px;
    background: var(--pro-error);
    color: #ffffff;
    padding: 8px 16px;
    border-radius: var(--pro-radius-sm, 6px);
    z-index: 4;
    font-family: var(--pro-font-family, 'Inter', sans-serif);
    font-size: 13px;
    box-shadow: var(--pro-shadow-md, 0 4px 12px rgba(0, 0, 0, 0.15));
  }

  .map-zoom-controls {
    position: absolute;
    top: 14px;
    left: 14px;
    z-index: 1002;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border: 1px solid rgba(15, 23, 42, 0.16);
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.96);
    box-shadow: 0 4px 14px rgba(15, 23, 42, 0.18);
  }

  .map-aim-button {
    position: absolute;
    top: 102px;
    left: 14px;
    z-index: 1002;
    width: 38px;
    height: 38px;
    border: 1px solid rgba(15, 23, 42, 0.16);
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.96);
    box-shadow: 0 4px 14px rgba(15, 23, 42, 0.18);
  }

  .map-zoom-button {
    width: 38px;
    height: 38px;
    border: 0;
    border-bottom: 1px solid rgba(15, 23, 42, 0.08);
    background: transparent;
    color: #0f172a;
    cursor: pointer;
    font-size: 22px;
    line-height: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0;

    &:last-child {
      border-bottom: 0;
    }

    &:hover {
      background: rgba(241, 245, 249, 0.95);
    }
  }

  .map-aim-button.map-zoom-button {
    border-bottom: 0;
  }

  .map-aim-icon {
    width: 18px;
    height: 18px;
    color: #0f172a;
  }

  .map-interaction-overlay {
    position: absolute;
    inset: 0;
    z-index: 3;
    background: rgba(255, 255, 255, 0.55);
    display: flex;
    align-items: center;
    justify-content: center;
    pointer-events: auto;
    font-size: 12px;
    font-weight: 500;
    color: var(--pro-text-primary);
    font-family: var(--pro-font-family, 'Inter', sans-serif);
  }
`;

const FloatingActionButton = styled.button<{ $active?: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 6px;
  border: 1px solid
    ${({ $active }) => ($active ? 'var(--pro-accent)' : 'var(--pro-border)')};
  background: ${({ $active }) =>
    $active ? 'var(--pro-accent)' : 'var(--pro-bg-card)'};
  color: ${({ $active }) =>
    $active ? '#ffffff' : 'var(--pro-text-secondary)'};
  cursor: pointer;
  font-size: 11px;
  font-weight: 600;
  box-shadow: var(--pro-shadow-sm, 0 1px 3px rgba(0, 0, 0, 0.06));
  transition:
    background 0.15s ease,
    box-shadow 0.15s ease;

  &:hover {
    background: ${({ $active }) =>
      $active ? 'var(--pro-accent-hover)' : 'var(--pro-bg-canvas)'};
    box-shadow: var(--pro-shadow-md, 0 4px 12px rgba(0, 0, 0, 0.08));
  }
`;

const FloatingControls = styled.div`
  position: absolute;
  left: 12px;
  bottom: 12px;
  z-index: 1003;
  display: flex;
  gap: 8px;
`;

const QuickFiltersOverlay = styled.div`
  position: absolute;
  left: 10px;
  right: 10px;
  bottom: 48px;
  z-index: 1004;
  pointer-events: none;

  > * {
    pointer-events: auto;
  }
`;
/* eslint-enable theme-colors/no-literal-colors */

// The fit is always synchronous (non-animated): an animated fitBounds runs for
// ~350ms, and if an invalidateSize (ResizeObserver / prop-resize) lands
// mid-animation Leaflet recomputes the pixel origin and the tiles/vector panes
// scatter. A synchronous fit closes that race.
function fitMapToBoundaries(
  map: L.Map,
  boundaries: BoundaryFeature[],
  viewportWidth: number,
  viewportHeight: number,
): boolean {
  const bounds = calculateBounds(boundaries);

  if (!bounds || !bounds.isValid()) {
    return false;
  }

  const applyFit = () => {
    const size = map.getSize();
    // Use actual map canvas dimensions. Fall back to viewport props only
    // when the map container has no size yet (e.g. first render before layout).
    const fitConfig = getMapFitViewportConfig(
      size.x > 0 ? size.x : viewportWidth,
      size.y > 0 ? size.y : viewportHeight,
      {},
    );

    map.fitBounds(bounds, {
      paddingTopLeft: fitConfig.paddingTopLeft,
      paddingBottomRight: fitConfig.paddingBottomRight,
      maxZoom: fitConfig.maxZoom,
      animate: false,
    });
  };

  map.invalidateSize({ pan: false });
  applyFit();

  // Re-fit after the browser has settled layout, so a container that was still
  // sizing on the first pass ends up correctly framed.
  requestAnimationFrame(() => {
    map.invalidateSize({ pan: false });
    applyFit();
  });

  return true;
}

// Component to auto-fit map bounds when boundaries change
interface MapAutoFocusProps {
  boundaries: BoundaryFeature[];
  enabled: boolean;
  viewportWidth: number;
  viewportHeight: number;
  layoutSignature?: string;
}

function MapAutoFocus({
  boundaries,
  enabled,
  viewportWidth,
  viewportHeight,
  layoutSignature,
}: MapAutoFocusProps): ReactElement | null {
  const map = useMap();
  // Use refs to track state without causing re-renders
  const lastFocusSignatureRef = useRef<string>('');
  const focusTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Create a stable key from boundary IDs to detect actual changes
  const boundaryIdsKey = useMemo(
    () =>
      boundaries
        .map(b => b.id)
        .sort()
        .join(','),
    [boundaries],
  );
  const viewportSignature = useMemo(
    () =>
      `${Math.max(0, Math.round(viewportWidth || 0))}x${Math.max(
        0,
        Math.round(viewportHeight || 0),
      )}`,
    [viewportHeight, viewportWidth],
  );
  const focusSignature = useMemo(
    () =>
      `${boundaryIdsKey}|${viewportSignature}|${layoutSignature || 'default'}`,
    [boundaryIdsKey, layoutSignature, viewportSignature],
  );

  useEffect(() => {
    // Only auto-focus if:
    // 1. We're enabled (not loading)
    // 2. We have boundaries
    // 3. The boundary set or viewport size has actually changed
    // 4. We haven't already focused on this exact combination
    const boundariesChanged = focusSignature !== lastFocusSignatureRef.current;
    const shouldFocus =
      enabled && boundaries.length > 0 && map && boundariesChanged;

    if (!shouldFocus) {
      return undefined;
    }

    // Clear any pending timeout
    if (focusTimeoutRef.current) {
      clearTimeout(focusTimeoutRef.current);
    }

    // Small delay to ensure map is fully initialized
    focusTimeoutRef.current = setTimeout(() => {
      try {
        if (
          fitMapToBoundaries(map, boundaries, viewportWidth, viewportHeight)
        ) {
          // Mark that we've focused on this boundary set + viewport size
          lastFocusSignatureRef.current = focusSignature;
        } else {
          // eslint-disable-next-line no-console
          console.warn('[MapAutoFocus] Calculated bounds are invalid');
        }
      } catch (err) {
        // eslint-disable-next-line no-console
        console.warn('[MapAutoFocus] Failed to auto-focus map:', err);
      }
    }, 100);

    return () => {
      if (focusTimeoutRef.current) {
        clearTimeout(focusTimeoutRef.current);
      }
    };
    // Use stable signatures instead of raw arrays to prevent infinite loops
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, focusSignature, map, viewportHeight, viewportWidth]);

  return null;
}

interface BoundaryMaskProps {
  boundaries: BoundaryFeature[];
  enabled: boolean;
  maskStyle?: BoundaryFocusMaskStyle;
}

function MapInstanceBridge({
  onReady,
  width,
  height,
}: {
  onReady: (map: L.Map) => void;
  width: number;
  height: number;
}): ReactElement | null {
  const map = useMap();

  useEffect(() => {
    onReady(map);
  }, [map, onReady]);

  // rAF-throttled invalidateSize, shared by the ResizeObserver and the
  // prop-driven effect below.
  const invalidateRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const container = map.getContainer();
    let animationFrame: number | null = null;
    const invalidate = () => {
      if (animationFrame !== null) {
        cancelAnimationFrame(animationFrame);
      }
      animationFrame = requestAnimationFrame(() => {
        map.invalidateSize({ pan: false });
        animationFrame = null;
      });
    };
    invalidateRef.current = invalidate;

    invalidate();
    const timeout = window.setTimeout(invalidate, 250);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(invalidate)
        : null;
    resizeObserver?.observe(container);

    return () => {
      window.clearTimeout(timeout);
      if (animationFrame !== null) {
        cancelAnimationFrame(animationFrame);
      }
      resizeObserver?.disconnect();
      invalidateRef.current = null;
    };
  }, [map]);

  // React to the Superset width/height props directly. The ResizeObserver
  // eventually catches flex-driven resizes, but reacting to the props too makes
  // sizing deterministic — it removes the mount-time 0px race (map initialised
  // before the container was measured) instead of relying on the 250ms guess.
  useEffect(() => {
    invalidateRef.current?.();
  }, [width, height]);

  return null;
}

function BoundaryMask({
  boundaries,
  enabled,
  maskStyle = 'light',
}: BoundaryMaskProps): ReactElement | null {
  const map = useMap();
  const [paneReady, setPaneReady] = useState(false);

  const extractOuterRings = useCallback(
    (feature: BoundaryFeature): number[][][] => {
      const { geometry } = feature;
      if (!geometry || !geometry.coordinates) {
        return [];
      }
      if (geometry.type === 'Polygon') {
        const coords = geometry.coordinates as number[][][];
        return coords && coords[0] ? [coords[0]] : [];
      }
      if (geometry.type === 'MultiPolygon') {
        const coords = geometry.coordinates as unknown as number[][][][];
        return coords.map(poly => poly[0]).filter(Boolean);
      }
      return [];
    },
    [],
  );

  const maskFeature = useMemo(() => {
    if (!enabled || boundaries.length === 0) {
      return null;
    }

    const outerRing = [
      [-180, 90],
      [180, 90],
      [180, -90],
      [-180, -90],
      [-180, 90],
    ];

    const innerRings = boundaries.flatMap(feature =>
      extractOuterRings(feature),
    );
    if (innerRings.length === 0) {
      return null;
    }

    return {
      type: 'Feature' as const,
      geometry: {
        type: 'Polygon' as const,
        coordinates: [outerRing, ...innerRings],
      },
      properties: {},
    };
  }, [boundaries, enabled, extractOuterRings]);

  useEffect(() => {
    if (!enabled || !map) {
      setPaneReady(false);
      return;
    }

    const paneName = 'dhis2MaskPane';
    let pane = map.getPane(paneName);
    if (!pane) {
      pane = map.createPane(paneName);
      pane.style.zIndex = '250';
      pane.style.pointerEvents = 'none';
    }
    setPaneReady(true);
  }, [enabled, map]);

  if (!maskFeature || !paneReady) {
    return null;
  }

  return (
    <GeoJSON
      data={maskFeature as any}
      style={() => {
        if (maskStyle === 'transparent') {
          return {
            fillColor: 'transparent',
            fillOpacity: 0,
            color: 'transparent',
            weight: 0,
          };
        }
        if (maskStyle === 'dark') {
          return {
            fillColor: '#0f172a',
            fillOpacity: 0.45,
            color: 'transparent',
            weight: 0,
          };
        }
        return {
          fillColor: '#ffffff',
          fillOpacity: 0.45,
          color: 'transparent',
          weight: 0,
        };
      }}
      pane="dhis2MaskPane"
    />
  );
}

// Component for manual focus button
function FocusButton({
  boundaries,
}: {
  boundaries: BoundaryFeature[];
}): ReactElement | null {
  const map = useMap();

  const handleFocus = () => {
    if (boundaries.length > 0 && map) {
      try {
        fitMapToBoundaries(map, boundaries, map.getSize().x, map.getSize().y);
      } catch (err) {
        // eslint-disable-next-line no-console
        console.warn('Failed to focus map:', err);
      }
    }
  };

  return (
    <button
      className="map-aim-button map-zoom-button"
      {...{ [EXPORT_HIDE_ATTRIBUTE]: '' }}
      onClick={handleFocus}
      aria-label={t('Aim map at visible boundaries')}
      title={t('Aim map at visible boundaries')}
      type="button"
    >
      <svg
        className="map-aim-icon"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="5" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="12" cy="12" r="1.8" fill="currentColor" />
        <path
          d="M12 2.5V6.25M12 17.75V21.5M2.5 12H6.25M17.75 12H21.5"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    </button>
  );
}

function MapZoomButtons(): ReactElement | null {
  const map = useMap();

  return (
    <div className="map-zoom-controls" {...{ [EXPORT_HIDE_ATTRIBUTE]: '' }}>
      <button
        className="map-zoom-button"
        title="Zoom in"
        type="button"
        onClick={() => map.zoomIn(1)}
      >
        +
      </button>
      <button
        className="map-zoom-button"
        title="Zoom out"
        type="button"
        onClick={() => map.zoomOut(1)}
      >
        -
      </button>
    </div>
  );
}

// Custom GeoJSON component that properly updates styles
// react-leaflet v3 has issues with dynamic style updates, so we manually call setStyle
interface DynamicGeoJSONProps {
  data: any;
  style: (feature: any) => any;
  onEachFeature: (feature: any, layer: any) => void;
  styleKey: string; // Used to detect when style function changes
}

type DHIS2GeoJsonLayer = L.Layer & {
  feature?: BoundaryFeature;
  getTooltip?: () => L.Tooltip | undefined;
  unbindTooltip?: () => void;
};

const DynamicGeoJSON: FC<DynamicGeoJSONProps> = ({
  data,
  style,
  onEachFeature,
  styleKey,
}) => {
  const geoJsonRef = useRef<L.GeoJSON | null>(null);
  const prevStyleKeyRef = useRef<string>(styleKey);
  const prevStyleRef = useRef(style);
  const prevOnEachFeatureRef = useRef(onEachFeature);

  const clearLayerBindings = useCallback((layer: DHIS2GeoJsonLayer) => {
    layer.off();
    if (layer.getTooltip?.()) {
      layer.unbindTooltip?.();
    }
  }, []);

  // Update styles when styleKey changes
  useEffect(() => {
    const styleChanged =
      prevStyleKeyRef.current !== styleKey || prevStyleRef.current !== style;
    // Rebind handlers/tooltips only when the binding callback identity changes.
    // Hover/selection style updates should not churn layer bindings, otherwise
    // tooltips can flicker due to repeated unbind/rebind cycles.
    const bindingsChanged = prevOnEachFeatureRef.current !== onEachFeature;
    if (geoJsonRef.current && (styleChanged || bindingsChanged)) {
      prevStyleKeyRef.current = styleKey;
      prevStyleRef.current = style;
      prevOnEachFeatureRef.current = onEachFeature;

      // Force style re-application
      geoJsonRef.current.setStyle(style as any);

      if (bindingsChanged) {
        // Also update tooltips and event handlers by re-creating them
        geoJsonRef.current.eachLayer((layer: DHIS2GeoJsonLayer) => {
          const { feature } = layer;
          if (feature && onEachFeature) {
            clearLayerBindings(layer);
            onEachFeature(feature, layer);
          }
        });
      }
    }
  }, [clearLayerBindings, styleKey, style, onEachFeature]);

  useEffect(
    () => () => {
      geoJsonRef.current?.eachLayer((layer: DHIS2GeoJsonLayer) => {
        clearLayerBindings(layer);
      });
    },
    [clearLayerBindings],
  );

  // Add error boundary for GeoJSON rendering
  if (!data || !data.features || data.features.length === 0) {
    console.warn('[DynamicGeoJSON] No features to render');
    return null;
  }

  return (
    <GeoJSON
      ref={geoJsonRef}
      data={data}
      style={style}
      onEachFeature={onEachFeature}
      key={`geojson-${styleKey}`} // Force re-render when style changes
    />
  );
};

function convertToBoundaryFeatures(
  geoFeatures: DHIS2GeoJSONFeature[],
): BoundaryFeature[] {
  const convertedFeatures: BoundaryFeature[] = geoFeatures
    .filter(
      feature =>
        feature.geometry && feature.geometry.coordinates && feature.properties,
    )
    .map(feature => ({
      type: 'Feature' as const,
      id: feature.id,
      properties: {
        id: feature.properties.id || feature.id,
        name: feature.properties.name || feature.id,
        level: feature.properties.level || 1,
        parentId: feature.properties.parent || '',
        parentName: feature.properties.parentName || '',
        hasChildrenWithCoordinates:
          feature.properties.hasCoordinatesDown ?? true,
        hasParentWithCoordinates: feature.properties.hasCoordinatesUp ?? true,
      },
      geometry: feature.geometry,
    }));

  return filterValidFeatures(convertedFeatures);
}

function buildBoundaryFeaturesFromUgandaGeoJson(
  levels: number[],
): BoundaryFeature[] {
  const targetLevel = levels[0] || 2;
  const features = Array.isArray((ugandaGeoJson as any)?.features)
    ? (ugandaGeoJson as any).features
    : [];

  const convertedFeatures: BoundaryFeature[] = features
    .filter((feature: any) => feature?.geometry && feature?.properties)
    .map((feature: any, index: number) => {
      const isoCode = String(feature.properties?.ISO || `UG-${index}`);
      const districtName = String(feature.properties?.NAME_1 || isoCode);
      return {
        type: 'Feature' as const,
        id: isoCode,
        properties: {
          id: isoCode,
          name: districtName,
          level: targetLevel,
          parentId: '',
          parentName: '',
          hasChildrenWithCoordinates: false,
          hasParentWithCoordinates: true,
        },
        geometry: feature.geometry,
      };
    });

  return filterValidFeatures(convertedFeatures);
}

function buildAggregatedValueMaps(options: {
  rows: Record<string, any>[];
  requestedOrgUnitColumn: string;
  metric: string;
  aggregationMethod: AggregationMethod;
  actualOrgUnitColumn?: string;
  actualMetricColumn?: string;
  datasourceColumns?: DHIS2DatasourceColumn[];
  ouLevelFilter?: number;
}) {
  const {
    rows,
    requestedOrgUnitColumn,
    metric,
    aggregationMethod,
    actualOrgUnitColumn,
    actualMetricColumn,
    datasourceColumns = [],
    ouLevelFilter,
  } = options;
  const metricMapById = new Map<string, number>();
  const metricMapByName = new Map<string, number>();
  const orgUnitData = new Map<string, number[]>();

  if (!rows.length) {
    console.warn('[buildAggregatedValueMaps] No rows to aggregate');
    return {
      dataMap: metricMapById,
      dataMapByName: metricMapByName,
    };
  }

  const availableColumns = Object.keys(rows[0]);
  const actualOrgUnitCol =
    (actualOrgUnitColumn && availableColumns.includes(actualOrgUnitColumn)
      ? actualOrgUnitColumn
      : undefined) ||
    resolveQueryDimensionColumnName({
      requestedColumn: requestedOrgUnitColumn,
      datasourceColumns,
      availableColumns,
    }) ||
    resolveLoaderDimensionColumnName({
      requestedColumn: requestedOrgUnitColumn,
      datasourceColumns,
      availableColumns,
    });
  const actualMetricCol =
    (actualMetricColumn && availableColumns.includes(actualMetricColumn)
      ? actualMetricColumn
      : undefined) ||
    resolveQueryMetricColumnName({
      metric,
      datasourceColumns,
      availableColumns,
      rows,
    }) ||
    resolveLoaderMetricColumnName({
      metric,
      datasourceColumns,
      availableColumns,
    });

  if (!actualOrgUnitCol || !actualMetricCol) {
    return {
      dataMap: metricMapById,
      dataMapByName: metricMapByName,
    };
  }

  // Find ou_level column for filtering
  const ouLevelColName =
    ouLevelFilter !== undefined
      ? availableColumns.find(col => {
          const datasourceCol = datasourceColumns.find(
            c => c.column_name === col,
          );
          const extra = parseColumnExtra(datasourceCol?.extra);
          return extra?.dhis2_is_ou_level === true;
        })
      : undefined;

  rows.forEach(row => {
    // If a level filter is requested and the row has a level, skip rows that
    // don't match the target level. This prevents double-counting across levels
    // when data exists at multiple OU levels.
    // Guard: treat null/undefined ou_level as "unknown level" — include the row
    // rather than filtering it out. NULL ou_level is common in DuckDB serving
    // tables when the DHIS2 analytics API omits the level field. Incorrectly
    // treating null as level 0 would skip ALL rows, producing "No Data".
    if (ouLevelFilter !== undefined && ouLevelColName) {
      const rawLevel = row[ouLevelColName];
      if (rawLevel !== null && rawLevel !== undefined) {
        const rowLevel = Number(rawLevel);
        if (Number.isFinite(rowLevel) && rowLevel !== ouLevelFilter) {
          return;
        }
      }
      // null/undefined ou_level: cannot determine level → include the row
    }

    const orgUnitValue = row[actualOrgUnitCol];
    const metricValue = row[actualMetricCol];

    if (orgUnitValue === undefined || orgUnitValue === null) {
      return;
    }

    // Treat NULL/blank metric values as "no data" rather than 0, so a period
    // with no value for an area shows as no-data instead of a misleading zero.
    if (
      metricValue === undefined ||
      metricValue === null ||
      metricValue === ''
    ) {
      return;
    }

    const id = String(orgUnitValue).trim();
    const numValue = Number(metricValue);
    if (!id || Number.isNaN(numValue)) {
      return;
    }

    const values = orgUnitData.get(id) || [];
    values.push(numValue);
    orgUnitData.set(id, values);
  });

  orgUnitData.forEach((values, id) => {
    let aggregatedValue: number;
    switch (aggregationMethod) {
      case 'none':
        aggregatedValue = values[values.length - 1];
        break;
      case 'sum':
        aggregatedValue = values.reduce((left, right) => left + right, 0);
        break;
      case 'average':
        aggregatedValue =
          values.reduce((left, right) => left + right, 0) / values.length;
        break;
      case 'max':
        aggregatedValue = Math.max(...values);
        break;
      case 'min':
        aggregatedValue = Math.min(...values);
        break;
      case 'count':
        aggregatedValue = values.length;
        break;
      case 'latest':
        aggregatedValue = values[values.length - 1];
        break;
      default:
        aggregatedValue = values.reduce((left, right) => left + right, 0);
    }

    metricMapById.set(id, aggregatedValue);
    buildOrgUnitMatchKeys(id).forEach(key => {
      if (!metricMapByName.has(key)) {
        metricMapByName.set(key, aggregatedValue);
      }
    });
  });

  return {
    dataMap: metricMapById,
    dataMapByName: metricMapByName,
  };
}

function resolveFeatureValueFromMaps(
  feature: BoundaryFeature,
  dataMap: Map<string, number>,
  dataMapByName: Map<string, number>,
): number | undefined {
  // Try exact ID match first
  let value = dataMap.get(feature.id);
  if (value !== undefined) {
    return value;
  }

  // Try exact name match
  const featureName = feature.properties?.name;
  if (featureName) {
    // Try exact match first
    value = dataMap.get(featureName);
    if (value !== undefined) {
      return value;
    }

    // If feature name is like "Abim District", also try without "District"
    // This handles cases where data has full names but boundaries don't, or vice versa
    const nameWithoutSuffix = featureName
      .replace(/\s+(District|City|Municipality|County|Town Council)$/i, '')
      .trim();
    const nameWithDistrict = featureName.includes('District')
      ? featureName
      : `${featureName} District`;
    const nameWithCity = featureName.includes('City')
      ? featureName
      : `${featureName} City`;

    // Try variations
    for (const variant of [nameWithoutSuffix, nameWithDistrict, nameWithCity]) {
      value = dataMap.get(variant);
      if (value !== undefined) {
        return value;
      }
    }
  }

  // Generate all possible match keys for both ID and name
  const matchKeys = [
    ...buildOrgUnitMatchKeys(feature.id),
    ...buildOrgUnitMatchKeys(featureName),
  ];

  // Try all match keys
  for (const key of matchKeys) {
    value = dataMapByName.get(key);
    if (value !== undefined) {
      return value;
    }

    // Also try in the main dataMap
    value = dataMap.get(key);
    if (value !== undefined) {
      return value;
    }
  }

  // Fallback: normalized fuzzy matching
  const normalizedFeatureName = normalizeOrgUnitMatchKey(featureName);
  if (normalizedFeatureName) {
    // Check all entries in both maps with fuzzy matching
    for (const [key, val] of dataMap.entries()) {
      const normalizedKey = normalizeOrgUnitMatchKey(key);
      if (
        normalizedKey &&
        (normalizedKey === normalizedFeatureName ||
          normalizedKey.includes(normalizedFeatureName) ||
          normalizedFeatureName.includes(normalizedKey))
      ) {
        return val;
      }
    }

    for (const [key, val] of dataMapByName.entries()) {
      const normalizedKey = normalizeOrgUnitMatchKey(key);
      if (
        normalizedKey &&
        (normalizedKey === normalizedFeatureName ||
          normalizedKey.includes(normalizedFeatureName) ||
          normalizedFeatureName.includes(normalizedKey))
      ) {
        return val;
      }
    }
  }

  return undefined;
}

function resolveFallbackFocusHierarchyColumn(options: {
  currentOrgUnitColumn: string;
  requestedChildColumn: string;
  availableColumns: string[];
}): string | undefined {
  const { currentOrgUnitColumn, requestedChildColumn, availableColumns } =
    options;
  if (!availableColumns.length) {
    return undefined;
  }

  const normalizeColumn = (value: string) =>
    String(value || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '');

  const hierarchyCandidates = availableColumns.filter(columnName => {
    const normalized = normalizeColumn(columnName);
    return (
      normalized !== 'period' &&
      normalized !== 'dhis2_instance' &&
      !normalized.startsWith('c_')
    );
  });

  if (!hierarchyCandidates.length) {
    return undefined;
  }

  if (hierarchyCandidates.includes(requestedChildColumn)) {
    return requestedChildColumn;
  }

  const currentIndex = hierarchyCandidates.indexOf(currentOrgUnitColumn);
  if (currentIndex >= 0 && currentIndex < hierarchyCandidates.length - 1) {
    return hierarchyCandidates[currentIndex + 1];
  }

  return undefined;
}

const clampPeriodIndex = (index: number, periods: string[]) =>
  Math.max(0, Math.min(periods.length - 1, index));

function DHIS2Map({
  data,
  width,
  height,
  chartTitle,
  chartSubtitle,
  chartTitleColor,
  chartSubtitleColor,
  chartTitleAlign = 'center',
  databaseId,
  isStagedLocalDataset = false,
  stagedDatasetId,
  sourceInstanceIds = [],
  orgUnitColumn,
  metric,
  metricLabel,
  primaryBoundaryLevel,
  aggregationMethod = 'sum',
  boundaryLevels,
  boundaryLevelLabels = {},
  boundaryLevelColumns = {},
  levelBorderColors,
  enableDrill,
  colorScheme,
  linearColorScheme,
  useLinearColorScheme = true,
  chartBackgroundColor,
  transparentCardContainer = false,
  boundaryFocusMaskStyle = 'off',
  basemapStyle = 'none',
  labelTextColor,
  opacity = 0.7, // DEFAULT TO 0.7 if not provided
  strokeColor,
  strokeWidth = 1, // DEFAULT TO 1 if not provided
  autoThemeBorders = false,
  showAllBoundaries = false,
  focusSelectedBoundaryWithChildren = false,
  styleUnselectedAreas = true,
  unselectedAreaFillColor = { r: 241, g: 245, b: 249, a: 1 },
  unselectedAreaFillOpacity = 0.45,
  unselectedAreaBorderColor = { r: 148, g: 163, b: 184, a: 1 },
  unselectedAreaBorderWidth = 0.75,
  showLabels,
  labelType,
  labelFontSize,
  showLegend,
  legendPosition,
  legendDisplayType = 'vertical_list',
  legendFontSize = 12,
  mapDescription,
  legendClasses,
  legendType = 'auto',
  legendMin,
  legendMax,
  manualBreaks,
  manualColors,
  stagedLegendDefinition,
  stagedLegendColumn,
  stagedLegendMetric,
  legendReverseColors = false,
  legendNoDataColor = { r: 204, g: 204, b: 204, a: 1 },
  compassVisible = false,
  compassPosition = 'topright',
  compassStyle = 'north_badge',
  tooltipColumns,
  hideQuickFilters = false,
  activeFilters = [],
  dashboardFilters = [],
  onDrillDown,
  setDataMask,
  datasetSql = '',
  isDHIS2Dataset = false,
  datasetId,
  chartId,
  dashboardId,
  datasourceColumns = [],
  boundaryLoadMethod = 'geoFeatures',
  ouHierarchyColumns = [],
  periodColumns = [],
  showPeriodSlider = false,
  periodSliderPlaySpeed,
  mapRenderMode = 'choropleth',
  bubbleLowRadius = 5,
  bubbleHighRadius = 30,
}: DHIS2MapProps): ReactElement {
  const MAX_PENDING_BOUNDARY_RETRIES = 8;
  const metricDisplayName = metricLabel || metric;
  const hasQueryData = data.length > 0;

  // Log opacity to debug visibility issue
  const sourceInstanceIdsInputKey = useMemo(
    () =>
      (Array.isArray(sourceInstanceIds) ? sourceInstanceIds : [])
        .map(value => Number(value))
        .filter(value => Number.isFinite(value) && value > 0)
        .sort((left, right) => left - right)
        .join(','),
    [sourceInstanceIds],
  );
  const normalizedSourceInstanceIds = useMemo(
    () =>
      sourceInstanceIdsInputKey
        ? sourceInstanceIdsInputKey
            .split(',')
            .map(value => Number(value))
            .filter(value => Number.isFinite(value) && value > 0)
        : [],
    [sourceInstanceIdsInputKey],
  );
  // Live metric legend read from datasource metadata for dashboard views,
  // where the control panel does not resolve the active metric's legend.
  const [liveLegendState, setLiveLegendState] = useState<
    | { metric: string; definition: DHIS2LegendDefinition }
    | undefined
  >(undefined);

  useEffect(() => {
    // Do not keep the previous metric's inline legend while the new metric's
    // metadata is being resolved (or when that metric has no inline legend).
    setLiveLegendState(undefined);
    if (!databaseId) return;
    let cancelled = false;

    syncDHIS2LegendSchemesForDatabase(databaseId, { chartId, dashboardId })
      .then(() => {
        if (cancelled) return;
        // Prefer the metric column's inline dhis2_legend definition
        const metricCol = datasourceColumns.find(c => {
          const colName = String(c.column_name || '').trim();
          return (
            colName === metric || sanitizeDHIS2ColumnName(colName) === metric
          );
        });
        let colExtra: Record<string, any> | null = null;
        if (metricCol?.extra) {
          try {
            colExtra =
              typeof metricCol.extra === 'string'
                ? JSON.parse(metricCol.extra as string)
                : (metricCol.extra as Record<string, any>);
          } catch {
            colExtra = null;
          }
        }
        const inlineDef = colExtra?.dhis2_legend ?? colExtra?.dhis2Legend;
        if (
          inlineDef &&
          Array.isArray(inlineDef.items) &&
          inlineDef.items.length > 0
        ) {
          setLiveLegendState({
            metric,
            definition: inlineDef as DHIS2LegendDefinition,
          });
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [databaseId, metric, datasourceColumns, chartId, dashboardId]);

  const effectiveStagedLegendDefinition = useMemo(() => {
    // Keep explicitly chosen legend sets or columns fixed. In selected-metric
    // mode, only use a staged definition resolved for this active metric.
    const liveLegendDefinition =
      liveLegendState?.metric === metric
        ? liveLegendState.definition
        : undefined;
    const selectedMetricLegend =
      !stagedLegendColumn || stagedLegendColumn === '__metric__';
    const metricStagedLegendDefinition =
      stagedLegendMetric === metric ? stagedLegendDefinition : undefined;
    const resolved = selectedMetricLegend
      ? liveLegendDefinition ?? metricStagedLegendDefinition
      : stagedLegendDefinition ?? liveLegendDefinition;
    if (!resolved?.items?.length) {
      return undefined;
    }
    if (legendType === 'manual') {
      return undefined;
    }
    return resolved as DHIS2LegendDefinition;
  }, [
    legendType,
    metric,
    stagedLegendColumn,
    stagedLegendDefinition,
    stagedLegendMetric,
    liveLegendState,
  ]);

  const inferredPrimaryBoundaryLevel = useMemo(
    () =>
      Number.isFinite(primaryBoundaryLevel) && Number(primaryBoundaryLevel) > 0
        ? Number(primaryBoundaryLevel)
        : undefined,
    [primaryBoundaryLevel],
  );

  const resolvedPrimaryBoundaryLevel = useMemo(
    () =>
      resolvePrimaryBoundaryLevel(inferredPrimaryBoundaryLevel, boundaryLevels),
    [boundaryLevels, inferredPrimaryBoundaryLevel],
  );

  const effectiveBoundaryLevels = useMemo(() => {
    const configuredLevels = resolveEffectiveBoundaryLevels(
      inferredPrimaryBoundaryLevel,
      boundaryLevels,
    );

    // By default the map should render the thematic OU level only.
    // Extra configured levels are preserved when the user explicitly keeps
    // outer boundaries visible.
    if (!showAllBoundaries) {
      return [resolvedPrimaryBoundaryLevel];
    }

    return configuredLevels;
  }, [
    boundaryLevels,
    inferredPrimaryBoundaryLevel,
    resolvedPrimaryBoundaryLevel,
    showAllBoundaries,
  ]);

  const maxAvailableBoundaryLevel = useMemo(() => {
    const knownLevels = [
      ...Object.keys(boundaryLevelLabels || {}).map(value => Number(value)),
      ...effectiveBoundaryLevels,
      resolvedPrimaryBoundaryLevel,
    ].filter(value => Number.isFinite(value) && value > 0);
    return knownLevels.length ? Math.max(...knownLevels) : undefined;
  }, [
    boundaryLevelLabels,
    effectiveBoundaryLevels,
    resolvedPrimaryBoundaryLevel,
  ]);

  const [boundaries, setBoundaries] = useState<BoundaryFeature[]>([]);
  const [focusedParentBoundaries, setFocusedParentBoundaries] = useState<
    BoundaryFeature[]
  >([]);
  const [activeFocusedBoundaryRequest, setActiveFocusedBoundaryRequest] =
    useState<FocusedBoundaryRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [boundaryPendingRetryCount, setBoundaryPendingRetryCount] = useState(0);
  const [boundaryPendingStalled, setBoundaryPendingStalled] = useState(false);
  const [drillState, setDrillState] = useState<DrillState>({
    currentLevel: resolvedPrimaryBoundaryLevel,
    parentId: null,
    parentName: null,
    breadcrumbs: [],
  });
  const [selectedFeatureId, setSelectedFeatureId] = useState<string | null>(
    null,
  );
  // The map instance is tracked only to trigger updates on ready; on-map labels
  // and bubbles are React-managed children, so the value itself isn't read.
  const [, setMapInstance] = useState<L.Map | null>(null);
  // ...except by the image exporter, which needs it to project boundary bounds
  // and derive the scale bar at download time.
  const mapInstanceRef = useRef<L.Map | null>(null);
  const mapRootRef = useRef<HTMLDivElement | null>(null);
  const exportId = useMapExportId();
  const [dhis2Data, setDhis2Data] = useState<Record<string, any>[] | null>(
    null,
  );
  const [stagedLocalData, setStagedLocalData] = useState<
    Record<string, any>[] | null
  >(null);
  const [stagedLocalDataColumns, setStagedLocalDataColumns] = useState<
    string[] | null
  >(null);
  const [dhis2DataColumns, setDhis2DataColumns] = useState<
    DHIS2LoaderColumnDefinition[] | null
  >(null);
  const [dhis2DataLoading, setDhis2DataLoading] = useState(false);
  const [stagedLocalDataLoading, setStagedLocalDataLoading] = useState(false);
  const [showDataPreview, setShowDataPreview] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [localFilters, setLocalFilters] = useState<Record<string, string[]>>(
    {},
  );
  const [interactionEnabled, setInteractionEnabled] = useState(true);
  const [currentBasemap, setCurrentBasemap] = useState<BaseMapType>(() => {
    if (typeof window !== 'undefined' && chartId) {
      try {
        const stored = window.localStorage.getItem(
          `dhis2_map_basemap_chart_${chartId}`,
        );
        if (stored && stored in BASE_MAPS) {
          return stored as BaseMapType;
        }
      } catch {
        // Ignore localStorage read errors
      }
    }
    return basemapStyle as BaseMapType;
  });
  const [resolvedDatasetSql, setResolvedDatasetSql] = useState(datasetSql);
  const [resolvedIsDHIS2Dataset, setResolvedIsDHIS2Dataset] =
    useState(isDHIS2Dataset);
  const lastLoadedDhis2RequestKeyRef = useRef<string | null>(null);
  const lastLoadedBoundaryRequestKeyRef = useRef<string | null>(null);
  const lastNoMatchBoundaryRefreshKeyRef = useRef<string | null>(null);
  const boundaryPendingRetryTimerRef = useRef<ReturnType<
    typeof setTimeout
  > | null>(null);
  // Track whether we've had a successful databaseId at least once — while it
  // has never been set, we suppress the "no database" error (the datasource
  // may still be loading).
  const everHadDatabaseIdRef = useRef<boolean>(false);
  const lastLoadedStagedLocalRequestKeyRef = useRef<string | null>(null);
  const inFlightStagedLocalRequestKeyRef = useRef<string | null>(null);
  const stagedLocalFocusCacheRef = useRef<
    Map<string, { rows: Record<string, any>[]; columns: string[] }>
  >(new Map());
  const effectiveStagedDatasetId = useMemo(
    () =>
      stagedDatasetId ||
      getStagedDatasetIdFromSql(resolvedDatasetSql) ||
      getStagedDatasetIdFromSql(datasetSql),
    [datasetSql, resolvedDatasetSql, stagedDatasetId],
  );
  const effectiveIsStagedLocalDataset = useMemo(
    () =>
      isStagedLocalDataset ||
      Boolean(effectiveStagedDatasetId) ||
      hasStagedLocalServingSql(resolvedDatasetSql) ||
      hasStagedLocalServingSql(datasetSql),
    [
      datasetSql,
      effectiveStagedDatasetId,
      isStagedLocalDataset,
      resolvedDatasetSql,
    ],
  );

  useEffect(() => {
    if (typeof window !== 'undefined' && chartId) {
      try {
        const stored = window.localStorage.getItem(
          `dhis2_map_basemap_chart_${chartId}`,
        );
        if (stored && stored in BASE_MAPS) {
          setCurrentBasemap(stored as BaseMapType);
          return;
        }
      } catch {
        // Ignore localStorage read errors
      }
    }
    setCurrentBasemap(basemapStyle as BaseMapType);
  }, [basemapStyle, chartId]);

  useEffect(() => {
    if (typeof window !== 'undefined' && chartId) {
      try {
        window.localStorage.setItem(
          `dhis2_map_basemap_chart_${chartId}`,
          currentBasemap,
        );
      } catch {
        // Ignore localStorage write errors
      }
    }
  }, [currentBasemap, chartId]);
  const effectiveDataBoundaryLevel = useMemo(
    () =>
      resolveFocusedDataLevel(
        drillState.currentLevel,
        activeFocusedBoundaryRequest,
      ),
    [activeFocusedBoundaryRequest, drillState.currentLevel],
  );
  const parentSelectionColumn = useMemo(
    () => boundaryLevelColumns?.[resolvedPrimaryBoundaryLevel] || orgUnitColumn,
    [boundaryLevelColumns, orgUnitColumn, resolvedPrimaryBoundaryLevel],
  );
  const hierarchyColumns = useMemo(
    () => buildHierarchyColumns(boundaryLevelColumns),
    [boundaryLevelColumns],
  );
  const hasDashboardGeographyFilter = useMemo(() => {
    const geographyColumns = [
      orgUnitColumn,
      parentSelectionColumn,
      ...Object.values(boundaryLevelColumns),
    ]
      .map(column => sanitizeDHIS2ColumnName(String(column || '')))
      .filter(Boolean);
    const normalizedFilters = dashboardFilters.map(filter => ({
      ...filter,
      col: sanitizeDHIS2ColumnName(String(filter.col || '')),
    }));
    return hasActiveGeographyFilter({
      filters: normalizedFilters,
      geographyColumns,
    });
  }, [
    boundaryLevelColumns,
    dashboardFilters,
    orgUnitColumn,
    parentSelectionColumn,
  ]);
  const shouldFocusSelectedBoundaries =
    focusSelectedBoundaryWithChildren && hasDashboardGeographyFilter;
  const prefetchFocusedChildLevel = useMemo(() => {
    if (
      activeFocusedBoundaryRequest?.childLevel &&
      Number.isFinite(activeFocusedBoundaryRequest.childLevel)
    ) {
      return activeFocusedBoundaryRequest.childLevel;
    }
    if (
      !shouldFocusSelectedBoundaries ||
      !Number.isFinite(resolvedPrimaryBoundaryLevel) ||
      resolvedPrimaryBoundaryLevel <= 0
    ) {
      return undefined;
    }
    if (
      Number.isFinite(maxAvailableBoundaryLevel) &&
      Number(maxAvailableBoundaryLevel) > 0 &&
      resolvedPrimaryBoundaryLevel >= Number(maxAvailableBoundaryLevel)
    ) {
      return undefined;
    }
    return resolvedPrimaryBoundaryLevel + 1;
  }, [
    activeFocusedBoundaryRequest,
    shouldFocusSelectedBoundaries,
    maxAvailableBoundaryLevel,
    resolvedPrimaryBoundaryLevel,
  ]);
  const effectiveOrgUnitColumn = useMemo(
    () =>
      boundaryLevelColumns?.[effectiveDataBoundaryLevel] ||
      (Number.isFinite(effectiveDataBoundaryLevel)
        ? `ou_level_${effectiveDataBoundaryLevel}`
        : orgUnitColumn),
    [boundaryLevelColumns, effectiveDataBoundaryLevel, orgUnitColumn],
  );
  const prefetchFocusedOrgUnitColumn = useMemo(
    () =>
      boundaryLevelColumns?.[prefetchFocusedChildLevel || 0] ||
      (Number.isFinite(prefetchFocusedChildLevel)
        ? `ou_level_${prefetchFocusedChildLevel}`
        : effectiveOrgUnitColumn),
    [boundaryLevelColumns, effectiveOrgUnitColumn, prefetchFocusedChildLevel],
  );
  const effectiveDataParentId = useMemo(() => {
    if (activeFocusedBoundaryRequest?.parentIds?.length === 1) {
      return activeFocusedBoundaryRequest.parentIds[0];
    }
    return drillState.parentId;
  }, [activeFocusedBoundaryRequest, drillState.parentId]);
  const shouldUseLoaderData = useMemo(
    () =>
      shouldUseDHIS2LoaderData({
        databaseId,
        datasetSql: resolvedDatasetSql,
        isDHIS2Dataset: resolvedIsDHIS2Dataset,
        isStagedLocalDataset: effectiveIsStagedLocalDataset,
      }),
    [
      databaseId,
      effectiveIsStagedLocalDataset,
      resolvedDatasetSql,
      resolvedIsDHIS2Dataset,
    ],
  );
  const dhis2DataRequestKey = useMemo(
    () =>
      [
        databaseId ?? 'none',
        resolvedDatasetSql ?? '',
        effectiveDataBoundaryLevel ?? 'none',
        activeFocusedBoundaryRequest?.parentIds?.sort().join(',') ||
          effectiveDataParentId ||
          'root',
      ].join('|'),
    [
      activeFocusedBoundaryRequest,
      databaseId,
      effectiveDataBoundaryLevel,
      effectiveDataParentId,
      resolvedDatasetSql,
    ],
  );
  const handleMapInstanceReady = useCallback((map: L.Map) => {
    mapInstanceRef.current = map;
    setMapInstance(currentMap => (currentMap === map ? currentMap : map));
  }, []);

  useEffect(() => {
    setDrillState(previousState => {
      if (
        previousState.breadcrumbs.length > 0 ||
        previousState.parentId !== null ||
        previousState.currentLevel === resolvedPrimaryBoundaryLevel
      ) {
        return previousState;
      }
      return {
        ...previousState,
        currentLevel: resolvedPrimaryBoundaryLevel,
      };
    });
  }, [resolvedPrimaryBoundaryLevel]);

  // Resolve dataset SQL/params when missing (e.g., production payload lacks SQL)
  useEffect(() => {
    let mounted = true;

    const hasComment =
      hasDHIS2SqlComment(datasetSql) || datasetSql?.includes('-- DHIS2:');
    const shouldResolveDatasetSql = shouldResolveDHIS2DatasetSql({
      datasetId,
      datasetSql,
      isDHIS2Dataset,
      isStagedLocalDataset: effectiveIsStagedLocalDataset,
      databaseId,
      sourceInstanceIds: normalizedSourceInstanceIds,
    });

    if (!shouldResolveDatasetSql) {
      setResolvedDatasetSql(datasetSql);
      setResolvedIsDHIS2Dataset(isDHIS2Dataset || hasComment);
      return () => {
        mounted = false;
      };
    }

    SupersetClient.get({
      endpoint: `/api/v1/dataset/${datasetId}`,
      ignoreUnauthorized: true,
    })
      .then(response => {
        if (!mounted) return;
        const ds = response.json?.result || {};
        let sql: string = ds.sql || '';
        let isDHIS2 = sql.includes('/* DHIS2:') || sql.includes('-- DHIS2:');

        if (!isDHIS2) {
          const extraRaw = ds.extra;
          let extraParsed: any;
          try {
            extraParsed =
              typeof extraRaw === 'string' ? JSON.parse(extraRaw) : extraRaw;
          } catch {
            extraParsed = null;
          }

          const dhis2ParamsMap = extraParsed?.dhis2_params;
          if (dhis2ParamsMap) {
            const tableName = ds.table_name || ds.table?.name || ds.name;
            let dhis2Params: string | undefined =
              (tableName && dhis2ParamsMap[tableName]) || undefined;
            if (!dhis2Params) {
              const values = Object.values(dhis2ParamsMap);
              if (values.length === 1) {
                dhis2Params = String(values[0]);
              }
            }
            if (dhis2Params) {
              const safeTable = tableName || 'analytics';
              sql = `SELECT * FROM ${safeTable}\n/* DHIS2: ${dhis2Params} */`;
              isDHIS2 = true;
            }
          }
        }

        setResolvedDatasetSql(sql);
        setResolvedIsDHIS2Dataset(isDHIS2);
      })
      .catch(() => {
        if (!mounted) return;
        setResolvedDatasetSql(datasetSql);
        setResolvedIsDHIS2Dataset(isDHIS2Dataset);
      });

    return () => {
      mounted = false;
    };
  }, [
    databaseId,
    datasetId,
    chartId,
    dashboardId,
    datasetSql,
    hasQueryData,
    isDHIS2Dataset,
    effectiveIsStagedLocalDataset,
    effectiveStagedDatasetId,
    normalizedSourceInstanceIds,
  ]);

  // Fetch and cache org unit levels for the control panel dropdown
  // This ensures the boundary_levels control shows actual DHIS2 levels
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !/(^|\/)explore(\/|$)/.test(window.location.pathname)
    ) {
      return;
    }
    if (!databaseId) return;

    const cacheKey = `dhis2_org_unit_levels_db${databaseId}`;

    // Check if already cached and valid
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        const { timestamp } = JSON.parse(cached);
        // Cache valid for 1 hour
        if (Date.now() - timestamp < 3600000) {
          return; // Already cached and valid
        }
      }
    } catch (e) {
      // Ignore cache check errors
    }

    // Fetch org unit levels from DHIS2
    const protectedEndpoint = `/api/v1/database/${databaseId}/dhis2_metadata/?type=organisationUnitLevels&staged=true`;
    const publicEndpoint =
      chartId != null
        ? `/api/v1/database/${databaseId}/dhis2_metadata_public/?type=organisationUnitLevels&staged=true&slice_id=${chartId}${dashboardId ? `&dashboard_id=${dashboardId}` : ''}`
        : null;

    SupersetClient.get({
      endpoint: protectedEndpoint,
      ignoreUnauthorized: true,
    })
      .then(response => {
        if (response.json?.result) {
          const levels = response.json.result.sort(
            (a: any, b: any) => a.level - b.level,
          );
          // Cache for the control panel
          localStorage.setItem(
            cacheKey,
            JSON.stringify({
              data: levels,
              timestamp: Date.now(),
            }),
          );
        }
      })
      .catch(error => {
        const status = Number((error as any)?.status);
        if (!publicEndpoint || ![400, 401, 403, 404].includes(status)) {
          return;
        }

        SupersetClient.get({ endpoint: publicEndpoint })
          .then(response => {
            if (response.json?.result) {
              const levels = response.json.result.sort(
                (a: any, b: any) => a.level - b.level,
              );
              localStorage.setItem(
                cacheKey,
                JSON.stringify({
                  data: levels,
                  timestamp: Date.now(),
                }),
              );
            }
          })
          .catch(() => {
            // Silently fail - control panel will use fallback choices
          });
      });
  }, [databaseId, chartId, dashboardId]);

  // Fetch DHIS2 data using the preview endpoint when standard data is empty
  // This uses the same approach as DataPreview which successfully loads DHIS2 data
  useEffect(() => {
    if (
      !shouldUseLoaderData ||
      !databaseId ||
      !resolvedDatasetSql ||
      lastLoadedDhis2RequestKeyRef.current === dhis2DataRequestKey
    ) {
      if (!shouldUseLoaderData) {
        setDhis2DataColumns(null);
      }
      return;
    }

    setDhis2DataLoading(true);
    setError(null);
    setDhis2DataColumns(null);

    DHIS2DataLoader.fetchChartData(
      databaseId,
      resolvedDatasetSql,
      10000,
      effectiveDataBoundaryLevel,
      effectiveDataParentId,
    )
      .then(result => {
        if (result && result.rows.length > 0) {
          setDhis2Data(result.rows);
          setDhis2DataColumns(result.columns || []);
          setLoading(false);
        } else {
          // eslint-disable-next-line no-console
          console.warn('[DHIS2Map] Empty data returned from DHIS2');
          setError(
            'No data returned from DHIS2. Verify: 1) DHIS2 database connection, 2) Dataset has DHIS2 parameters in SQL comment /* DHIS2: ... */, 3) Selected period and org units have data in DHIS2',
          );
          setDhis2DataColumns(result?.columns || []);
          setLoading(false);
        }
      })
      .catch(err => {
        // eslint-disable-next-line no-console
        console.error('[DHIS2Map] Failed to fetch DHIS2 data:', err);
        const errorMessage = err.message || 'Unknown error';

        let displayError = `Failed to load DHIS2 data: ${errorMessage}`;
        if (errorMessage.includes('DHIS2 SQL format')) {
          displayError = `Invalid dataset SQL. Expected format: /* DHIS2: dx=id1;id2&pe=period&ou=ouId&ouMode=DESCENDANTS */`;
        }
        setError(displayError);
        setDhis2DataColumns(null);
        setLoading(false);
      })
      .finally(() => {
        lastLoadedDhis2RequestKeyRef.current = dhis2DataRequestKey;
        setDhis2DataLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    databaseId,
    resolvedDatasetSql,
    shouldUseLoaderData,
    dhis2DataRequestKey,
    // dhis2DataLoading intentionally excluded — including it caused the effect
    // to re-run on every load-state toggle, generating spurious fetches.
    // The lastLoadedDhis2RequestKeyRef guard is sufficient to deduplicate.
    // data (queriesData) intentionally excluded — SQL query rows should not
    // retrigger the DHIS2 API fetch; the request key captures all meaningful changes.
    effectiveDataBoundaryLevel,
    effectiveDataParentId,
    activeFocusedBoundaryRequest,
  ]);

  const chartData = useMemo(
    () => resolveDHIS2MapData(data, dhis2Data, shouldUseLoaderData),
    [data, dhis2Data, shouldUseLoaderData],
  );

  const chartDataColumns = useMemo(
    () =>
      Array.from(
        new Set(
          chartData.flatMap(row => Object.keys(row || {})).filter(Boolean),
        ),
      ),
    [chartData],
  );

  const stagedLocalFocusParentValues = useMemo(() => {
    const selectedParentValues = Array.from(
      new Set(
        (activeFocusedBoundaryRequest?.selectedParents || [])
          .map(feature => String(feature.properties?.name || '').trim())
          .filter(Boolean),
      ),
    );
    if (selectedParentValues.length > 0) {
      return selectedParentValues;
    }
    if (
      !effectiveIsStagedLocalDataset ||
      !shouldFocusSelectedBoundaries ||
      !parentSelectionColumn ||
      !chartData.length
    ) {
      return [];
    }

    const resolvedParentColumn = resolveQueryDimensionColumnName({
      requestedColumn: parentSelectionColumn,
      datasourceColumns,
      availableColumns: chartDataColumns,
    });
    if (!resolvedParentColumn) {
      return [];
    }

    return Array.from(
      new Set(
        chartData
          .map(row => String(row?.[resolvedParentColumn] ?? '').trim())
          .filter(Boolean),
      ),
    );
  }, [
    activeFocusedBoundaryRequest,
    chartData,
    chartDataColumns,
    datasourceColumns,
    effectiveIsStagedLocalDataset,
    shouldFocusSelectedBoundaries,
    parentSelectionColumn,
  ]);

  const shouldFetchStagedLocalFocusData = useMemo(
    () =>
      shouldLoadStagedLocalFocusData({
        isStagedLocalDataset: effectiveIsStagedLocalDataset,
        stagedDatasetId: effectiveStagedDatasetId,
        focusSelectedBoundaryWithChildren: shouldFocusSelectedBoundaries,
        focusedChildLevel: prefetchFocusedChildLevel,
        chartRows: chartData,
        chartColumns: chartDataColumns,
        requestedChildColumn: prefetchFocusedOrgUnitColumn,
        requestedMetric: metric,
        datasourceColumns,
        hierarchyColumns,
      }),
    [
      chartData,
      chartDataColumns,
      datasourceColumns,
      effectiveIsStagedLocalDataset,
      effectiveStagedDatasetId,
      shouldFocusSelectedBoundaries,
      hierarchyColumns,
      metric,
      prefetchFocusedChildLevel,
      prefetchFocusedOrgUnitColumn,
    ],
  );

  const stagedLocalFocusSelectedColumns = useMemo(
    () =>
      Array.from(
        new Set(
          [
            parentSelectionColumn,
            prefetchFocusedOrgUnitColumn,
            metric,
            ...tooltipColumns,
            ...activeFilters.map(filter => String(filter.col || '').trim()),
          ].filter(Boolean),
        ),
      ),
    [
      activeFilters,
      metric,
      parentSelectionColumn,
      prefetchFocusedOrgUnitColumn,
      tooltipColumns,
    ],
  );

  const stagedLocalFocusAggregateQuery = useMemo(
    () =>
      buildFocusedStagedLocalAggregateQuery({
        aggregationMethod,
        metric,
        selectedOrgUnitColumn: prefetchFocusedOrgUnitColumn,
        parentSelectionColumn,
        tooltipColumns,
        datasourceColumns,
      }),
    [
      aggregationMethod,
      datasourceColumns,
      metric,
      parentSelectionColumn,
      prefetchFocusedOrgUnitColumn,
      tooltipColumns,
    ],
  );

  const stagedLocalFocusRequestFilters = useMemo(
    () =>
      buildFocusedStagedLocalQueryFilters({
        parentSelectionColumn,
        parentValues: stagedLocalFocusParentValues,
        activeFilters,
        selectedOrgUnitColumn: prefetchFocusedOrgUnitColumn,
        hierarchyColumns,
      }),
    [
      activeFilters,
      hierarchyColumns,
      parentSelectionColumn,
      prefetchFocusedOrgUnitColumn,
      stagedLocalFocusParentValues,
    ],
  );

  const stagedLocalFocusRequestKey = useMemo(
    () =>
      [
        effectiveStagedDatasetId ?? 'none',
        parentSelectionColumn || 'none',
        prefetchFocusedOrgUnitColumn || 'none',
        metric || 'none',
        stagedLocalFocusAggregateQuery
          ? JSON.stringify(stagedLocalFocusAggregateQuery)
          : 'raw',
        stagedLocalFocusParentValues.join(',') || 'all',
        stagedLocalFocusSelectedColumns.join(',') || 'default',
        serializeStagedLocalQueryFilters(stagedLocalFocusRequestFilters),
      ].join('|'),
    [
      effectiveStagedDatasetId,
      metric,
      parentSelectionColumn,
      prefetchFocusedOrgUnitColumn,
      stagedLocalFocusAggregateQuery,
      stagedLocalFocusParentValues,
      stagedLocalFocusRequestFilters,
      stagedLocalFocusSelectedColumns,
    ],
  );

  useEffect(() => {
    if (!shouldFetchStagedLocalFocusData || !effectiveStagedDatasetId) {
      lastLoadedStagedLocalRequestKeyRef.current = null;
      inFlightStagedLocalRequestKeyRef.current = null;
      setStagedLocalData(null);
      setStagedLocalDataColumns(null);
      setStagedLocalDataLoading(false);
      return;
    }

    if (
      inFlightStagedLocalRequestKeyRef.current === stagedLocalFocusRequestKey ||
      lastLoadedStagedLocalRequestKeyRef.current === stagedLocalFocusRequestKey
    ) {
      return;
    }

    let cancelled = false;

    const cachedResult = stagedLocalFocusCacheRef.current.get(
      stagedLocalFocusRequestKey,
    );
    if (cachedResult) {
      setStagedLocalData(cachedResult.rows);
      setStagedLocalDataColumns(cachedResult.columns);
      lastLoadedStagedLocalRequestKeyRef.current = stagedLocalFocusRequestKey;
      return;
    }

    const loadAllStagedLocalRows = async () => {
      setStagedLocalData(null);
      setStagedLocalDataColumns(null);
      inFlightStagedLocalRequestKeyRef.current = stagedLocalFocusRequestKey;
      setStagedLocalDataLoading(true);
      try {
        const collectedRows: Record<string, any>[] = [];
        let resolvedColumns: string[] = [];
        let page = 1;
        let totalPages = 1;
        const requestFilters = stagedLocalFocusRequestFilters.length
          ? stagedLocalFocusRequestFilters
          : undefined;

        do {
          const response = await SupersetClient.post({
            endpoint: `/api/v1/dhis2/staged-datasets/${effectiveStagedDatasetId}/query`,
            jsonPayload: {
              columns: stagedLocalFocusAggregateQuery
                ? undefined
                : stagedLocalFocusSelectedColumns,
              filters: requestFilters,
              limit: 1000,
              page,
              group_by: stagedLocalFocusAggregateQuery?.groupByColumns,
              metric_column: stagedLocalFocusAggregateQuery?.metricColumn,
              metric_alias: stagedLocalFocusAggregateQuery?.metricAlias,
              aggregation_method:
                stagedLocalFocusAggregateQuery?.aggregationMethod,
            },
          });

          const result = response.json?.result || {};
          if (page === 1 && Array.isArray(result.columns)) {
            resolvedColumns = result.columns.filter(
              (value: unknown): value is string =>
                Boolean(String(value || '').trim()),
            );
          }
          if (Array.isArray(result.rows)) {
            collectedRows.push(...result.rows);
          }

          const nextTotalPages = Number(result.total_pages || 1);
          totalPages =
            Number.isFinite(nextTotalPages) && nextTotalPages > 0
              ? nextTotalPages
              : 1;
          page += 1;
        } while (page <= totalPages);

        if (cancelled) {
          return;
        }

        setStagedLocalData(collectedRows);
        const finalColumns = resolvedColumns.length
          ? resolvedColumns
          : Array.from(
              new Set(
                collectedRows
                  .flatMap(row => Object.keys(row || {}))
                  .filter(Boolean),
              ),
            );
        setStagedLocalDataColumns(finalColumns);
        stagedLocalFocusCacheRef.current.set(stagedLocalFocusRequestKey, {
          rows: collectedRows,
          columns: finalColumns,
        });
        lastLoadedStagedLocalRequestKeyRef.current = stagedLocalFocusRequestKey;
      } catch (err) {
        // eslint-disable-next-line no-console
        console.warn('[DHIS2Map] Failed to load staged-local focus rows:', err);
      } finally {
        // Only reset loading when we are still the current in-flight request.
        // This covers both the normal case (fetch completes) and the cancellation
        // case where the effect re-ran with the same key (guard returned early):
        // the old fetch's finally will still clear loading, and since no new fetch
        // was started for the same key, the overlay correctly disappears.
        // If a NEW key's fetch is now in-flight, its ref won't match, so we do
        // NOT clear loading — that fetch's own finally will handle it.
        if (
          inFlightStagedLocalRequestKeyRef.current ===
          stagedLocalFocusRequestKey
        ) {
          inFlightStagedLocalRequestKeyRef.current = null;
          setStagedLocalDataLoading(false);
        }
      }
    };

    void loadAllStagedLocalRows();

    return () => {
      cancelled = true;
    };
  }, [
    effectiveStagedDatasetId,
    shouldFetchStagedLocalFocusData,
    stagedLocalFocusAggregateQuery,
    stagedLocalFocusRequestKey,
    stagedLocalFocusRequestFilters,
    stagedLocalFocusSelectedColumns,
  ]);

  const shouldUseStagedLocalFocusRows = useMemo(
    () =>
      Boolean(activeFocusedBoundaryRequest?.childLevel) &&
      shouldFetchStagedLocalFocusData &&
      Array.isArray(stagedLocalData),
    [
      activeFocusedBoundaryRequest,
      shouldFetchStagedLocalFocusData,
      stagedLocalData,
    ],
  );

  // Prefer staged-local serving rows for focused child rendering when the
  // saved chart query only returned the placeholder parent-level payload.
  const unfilteredEffectiveData = useMemo(() => {
    if (shouldUseStagedLocalFocusRows) {
      return stagedLocalData || [];
    }
    return chartData;
  }, [chartData, shouldUseStagedLocalFocusRows, stagedLocalData]);

  const unfilteredEffectiveDataColumns = useMemo(
    () =>
      shouldUseStagedLocalFocusRows && stagedLocalDataColumns?.length
        ? stagedLocalDataColumns
        : Array.from(
            new Set(
              unfilteredEffectiveData
                .flatMap(row => Object.keys(row || {}))
                .filter(Boolean),
            ),
          ),
    [
      shouldUseStagedLocalFocusRows,
      stagedLocalDataColumns,
      unfilteredEffectiveData,
    ],
  );

  const quickFilterColumns = useMemo(() => {
    const resolveAvailableColumn = (
      requestedColumn?: string,
    ): string | undefined => {
      if (!requestedColumn) {
        return undefined;
      }

      if (unfilteredEffectiveDataColumns.includes(requestedColumn)) {
        return requestedColumn;
      }

      const sanitizedRequested = sanitizeDHIS2ColumnName(requestedColumn);
      return unfilteredEffectiveDataColumns.find(
        columnName =>
          sanitizeDHIS2ColumnName(String(columnName || '')) ===
          sanitizedRequested,
      );
    };

    const explicitPeriodCandidates = periodColumns
      .map(columnName => resolveAvailableColumn(columnName))
      .filter((columnName): columnName is string => Boolean(columnName));

    const metadataPeriodCandidates = datasourceColumns
      .filter(column => {
        const extra = parseColumnExtra(column?.extra);
        return extra?.dhis2_is_period === true || extra?.dhis2IsPeriod === true;
      })
      .map(column => resolveAvailableColumn(String(column?.column_name || '')))
      .filter((columnName): columnName is string => Boolean(columnName));

    const heuristicPeriodCandidates = unfilteredEffectiveDataColumns.filter(
      columnName => {
        const normalized = sanitizeDHIS2ColumnName(String(columnName || ''));
        return (
          normalized === 'period' ||
          normalized === 'pe' ||
          normalized.includes('period')
        );
      },
    );

    const resolvedHierarchyColumns = ouHierarchyColumns
      .map(columnName => resolveAvailableColumn(columnName))
      .filter((columnName): columnName is string => Boolean(columnName));

    return Array.from(
      new Set([
        ...explicitPeriodCandidates,
        ...metadataPeriodCandidates,
        ...heuristicPeriodCandidates,
        ...resolvedHierarchyColumns,
      ]),
    );
  }, [
    datasourceColumns,
    ouHierarchyColumns,
    periodColumns,
    unfilteredEffectiveDataColumns,
  ]);

  const effectiveData = useMemo(() => {
    const filterEntries = Object.entries(localFilters).filter(
      ([, values]) => values && values.length > 0,
    );
    if (filterEntries.length === 0) {
      return unfilteredEffectiveData;
    }

    return unfilteredEffectiveData.filter(row =>
      filterEntries.every(([col, values]) => {
        const rowVal = String(row[col] ?? '');
        return values.includes(rowVal);
      }),
    );
  }, [localFilters, unfilteredEffectiveData]);

  const effectiveDataColumns = useMemo(
    () =>
      shouldUseStagedLocalFocusRows && stagedLocalDataColumns?.length
        ? stagedLocalDataColumns
        : Array.from(
            new Set(
              effectiveData
                .flatMap(row => Object.keys(row || {}))
                .filter(Boolean),
            ),
          ),
    [effectiveData, shouldUseStagedLocalFocusRows, stagedLocalDataColumns],
  );

  const fallbackFocusedOrgUnitColumn = useMemo(
    () =>
      activeFocusedBoundaryRequest?.childLevel && shouldUseStagedLocalFocusRows
        ? resolveFallbackFocusHierarchyColumn({
            currentOrgUnitColumn: orgUnitColumn,
            requestedChildColumn: effectiveOrgUnitColumn,
            availableColumns: effectiveDataColumns,
          })
        : undefined,
    [
      activeFocusedBoundaryRequest,
      effectiveDataColumns,
      effectiveOrgUnitColumn,
      orgUnitColumn,
      shouldUseStagedLocalFocusRows,
    ],
  );

  const fallbackSparseOrgUnitColumn = useMemo(() => {
    if (!effectiveOrgUnitColumn || !effectiveData.length) {
      return undefined;
    }

    const candidateColumns = Array.from(
      new Set(
        [
          effectiveOrgUnitColumn,
          parentSelectionColumn,
          orgUnitColumn,
          ...hierarchyColumns,
        ].filter(Boolean),
      ),
    ).filter(column => effectiveDataColumns.includes(column));

    if (!candidateColumns.includes(effectiveOrgUnitColumn)) {
      return undefined;
    }

    const sample = effectiveData.slice(0, 500);
    const fillRate = (columnName: string) => {
      let populated = 0;
      sample.forEach(row => {
        const value = row?.[columnName];
        const text = String(value ?? '').trim();
        if (text.length > 0 && text.toLowerCase() !== 'null') {
          populated += 1;
        }
      });
      return sample.length > 0 ? populated / sample.length : 0;
    };

    const currentFill = fillRate(effectiveOrgUnitColumn);
    if (currentFill >= 0.15) {
      return undefined;
    }

    let bestColumn = effectiveOrgUnitColumn;
    let bestFill = currentFill;
    candidateColumns.forEach(columnName => {
      const rate = fillRate(columnName);
      if (rate > bestFill) {
        bestFill = rate;
        bestColumn = columnName;
      }
    });

    if (bestColumn !== effectiveOrgUnitColumn && bestFill >= 0.25) {
      // eslint-disable-next-line no-console
      console.warn(
        `[DHIS2Map] Fallback org unit column: "${effectiveOrgUnitColumn}" appears sparse (${(
          currentFill * 100
        ).toFixed(1)}%). Using "${bestColumn}" (${(bestFill * 100).toFixed(
          1,
        )}%) for boundary matching.`,
      );
      return bestColumn;
    }

    return undefined;
  }, [
    effectiveData,
    effectiveDataColumns,
    effectiveOrgUnitColumn,
    hierarchyColumns,
    orgUnitColumn,
    parentSelectionColumn,
  ]);

  const effectiveOrgUnitDataColumn = useMemo(
    () =>
      fallbackFocusedOrgUnitColumn ||
      fallbackSparseOrgUnitColumn ||
      effectiveOrgUnitColumn,
    [
      effectiveOrgUnitColumn,
      fallbackFocusedOrgUnitColumn,
      fallbackSparseOrgUnitColumn,
    ],
  );

  const resolveDimensionDataColumnName = useCallback(
    (requestedColumn: string): string | undefined => {
      if (!requestedColumn) {
        return undefined;
      }
      if (!shouldUseLoaderData) {
        return resolveQueryDimensionColumnName({
          requestedColumn,
          datasourceColumns,
          availableColumns: effectiveDataColumns,
        });
      }
      return resolveLoaderDimensionColumnName({
        requestedColumn,
        datasourceColumns,
        availableColumns: effectiveDataColumns,
      });
    },
    [datasourceColumns, effectiveDataColumns, shouldUseLoaderData],
  );

  const resolveMetricDataColumnName = useCallback(
    (requestedMetric: string): string | undefined => {
      if (!requestedMetric) {
        return undefined;
      }
      if (!shouldUseLoaderData) {
        return resolveQueryMetricColumnName({
          metric: requestedMetric,
          datasourceColumns,
          availableColumns: effectiveDataColumns,
          rows: effectiveData,
        });
      }
      return resolveLoaderMetricColumnName({
        metric: requestedMetric,
        datasourceColumns,
        loaderColumns: dhis2DataColumns || [],
        availableColumns: effectiveDataColumns,
      });
    },
    [
      datasourceColumns,
      dhis2DataColumns,
      effectiveData,
      effectiveDataColumns,
      shouldUseLoaderData,
    ],
  );

  const getRowColumnValue = useCallback(
    (
      row: Record<string, any>,
      requestedColumn: string,
      columnType: 'metric' | 'dimension' = 'dimension',
    ) => {
      let actualColumn =
        columnType === 'metric'
          ? resolveMetricDataColumnName(requestedColumn)
          : resolveDimensionDataColumnName(requestedColumn);
      if (!actualColumn && columnType === 'dimension') {
        actualColumn = resolveMetricDataColumnName(requestedColumn);
      }
      if (!actualColumn) {
        return undefined;
      }
      return row?.[actualColumn];
    },
    [resolveDimensionDataColumnName, resolveMetricDataColumnName],
  );

  const applyFilters = useCallback(
    (sourceData: Record<string, any>[]): Record<string, any>[] => {
      let result = [...sourceData];

      if (activeFilters && activeFilters.length > 0) {
        result = result.filter(row =>
          activeFilters.every(filter => {
            const cellValue = getRowColumnValue(
              row,
              String(filter.col || ''),
              'dimension',
            );
            const filterValues = Array.isArray(filter.val)
              ? filter.val
              : [filter.val];

            switch (filter.op) {
              case 'IN':
                return filterValues.includes(cellValue);
              case 'NOT IN':
                return !filterValues.includes(cellValue);
              case '==':
              case 'eq':
                return cellValue === filter.val;
              case '!=':
              case 'neq':
                return cellValue !== filter.val;
              case '>':
              case 'gt':
                return cellValue > filter.val;
              case '<':
              case 'lt':
                return cellValue < filter.val;
              case '>=':
              case 'gte':
                return cellValue >= filter.val;
              case '<=':
              case 'lte':
                return cellValue <= filter.val;
              default:
                return true;
            }
          }),
        );
      }

      // nativeFilters (filterState) is intentionally NOT applied client-side:
      // dashboard native filters and cross-chart filters are applied server-side
      // via extraFormData.filters → combinedFilters in buildQuery.ts.
      // filterState keys are metadata fields ("value", "label"), not column names,
      // so any attempt to use them as column identifiers incorrectly filters all rows.

      return result;
    },
    [activeFilters, getRowColumnValue],
  );

  const matchesFeatureOrgUnit = useCallback(
    (value: unknown, feature: BoundaryFeature): boolean => {
      const rowKeys = new Set(buildOrgUnitMatchKeys(value));
      const featureKeys = new Set([
        ...buildOrgUnitMatchKeys(feature.id),
        ...buildOrgUnitMatchKeys(feature.properties?.name),
      ]);

      if (rowKeys.size === 0 || featureKeys.size === 0) {
        return false;
      }

      return Array.from(rowKeys).some(key => featureKeys.has(key));
    },
    [],
  );

  const baseFilteredData = useMemo(
    () => applyFilters(effectiveData),
    [applyFilters, effectiveData],
  );

  const filteredData = useMemo(() => {
    if (
      !activeFocusedBoundaryRequest?.selectedParents?.length ||
      !parentSelectionColumn
    ) {
      return baseFilteredData;
    }

    return baseFilteredData.filter(row =>
      activeFocusedBoundaryRequest.selectedParents.some(feature =>
        matchesFeatureOrgUnit(
          getRowColumnValue(row, parentSelectionColumn, 'dimension'),
          feature,
        ),
      ),
    );
  }, [
    activeFocusedBoundaryRequest,
    baseFilteredData,
    getRowColumnValue,
    matchesFeatureOrgUnit,
    parentSelectionColumn,
  ]);

  // ── Period data-zoom slider ─────────────────────────────────────────────
  // Resolve which column in the result rows holds the DHIS2 period, order the
  // distinct periods, and filter the rows to the slider's selected window. The
  // windowed rows feed the existing aggregation → colouring path, so dragging
  // the slider recolours the map without a re-query.
  const resolvedPeriodColumn = useMemo(() => {
    if (!showPeriodSlider || !data.length) return undefined;
    // Marker-driven resolution: prefer the column explicitly keyed as the
    // primary period (dhis2_period_key === 'period'), never the blank
    // `period_variant` hierarchy helper. Deterministic regardless of column
    // order or the data-row load race — see periodColumnResolver.ts.
    return resolveDhis2PeriodColumn(
      Object.keys(data[0]),
      datasourceColumns,
      periodColumns,
    );
  }, [showPeriodSlider, data, periodColumns, datasourceColumns]);

  const orderedPeriods = useMemo(() => {
    if (!resolvedPeriodColumn) return [] as string[];
    const set = new Set<string>();
    baseFilteredData.forEach(row => {
      const raw = getRowColumnValue(row, resolvedPeriodColumn, 'dimension');
      const value = raw == null ? '' : String(raw).trim();
      if (value) set.add(value);
    });
    // Lexical sort orders same-format DHIS2 codes correctly (YYYY, YYYYMM,
    // YYYYQ#, YYYYW##).
    return Array.from(set).sort();
  }, [resolvedPeriodColumn, baseFilteredData, getRowColumnValue]);

  const [periodWindow, setPeriodWindow] = useState<[number, number]>([0, 0]);
  // The timeline selects a single period; default to the first one whenever the
  // period set changes.
  useEffect(() => {
    if (orderedPeriods.length) {
      setPeriodWindow([0, 0]);
    }
  }, [orderedPeriods]);

  const periodWindowedData = useMemo(() => {
    if (
      !showPeriodSlider ||
      !resolvedPeriodColumn ||
      orderedPeriods.length < 2
    ) {
      return filteredData;
    }
    const [start, end] = periodWindow;
    if (start <= 0 && end >= orderedPeriods.length - 1) {
      return filteredData; // full window — no filtering needed
    }
    const allowed = new Set(orderedPeriods.slice(start, end + 1));
    return filteredData.filter(row => {
      const raw = getRowColumnValue(row, resolvedPeriodColumn, 'dimension');
      return allowed.has(raw == null ? '' : String(raw).trim());
    });
  }, [
    showPeriodSlider,
    resolvedPeriodColumn,
    orderedPeriods,
    periodWindow,
    filteredData,
    getRowColumnValue,
  ]);

  const tooltipRowByOrgUnitKey = useMemo(() => {
    const index = new Map<string, Record<string, any>>();
    // Index the period-windowed rows (not all periods) so the tooltip reflects
    // the selected period — otherwise it would show a random period's row and
    // its extra columns, mixing values across periods.
    if (!periodWindowedData.length) {
      return index;
    }

    periodWindowedData.forEach(row => {
      const rowOrgUnitValue = getRowColumnValue(
        row,
        effectiveOrgUnitDataColumn,
        'dimension',
      );
      buildOrgUnitMatchKeys(rowOrgUnitValue).forEach(key => {
        if (key && !index.has(key)) {
          index.set(key, row);
        }
      });
    });

    return index;
  }, [effectiveOrgUnitDataColumn, periodWindowedData, getRowColumnValue]);

  const getTooltipRowForFeature = useCallback(
    (feature: BoundaryFeature): Record<string, any> | undefined => {
      const matchKeys = [
        ...buildOrgUnitMatchKeys(feature.id),
        ...buildOrgUnitMatchKeys(feature.properties?.name),
      ];

      for (const key of matchKeys) {
        const row = tooltipRowByOrgUnitKey.get(key);
        if (row) {
          return row;
        }
      }

      // Fallback for uncommon fuzzy matches not covered by exact keys.
      return filteredData.find(row =>
        matchesFeatureOrgUnit(
          getRowColumnValue(row, effectiveOrgUnitDataColumn, 'dimension'),
          feature,
        ),
      );
    },
    [
      effectiveOrgUnitDataColumn,
      filteredData,
      getRowColumnValue,
      matchesFeatureOrgUnit,
      tooltipRowByOrgUnitKey,
    ],
  );

  const resolvedParentSelectionColumn = useMemo(
    () => resolveDimensionDataColumnName(parentSelectionColumn),
    [parentSelectionColumn, resolveDimensionDataColumnName],
  );

  const resolvedEffectiveOrgUnitColumn = useMemo(
    () => resolveDimensionDataColumnName(effectiveOrgUnitDataColumn),
    [effectiveOrgUnitDataColumn, resolveDimensionDataColumnName],
  );

  const resolvedMetricColumn = useMemo(
    () => resolveMetricDataColumnName(metric),
    [metric, resolveMetricDataColumnName],
  );

  const {
    dataMap: parentSelectionDataMap,
    dataMapByName: parentSelectionDataMapByName,
  } = useMemo(
    () =>
      buildAggregatedValueMaps({
        rows: baseFilteredData,
        requestedOrgUnitColumn: parentSelectionColumn,
        metric,
        aggregationMethod,
        actualOrgUnitColumn: resolvedParentSelectionColumn,
        actualMetricColumn: resolvedMetricColumn,
        datasourceColumns,
      }),
    [
      aggregationMethod,
      baseFilteredData,
      datasourceColumns,
      metric,
      parentSelectionColumn,
      resolvedMetricColumn,
      resolvedParentSelectionColumn,
    ],
  );
  const getParentSelectionValue = useCallback(
    (feature: BoundaryFeature): number | undefined =>
      resolveFeatureValueFromMaps(
        feature,
        parentSelectionDataMap,
        parentSelectionDataMapByName,
      ),
    [parentSelectionDataMap, parentSelectionDataMapByName],
  );
  // Keep a ref so fetchBoundaries can read the latest value without it
  // becoming a reactive dependency.  If getParentSelectionValue were in the
  // fetchBoundaries useCallback deps, every data load would recreate the
  // callback → trigger the boundary-load effect → set loading=true again,
  // making the map appear permanently loading.
  const getParentSelectionValueRef = useRef(getParentSelectionValue);
  useEffect(() => {
    getParentSelectionValueRef.current = getParentSelectionValue;
  }, [getParentSelectionValue]);

  // Focused child-boundary requests depend on which parent organisation units
  // remain after dashboard filters are applied. Values may change for period
  // filters without changing the selected geography, so key on membership only.
  const focusedParentSelectionKey = useMemo(() => {
    if (!shouldFocusSelectedBoundaries) {
      return '';
    }
    return Array.from(
      new Set([
        ...parentSelectionDataMap.keys(),
        ...parentSelectionDataMapByName.keys(),
      ]),
    )
      .sort()
      .join(',');
  }, [
    shouldFocusSelectedBoundaries,
    parentSelectionDataMap,
    parentSelectionDataMapByName,
  ]);

  // Aggregate data by OrgUnit using the selected aggregation method
  // Build maps by both ID and name to support different data formats
  const { dataMap, dataMapByName } = useMemo(() => {
    // Determine the target OU level from the resolved hierarchy column's metadata
    const colMeta = datasourceColumns.find(
      c => c.column_name === resolvedEffectiveOrgUnitColumn,
    );
    const colExtra = parseColumnExtra(colMeta?.extra);
    const targetLevel = colExtra?.dhis2_ou_level;

    const aggregatedMaps = buildAggregatedValueMaps({
      rows: periodWindowedData,
      requestedOrgUnitColumn: effectiveOrgUnitDataColumn,
      metric,
      aggregationMethod,
      actualOrgUnitColumn: resolvedEffectiveOrgUnitColumn,
      actualMetricColumn: resolvedMetricColumn,
      datasourceColumns,
      ouLevelFilter:
        targetLevel && Number.isFinite(Number(targetLevel))
          ? Number(targetLevel)
          : undefined,
    });

    return aggregatedMaps;
  }, [
    activeFocusedBoundaryRequest,
    aggregationMethod,
    datasourceColumns,
    effectiveOrgUnitDataColumn,
    periodWindowedData,
    metric,
    parentSelectionColumn,
    resolvedEffectiveOrgUnitColumn,
    resolvedMetricColumn,
  ]);

  // Resolve the thematic value for a rendered boundary. In focused-child mode
  // the map must color each child by its own child-row contribution rather than
  // inheriting the selected parent total.
  const getFeatureValue = useCallback(
    (feature: BoundaryFeature): number | undefined =>
      resolveFeatureValueFromMaps(feature, dataMap, dataMapByName),
    [dataMap, dataMapByName],
  );

  // Calculate value range from actual data for proper legend scaling
  const valueRange = useMemo(() => {
    const values = Array.from(dataMap.values()).filter(
      v => typeof v === 'number' && Number.isFinite(v),
    );

    // Use manual min/max if provided and legend type is manual
    if (legendType === 'manual') {
      const manualMin =
        legendMin !== undefined && !Number.isNaN(Number(legendMin))
          ? Number(legendMin)
          : 0;
      const manualMax =
        legendMax !== undefined && !Number.isNaN(Number(legendMax))
          ? Number(legendMax)
          : 100;
      return { min: manualMin, max: manualMax, hasData: values.length > 0 };
    }

    const stagedLegendRange = getLegendRangeFromDefinition(
      effectiveStagedLegendDefinition,
    );
    if (stagedLegendRange) {
      return {
        min: stagedLegendRange.min,
        max: stagedLegendRange.max,
        hasData: values.length > 0,
      };
    }

    if (values.length === 0) {
      return { min: 0, max: 100, hasData: false };
    }

    const min = Math.min(...values);
    const max = Math.max(...values);

    return {
      min,
      max,
      hasData: true,
    };
  }, [
    dataMap,
    effectiveStagedLegendDefinition,
    legendType,
    legendMin,
    legendMax,
  ]);

  const legendDataValues = useMemo(
    () =>
      Array.from(dataMap.values()).filter(
        value => typeof value === 'number' && Number.isFinite(value),
      ),
    [dataMap],
  );

  // Determine which color scheme to use based on useLinearColorScheme setting
  const activeColorScheme = useMemo(() => {
    if (useLinearColorScheme) {
      return linearColorScheme || 'superset_seq_1';
    }
    return colorScheme || 'supersetColors';
  }, [useLinearColorScheme, linearColorScheme, colorScheme]);

  const colorScale = useMemo(
    () =>
      getColorScale(
        activeColorScheme,
        valueRange.min,
        valueRange.max,
        legendClasses,
        legendReverseColors,
        useLinearColorScheme ? 'sequential' : 'categorical',
        manualBreaks,
        manualColors,
        effectiveStagedLegendDefinition,
        legendType,
        legendDataValues,
      ),
    [
      activeColorScheme,
      effectiveStagedLegendDefinition,
      legendDataValues,
      legendType,
      valueRange,
      legendClasses,
      legendReverseColors,
      useLinearColorScheme,
      manualBreaks,
      manualColors,
    ],
  );

  const isBubbleMode = mapRenderMode === 'bubble';
  // Area-proportional radius scale (d3 scaleSqrt) for bubble mode, sharing the
  // same value range as the colour scale.
  const radiusScale = useMemo(
    () =>
      getRadiusScale(
        valueRange.min,
        valueRange.max,
        bubbleLowRadius,
        bubbleHighRadius,
      ),
    [valueRange, bubbleLowRadius, bubbleHighRadius],
  );

  const computedLegendEntries = useMemo(
    () =>
      buildLegendEntries({
        schemeName: activeColorScheme,
        min: valueRange.min,
        max: valueRange.max,
        classes: legendClasses,
        reverseColors: legendReverseColors,
        schemeType: useLinearColorScheme ? 'sequential' : 'categorical',
        legendType,
        manualBreaks,
        manualColors,
        stagedLegendDefinition: effectiveStagedLegendDefinition,
        dataValues: legendDataValues,
      }),
    [
      activeColorScheme,
      effectiveStagedLegendDefinition,
      legendDataValues,
      legendType,
      valueRange.max,
      valueRange.min,
      legendClasses,
      legendReverseColors,
      useLinearColorScheme,
      manualBreaks,
      manualColors,
    ],
  );

  const fetchBoundaries = useCallback(async () => {
    if (!databaseId) {
      console.error('[DHIS2Map] No database selected');
      setError(t('No database selected'));
      setLoading(false);
      return;
    }
    if (!effectiveBoundaryLevels || effectiveBoundaryLevels.length === 0) {
      // eslint-disable-next-line no-console
      console.warn(
        '[DHIS2Map] No boundary levels provided:',
        effectiveBoundaryLevels,
      );
      setError(
        t(
          'Please select at least one boundary level in the chart configuration',
        ),
      );
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    setBoundaryPendingStalled(false);
    setFocusedParentBoundaries([]);

    try {
      const endpointToUse = boundaryLoadMethod || 'geoJSON';
      const useUgGeoJson = endpointToUse === 'ug_geojson';

      const loadWithEndpoint = async (
        endpoint: 'geoJSON' | 'geoFeatures' | 'ug_geojson',
        levels: number[],
        parentOuIds?: string[],
        forceWithoutInstanceIds?: boolean,
      ): Promise<GeoFeatureLoadResult> => {
        if (endpoint === 'ug_geojson') {
          const allFeatures = buildBoundaryFeaturesFromUgandaGeoJson(levels);
          const featuresByLevel = new Map<number, DHIS2GeoJSONFeature[]>();
          levels.forEach(level => {
            featuresByLevel.set(
              level,
              allFeatures as unknown as DHIS2GeoJSONFeature[],
            );
          });
          return {
            featuresByLevel,
            allFeatures: allFeatures as unknown as DHIS2GeoJSONFeature[],
            totalCount: allFeatures.length,
            fromCache: true,
            backgroundRefreshInProgress: false,
            loadTimeMs: 0,
            errors: [],
            pendingRetry: false,
          };
        }

        return loadDHIS2GeoFeatures({
          databaseId,
          chartId,
          dashboardId,
          sourceInstanceIds: forceWithoutInstanceIds
            ? []
            : normalizedSourceInstanceIds,
          levels,
          parentOuIds,
          endpoint,
          cacheKeyPrefix: 'dhis2map_boundaries',
          cacheDuration: 24 * 60 * 60 * 1000, // 24 hours persistent cache
          enableBackgroundRefresh: true,
          forceRefresh: false,
        });
      };

      const loadBoundaryResult = async (
        levels: number[],
        parentOuIds?: string[],
      ) => {
        let result = await loadWithEndpoint(endpointToUse, levels, parentOuIds);
        if (result.totalCount === 0 && !useUgGeoJson) {
          const fallbackEndpoint =
            endpointToUse === 'geoJSON' ? 'geoFeatures' : 'geoJSON';
          // eslint-disable-next-line no-console
          console.warn(
            `[DHIS2Map] No boundaries returned from ${endpointToUse}. Falling back to ${fallbackEndpoint}`,
          );
          result = await loadWithEndpoint(
            fallbackEndpoint,
            levels,
            parentOuIds,
          );
        }
        if (
          result.totalCount === 0 &&
          normalizedSourceInstanceIds.length > 0 &&
          !useUgGeoJson
        ) {
          // Some datasets can return empty boundaries when instance scoping is too restrictive.
          // Retry once without instance scope before surfacing an error.
          // eslint-disable-next-line no-console
          console.warn(
            `[DHIS2Map] No boundaries returned with instance_ids (${normalizedSourceInstanceIds.join(
              ',',
            )}). Retrying without instance scope.`,
          );
          result = await loadWithEndpoint(
            endpointToUse,
            levels,
            parentOuIds,
            true,
          );
          if (result.totalCount === 0) {
            const fallbackEndpoint =
              endpointToUse === 'geoJSON' ? 'geoFeatures' : 'geoJSON';
            result = await loadWithEndpoint(
              fallbackEndpoint,
              levels,
              parentOuIds,
              true,
            );
          }
        }
        return result;
      };

      let requestedLevels = effectiveBoundaryLevels;
      let requestedParentIds: string[] | undefined;
      let selectedParents: BoundaryFeature[] = [];
      let focusedRequest: FocusedBoundaryRequest | null = null;

      if (enableDrill && drillState.parentId) {
        requestedLevels = [drillState.currentLevel];
        requestedParentIds = [drillState.parentId];
        setActiveFocusedBoundaryRequest(null);
        setFocusedParentBoundaries([]);
      } else if (
        shouldFocusSelectedBoundaries &&
        resolvedPrimaryBoundaryLevel > 0
      ) {
        const parentResult = await loadBoundaryResult([
          resolvedPrimaryBoundaryLevel,
        ]);
        const parentFeatures = convertToBoundaryFeatures(
          parentResult.allFeatures,
        );
        focusedRequest = resolveFocusedBoundaryRequest({
          enabled: true,
          currentLevel: resolvedPrimaryBoundaryLevel,
          maxAvailableLevel: maxAvailableBoundaryLevel,
          parentFeatures,
          getFeatureValue: getParentSelectionValueRef.current,
        });

        if (focusedRequest.childLevel && focusedRequest.parentIds.length > 0) {
          requestedLevels = [focusedRequest.childLevel];
          requestedParentIds = focusedRequest.parentIds;
          selectedParents = focusedRequest.selectedParents;
          setActiveFocusedBoundaryRequest(focusedRequest);
          setFocusedParentBoundaries(selectedParents);
        } else {
          setActiveFocusedBoundaryRequest(null);
          setFocusedParentBoundaries([]);
        }
      } else {
        setActiveFocusedBoundaryRequest(null);
        setFocusedParentBoundaries([]);
      }

      let result = await loadBoundaryResult(
        requestedLevels,
        requestedParentIds,
      );

      if (
        result.totalCount === 0 &&
        requestedLevels.length > 0 &&
        resolvedPrimaryBoundaryLevel > 0 &&
        !requestedLevels.includes(resolvedPrimaryBoundaryLevel)
      ) {
        // If selected levels return no boundaries, retry once with the
        // resolved primary level. This guards against stale/misaligned
        // metadata level mappings in some DHIS2 sources.
        // eslint-disable-next-line no-console
        console.warn(
          `[DHIS2Map] No boundaries for selected levels (${requestedLevels.join(
            ',',
          )}). Retrying with primary level ${resolvedPrimaryBoundaryLevel}.`,
        );
        result = await loadBoundaryResult(
          [resolvedPrimaryBoundaryLevel],
          requestedParentIds,
        );
      }

      if (
        focusedRequest &&
        requestedParentIds?.length &&
        result.totalCount === 0
      ) {
        // eslint-disable-next-line no-console
        console.warn(
          `[DHIS2Map] No child boundaries returned for focused selection. Falling back to selected parent boundaries.`,
        );
        setActiveFocusedBoundaryRequest(null);
        setBoundaries(selectedParents);
        return;
      }

      if (result.errors.length > 0) {
        // eslint-disable-next-line no-console
        console.warn('[DHIS2Map] Errors during boundary fetch:', result.errors);
      }

      // Backend returned pending status — boundaries are being prepared
      // asynchronously. Show a friendly message and auto-retry.
      if (result.pendingRetry) {
        const nextRetryCount = boundaryPendingRetryCount + 1;
        if (nextRetryCount > MAX_PENDING_BOUNDARY_RETRIES) {
          setBoundaryPendingStalled(true);
          setBoundaryPendingRetryCount(0);
          setError(
            t(
              'Boundary staging is taking longer than expected. Retry now or check DHIS2 staging diagnostics.',
            ),
          );
          setLoading(false);
          return;
        }
        setBoundaryPendingRetryCount(nextRetryCount);
        setError(
          t(
            'Map boundaries are being prepared in the background. The map will refresh automatically.',
          ),
        );
        setLoading(false);
        const retryMs = result.retryAfterMs ?? 8000;
        if (boundaryPendingRetryTimerRef.current) {
          clearTimeout(boundaryPendingRetryTimerRef.current);
        }
        boundaryPendingRetryTimerRef.current = setTimeout(() => {
          setError(null);
          setLoading(true);
          lastLoadedBoundaryRequestKeyRef.current = null;
          fetchBoundaries();
        }, retryMs);
        return;
      }
      setBoundaryPendingRetryCount(0);
      setBoundaryPendingStalled(false);

      if (result.totalCount === 0) {
        setError(t('No boundary data found for selected levels'));
        setLoading(false);
        return;
      }
      const validFeatures = convertToBoundaryFeatures(result.allFeatures);

      // Debug: Check if features have valid geometry
      const featuresWithGeometry = validFeatures.filter(
        f => f.geometry && f.geometry.coordinates,
      );
      if (featuresWithGeometry.length < validFeatures.length) {
        console.warn('[DHIS2Map] Some features missing geometry:', {
          total: validFeatures.length,
          withGeometry: featuresWithGeometry.length,
          missing: validFeatures.length - featuresWithGeometry.length,
        });
      }

      setBoundaries(validFeatures);
    } catch (err: any) {
      const message = err?.message || '';

      // eslint-disable-next-line no-console
      console.error('[DHIS2Map] Boundary fetch error:', err);

      if (message.includes('timed out') || message.includes('timeout')) {
        setError(
          t(
            'Request timed out - the DHIS2 server may be slow. Try refreshing.',
          ),
        );
      } else if (
        message.includes('401') ||
        message.includes('authentication')
      ) {
        setError(t('Authentication failed - check DHIS2 credentials'));
      } else if (message.includes('404')) {
        setError(t('Database not found'));
      } else if (message.includes('500')) {
        setError(t('Server error while fetching boundaries'));
      } else {
        setError(t('Failed to load map boundaries: ') + message);
      }
    } finally {
      setLoading(false);
    }
  }, [
    boundaryPendingRetryCount,
    databaseId,
    chartId,
    dashboardId,
    normalizedSourceInstanceIds,
    effectiveBoundaryLevels,
    boundaryLoadMethod,
    shouldFocusSelectedBoundaries,
    enableDrill,
    drillState.currentLevel,
    drillState.parentId,
    resolvedPrimaryBoundaryLevel,
    maxAvailableBoundaryLevel,
    // The getter itself remains behind a ref; the stable membership key above
    // intentionally retriggers only when the selected geography changes.
  ]);

  // Create a stable string representation of boundary levels for change detection
  const boundaryLevelsKey = useMemo(
    () => (effectiveBoundaryLevels || []).sort((a, b) => a - b).join(','),
    [effectiveBoundaryLevels],
  );
  const sourceInstanceIdsKey = useMemo(
    () => normalizedSourceInstanceIds.join(','),
    [normalizedSourceInstanceIds],
  );

  // Fetch boundaries when levels change
  useEffect(() => {
    // Build a stable key from the config values that actually matter for
    // boundary fetching.  If fetchBoundaries is recreated (e.g. because a
    // prop array got a new reference with the same content) but the
    // meaningful config hasn't changed, the guard below prevents a redundant
    // setLoading(true) + re-fetch cycle that would make the map appear
    // permanently loading.
    const boundaryRequestKey = [
      databaseId ?? 'none',
      boundaryLevelsKey,
      sourceInstanceIdsKey,
      shouldFocusSelectedBoundaries ? focusedParentSelectionKey : '',
      enableDrill ? drillState.currentLevel : '',
      enableDrill ? drillState.parentId || '' : '',
    ].join('|');

    if (lastLoadedBoundaryRequestKeyRef.current === boundaryRequestKey) {
      return; // same config — do not re-fetch
    }

    // Only call fetchBoundaries if we have valid level and database info
    if (databaseId) {
      everHadDatabaseIdRef.current = true;
    }

    if (
      databaseId &&
      effectiveBoundaryLevels &&
      effectiveBoundaryLevels.length > 0
    ) {
      // Cancel any pending retry when the config itself changes.
      if (boundaryPendingRetryTimerRef.current) {
        clearTimeout(boundaryPendingRetryTimerRef.current);
        boundaryPendingRetryTimerRef.current = null;
      }
      // Optimistically mark config as loaded so concurrent/duplicate invocations
      // of this effect (triggered by fetchBoundaries being recreated) are ignored.
      lastLoadedBoundaryRequestKeyRef.current = boundaryRequestKey;
      // Reset loading state and fetch new boundaries
      setLoading(true);
      fetchBoundaries();
    } else {
      console.warn('[DHIS2Map] Not fetching boundaries:', {
        hasDatabaseId: !!databaseId,
        hasEffectiveLevels: !!effectiveBoundaryLevels,
        levelsLength: effectiveBoundaryLevels?.length || 0,
      });
      // Only show the "no database" error if we have previously had a valid
      // databaseId — while the datasource is still loading (placeholder),
      // databaseId is undefined but the error would be spurious.
      if (!databaseId && everHadDatabaseIdRef.current) {
        setError(
          t(
            'Database connection not found. Please ensure your dataset is linked to a DHIS2 database.',
          ),
        );
      }
      // Always clear loading when we've decided not to fetch boundaries — the
      // map should not remain stuck on the loading overlay indefinitely.
      setLoading(false);
    }
    return () => {
      if (boundaryPendingRetryTimerRef.current) {
        clearTimeout(boundaryPendingRetryTimerRef.current);
        boundaryPendingRetryTimerRef.current = null;
      }
    };
  }, [
    boundaryLevelsKey,
    sourceInstanceIdsKey,
    databaseId,
    fetchBoundaries,
    shouldFocusSelectedBoundaries,
    focusedParentSelectionKey,
    enableDrill,
    drillState.currentLevel,
    drillState.parentId,
  ]);

  const handleDrillDown = useCallback(
    (feature: BoundaryFeature) => {
      const hasReachedLastLevel =
        Number.isFinite(maxAvailableBoundaryLevel) &&
        drillState.currentLevel >= Number(maxAvailableBoundaryLevel);
      if (
        !enableDrill ||
        hasReachedLastLevel ||
        feature.properties.hasChildrenWithCoordinates === false
      ) {
        return;
      }

      const newLevel = drillState.currentLevel + 1;
      const newBreadcrumbs = [
        ...drillState.breadcrumbs,
        {
          id: feature.id,
          name: feature.properties.name,
          level: drillState.currentLevel,
        },
      ];

      setDrillState({
        currentLevel: newLevel,
        parentId: feature.id,
        parentName: feature.properties.name,
        breadcrumbs: newBreadcrumbs,
      });

      onDrillDown?.(feature.id, feature.properties.name);

      if (setDataMask) {
        const filterValues = Array.from(
          new Set([feature.properties.name, feature.id].filter(Boolean)),
        );
        setDataMask({
          extraFormData: {
            filters: [
              {
                col: effectiveOrgUnitDataColumn,
                op: 'IN',
                val: filterValues,
              },
            ],
          },
          filterState: {
            value: filterValues,
            label: feature.properties.name,
          },
        });
      }
    },
    [
      drillState,
      effectiveOrgUnitDataColumn,
      enableDrill,
      maxAvailableBoundaryLevel,
      onDrillDown,
      setDataMask,
    ],
  );

  const handleDrillUp = useCallback(
    (toIndex?: number) => {
      if (drillState.breadcrumbs.length === 0) {
        return;
      }

      let newBreadcrumbs: typeof drillState.breadcrumbs;
      let newLevel: number;
      let newParentId: string | null;
      let newParentName: string | null;

      const defaultLevel = resolvedPrimaryBoundaryLevel;

      if (toIndex !== undefined && toIndex >= 0) {
        newBreadcrumbs = drillState.breadcrumbs.slice(0, toIndex);
        const targetCrumb = drillState.breadcrumbs[toIndex - 1];
        newLevel = targetCrumb?.level + 1 || defaultLevel;
        newParentId = targetCrumb?.id || null;
        newParentName = targetCrumb?.name || null;
      } else {
        newBreadcrumbs = drillState.breadcrumbs.slice(0, -1);
        const lastCrumb = newBreadcrumbs[newBreadcrumbs.length - 1];
        newLevel = lastCrumb?.level + 1 || defaultLevel;
        newParentId = lastCrumb?.id || null;
        newParentName = lastCrumb?.name || null;
      }

      setDrillState({
        currentLevel: newLevel,
        parentId: newParentId,
        parentName: newParentName,
        breadcrumbs: newBreadcrumbs,
      });

      if (setDataMask) {
        const parentCrumb = newBreadcrumbs[newBreadcrumbs.length - 1];
        if (!parentCrumb) {
          setDataMask({
            extraFormData: {},
            filterState: { value: null, label: '' },
          });
        } else {
          const filterValues = Array.from(
            new Set([parentCrumb.name, parentCrumb.id].filter(Boolean)),
          );
          setDataMask({
            extraFormData: {
              filters: [
                {
                  col:
                    boundaryLevelColumns[parentCrumb.level] ||
                    effectiveOrgUnitDataColumn,
                  op: 'IN',
                  val: filterValues,
                },
              ],
            },
            filterState: {
              value: filterValues,
              label: parentCrumb.name,
            },
          });
        }
      }
    },
    [
      boundaryLevelColumns,
      drillState,
      effectiveOrgUnitDataColumn,
      resolvedPrimaryBoundaryLevel,
      setDataMask,
    ],
  );

  const selectedBoundaryIds = useMemo(() => {
    const ids = new Set<string>();
    boundaries.forEach(feature => {
      if (getFeatureValue(feature) !== undefined) {
        ids.add(feature.id);
      }
    });
    return ids;
  }, [boundaries, getFeatureValue]);

  useEffect(() => {
    const hasBoundaryData = boundaries.length > 0;
    const hasMetricData = dataMap.size > 0 || dataMapByName.size > 0;
    const hasRows = filteredData.length > 0;

    if (
      !databaseId ||
      loading ||
      !hasBoundaryData ||
      !hasMetricData ||
      !hasRows ||
      selectedBoundaryIds.size > 0
    ) {
      return;
    }

    const noMatchKey = [
      databaseId,
      boundaryLevelsKey,
      sourceInstanceIdsKey,
      effectiveOrgUnitDataColumn || '',
      resolvedEffectiveOrgUnitColumn || '',
      metric || '',
      Array.from(dataMap.keys()).slice(0, 20).join(','),
      Array.from(dataMapByName.keys()).slice(0, 20).join(','),
    ].join('|');

    if (lastNoMatchBoundaryRefreshKeyRef.current === noMatchKey) {
      setError(
        t(
          'Map boundaries loaded, but none matched the dataset org units. Check the selected org unit column, boundary level, and DHIS2 source instance.',
        ),
      );
      return;
    }

    lastNoMatchBoundaryRefreshKeyRef.current = noMatchKey;
    setError(
      t(
        'Refreshing map boundaries because the cached boundaries did not match the dataset org units.',
      ),
    );

    clearGeoFeatureCache(databaseId, 'dhis2map_boundaries')
      .catch(error => {
        // eslint-disable-next-line no-console
        console.warn('[DHIS2Map] Failed to clear boundary cache:', error);
      })
      .finally(() => {
        lastLoadedBoundaryRequestKeyRef.current = null;
        fetchBoundaries();
      });
  }, [
    boundaries,
    boundaryLevelsKey,
    dataMap,
    dataMapByName,
    databaseId,
    effectiveOrgUnitDataColumn,
    fetchBoundaries,
    filteredData.length,
    loading,
    metric,
    resolvedEffectiveOrgUnitColumn,
    selectedBoundaryIds.size,
    sourceInstanceIdsKey,
  ]);

  const displayBoundaries = useMemo(() => {
    if (boundaries.length === 0) {
      console.warn('[DHIS2Map] No boundaries available to display');
      return [];
    }

    const visibleBoundaries = resolveDisplayedBoundaries({
      boundaries,
      selectedBoundaryIds,
      showAllBoundaries,
    });

    // Validate boundaries have proper geometry
    const validBoundaries = visibleBoundaries.filter(boundary => {
      if (!boundary.geometry || !boundary.geometry.coordinates) {
        console.warn(
          '[DHIS2Map] Invalid boundary geometry:',
          boundary.id,
          boundary,
        );
        return false;
      }
      return true;
    });

    return validBoundaries;
  }, [boundaries, selectedBoundaryIds, showAllBoundaries]);

  // Showing all boundaries is a styling choice and must not prevent the map
  // viewport from following a narrower dashboard-filter selection.
  const viewportFocusBoundaries = useMemo(
    () =>
      resolveViewportFocusBoundaries({
        displayBoundaries,
        selectedBoundaryIds,
        hasActiveBoundaryFilter: hasDashboardGeographyFilter,
      }),
    [displayBoundaries, hasDashboardGeographyFilter, selectedBoundaryIds],
  );

  const displayBoundaryIdsSignature = useMemo(
    () =>
      displayBoundaries
        .map(boundary => boundary.id)
        .sort()
        .join(','),
    [displayBoundaries],
  );

  const levelBorderColorSignature = useMemo(
    () =>
      (levelBorderColors || [])
        .map(
          levelColor =>
            `${levelColor.level}:${levelColor.color.r},${levelColor.color.g},${levelColor.color.b},${levelColor.color.a}`,
        )
        .join('|'),
    [levelBorderColors],
  );

  const shouldStyleUnselectedAreas = useMemo(
    () =>
      showAllBoundaries &&
      styleUnselectedAreas &&
      selectedBoundaryIds.size > 0 &&
      selectedBoundaryIds.size < displayBoundaries.length,
    [
      displayBoundaries.length,
      selectedBoundaryIds.size,
      showAllBoundaries,
      styleUnselectedAreas,
    ],
  );

  const getFeatureStyle = useCallback(
    (feature: BoundaryFeature) => {
      // Ensure feature has valid geometry
      if (!feature || !feature.geometry) {
        console.warn('[DHIS2Map] Feature missing geometry:', feature);
        return {
          fillColor: '#cccccc',
          fillOpacity: 0.3,
          color: '#666666',
          weight: 1,
        };
      }

      // Bubble mode: the value is shown by the overlaid circles, so the
      // polygons carry no fill — but keep the boundaries clearly visible using
      // the configured border color / width (and per-level border colours), so
      // they read against any base map.
      if (isBubbleMode) {
        let bubbleBorderColor = `rgba(${strokeColor.r},${strokeColor.g},${strokeColor.b},${strokeColor.a})`;
        if (levelBorderColors && levelBorderColors.length > 0) {
          const rawLevel = feature.properties.level;
          const level =
            typeof rawLevel === 'string'
              ? parseInt(rawLevel, 10)
              : rawLevel || 1;
          const levelColor = levelBorderColors.find(l => l.level === level);
          if (levelColor) {
            bubbleBorderColor = `rgba(${levelColor.color.r},${levelColor.color.g},${levelColor.color.b},${levelColor.color.a})`;
          }
        }
        const bubbleBorderWidth =
          typeof strokeWidth === 'number' && Number.isFinite(strokeWidth)
            ? Math.max(strokeWidth, 0.75)
            : 1;
        return {
          fillOpacity: 0,
          color: bubbleBorderColor,
          weight: bubbleBorderWidth,
          opacity: 1,
        };
      }

      const value = getFeatureValue(feature);

      const noDataColorRgb = `rgba(${legendNoDataColor.r},${legendNoDataColor.g},${legendNoDataColor.b},${legendNoDataColor.a})`;
      const unselectedFillRgb = `rgba(${unselectedAreaFillColor.r},${unselectedAreaFillColor.g},${unselectedAreaFillColor.b},${unselectedAreaFillColor.a})`;
      const unselectedBorderRgb = `rgba(${unselectedAreaBorderColor.r},${unselectedAreaBorderColor.g},${unselectedAreaBorderColor.b},${unselectedAreaBorderColor.a})`;
      const isSelectedArea = value !== undefined;

      // Determine fill color based on data
      let fillColor = noDataColorRgb;
      const configuredOpacity =
        typeof opacity === 'number' && Number.isFinite(opacity) ? opacity : 0.7;
      let fillOpacityValue = configuredOpacity;
      let borderColor = `rgba(${strokeColor.r},${strokeColor.g},${strokeColor.b},${strokeColor.a})`;
      let borderWidth =
        typeof strokeWidth === 'number' && Number.isFinite(strokeWidth)
          ? strokeWidth
          : 1;

      // Whether the user has picked a Border Color other than the default
      // white. If so we respect it below instead of the auto-derived border.
      const borderColorIsCustom = !(
        strokeColor.r === 255 &&
        strokeColor.g === 255 &&
        strokeColor.b === 255
      );

      if (isSelectedArea) {
        // Areas with data: use color scale
        fillColor = colorScale(value);
        // Keep matched polygons visible even when a saved chart carries
        // an accidental zero/near-zero fill opacity.
        fillOpacityValue = Math.max(configuredOpacity, 0.2);
        // Respect an explicitly chosen Border Color; otherwise keep the border
        // visually tied to the thematic key colour (a more specific border mode
        // below can still override).
        borderColor = borderColorIsCustom
          ? `rgba(${strokeColor.r},${strokeColor.g},${strokeColor.b},${strokeColor.a})`
          : darkenColor(fillColor, 0.3);
      } else if (shouldStyleUnselectedAreas) {
        fillColor = unselectedFillRgb;
        fillOpacityValue = Math.max(unselectedAreaFillOpacity, 0.3);
        borderColor = unselectedBorderRgb;
        borderWidth = Math.max(unselectedAreaBorderWidth || 0, 1);
      } else {
        // Areas without data: make clearly visible, not almost transparent
        fillOpacityValue = Math.max(configuredOpacity * 0.6, 0.3);
      }

      const isSelected = selectedFeatureId === feature.id;

      // Auto-theme and level border colors only apply to selected/thematic areas.
      if (isSelectedArea && autoThemeBorders) {
        borderColor = darkenColor(fillColor, 0.4);
      } else if (
        isSelectedArea &&
        levelBorderColors &&
        levelBorderColors.length > 0
      ) {
        // Convert level to number (API returns string like '3')
        const rawLevel = feature.properties.level;
        const level =
          typeof rawLevel === 'string' ? parseInt(rawLevel, 10) : rawLevel || 1;
        const levelColor = levelBorderColors.find(l => l.level === level);

        if (levelColor) {
          borderColor = `rgba(${levelColor.color.r},${levelColor.color.g},${levelColor.color.b},${levelColor.color.a})`;
        }
      }

      if (isSelected) {
        borderWidth = Math.max(borderWidth + 1.5, strokeWidth + 2);
        borderColor = darkenColor(borderColor, 0.25);
        fillOpacityValue = Math.min(fillOpacityValue + 0.1, 1);
      }

      const style = {
        color: borderColor,
        weight: borderWidth,
        fillColor,
        fillOpacity: fillOpacityValue,
      };

      return style;
    },
    [
      getFeatureValue,
      legendNoDataColor,
      opacity,
      strokeColor,
      strokeWidth,
      autoThemeBorders,
      levelBorderColors,
      colorScale,
      selectedFeatureId,
      shouldStyleUnselectedAreas,
      unselectedAreaFillColor,
      unselectedAreaFillOpacity,
      unselectedAreaBorderColor,
      unselectedAreaBorderWidth,
      isBubbleMode,
    ],
  );

  const getFocusedParentStyle = useCallback(
    () => ({
      color: darkenColor(
        `rgba(${strokeColor.r},${strokeColor.g},${strokeColor.b},${strokeColor.a})`,
        0.15,
      ),
      weight: Math.max(strokeWidth + 1.25, 2),
      fillOpacity: 0,
      opacity: 1,
      dashArray: '6 3',
    }),
    [strokeColor, strokeWidth],
  );

  const onEachFeature = useCallback(
    (feature: BoundaryFeature, layer: L.Layer) => {
      const vectorLayer = layer as L.Path & {
        getElement?: () => SVGElement | null;
      };
      const value = getFeatureValue(feature);
      const tooltipRow = getTooltipRowForFeature(feature);
      const tooltipContent = `
        <div class="dhis2-map-tooltip">
          <strong>${feature.properties.name}</strong>
          <br/>
          ${metricDisplayName}: ${value !== undefined ? formatValue(value) : 'No data'}
          ${
            tooltipColumns
              ?.map(col =>
                tooltipRow
                  ? `<br/>${col}: ${String(
                      getRowColumnValue(tooltipRow, col, 'dimension') ?? '',
                    )}`
                  : '',
              )
              .join('') || ''
          }
        </div>
      `;

      layer.bindTooltip(tooltipContent, {
        // Keep the tooltip anchored to the area instead of repositioning it
        // for every pointer movement. This reduces work on dense maps.
        sticky: false,
        permanent: false,
        direction: 'auto',
        className: 'dhis2-map-tooltip-container',
      });

      const handlers: Record<string, () => void> = {};

      // Add hover handlers for better interactivity
      handlers.mouseover = () => {
        const originalStyle = getFeatureStyle(feature);
        vectorLayer.setStyle({
          ...originalStyle,
          weight: Math.max(originalStyle.weight ?? 1, (strokeWidth ?? 1) + 1),
          opacity: 1,
          fillOpacity: Math.min((originalStyle.fillOpacity ?? 0.7) + 0.1, 1),
        });
        vectorLayer.bringToFront?.();
      };

      handlers.mouseout = () => {
        layer.closeTooltip();
        // Reset to original style
        const originalStyle = getFeatureStyle(feature);
        vectorLayer.setStyle(originalStyle);
      };

      handlers.click = () => {
        setSelectedFeatureId(feature.id);
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        handleDrillDown(feature);
      };

      layer.on(handlers);

      const element = vectorLayer.getElement?.() as SVGElement | undefined;
      if (element) {
        element.setAttribute('tabindex', '-1');
        element.setAttribute('focusable', 'false');
        element.style.outline = 'none';
      }

      // On-map value labels are rendered separately by <LabelLayer/>, which is
      // React-managed so labels never stack or go stale when the period changes.
    },
    [
      getFeatureValue,
      getTooltipRowForFeature,
      getFeatureStyle,
      metric,
      metricDisplayName,
      getRowColumnValue,
      resolvedEffectiveOrgUnitColumn,
      tooltipColumns,
      enableDrill,
      handleDrillDown,
      strokeWidth,
    ],
  );

  // Only block the full overlay on data loading — boundary loading is
  // progressive and the chart can render data immediately once available.
  const showMapLoadingOverlay = dhis2DataLoading || stagedLocalDataLoading;
  const boundaryLoading = loading;
  const isMaskEnabled =
    boundaryFocusMaskStyle !== 'off' &&
    (showAllBoundaries || focusSelectedBoundaryWithChildren);

  const handleRetryBoundariesNow = useCallback(() => {
    setBoundaryPendingStalled(false);
    setBoundaryPendingRetryCount(0);
    setError(null);
    lastLoadedBoundaryRequestKeyRef.current = null;
    setLoading(true);
    fetchBoundaries();
  }, [fetchBoundaries]);

  const titleColorCss = colorValueToCss(chartTitleColor) ?? '#1f2937';
  const subtitleColorCss = colorValueToCss(chartSubtitleColor) ?? '#6b7280';
  const hasChartTitle = Boolean(chartTitle || chartSubtitle);

  // Period shown under the metric in the exported legend. Mirrors what the
  // period slider is currently showing.
  const exportPeriodLabel = useMemo(() => {
    if (!orderedPeriods.length) return undefined;
    const at = (index: number) =>
      orderedPeriods[clampPeriodIndex(index, orderedPeriods)];
    const start = at(periodWindow[0]);
    const end = at(periodWindow[1]);
    const label = (code?: string) =>
      code ? formatDHIS2Period(code) || code : undefined;
    const startLabel = label(start);
    const endLabel = label(end);
    if (!startLabel) return undefined;
    return startLabel === endLabel ? startLabel : `${startLabel} – ${endLabel}`;
  }, [orderedPeriods, periodWindow]);

  /*
    Export-only legend derivations. The on-screen LegendPanel keeps using its
    own call to computeLegendItems, so nothing here changes what the map shows.
  */
  const exportLegendItems = useMemo(() => {
    const items = computeLegendItems({
      colorScale,
      valueRange,
      classes: legendClasses,
      manualBreaks,
      manualColors,
      stagedLegendDefinition: effectiveStagedLegendDefinition,
      legendEntries: computedLegendEntries,
    });
    const counts = countFeaturesPerClass(
      items,
      displayBoundaries.map(feature => getFeatureValue(feature)),
    );
    return items.map((item, index) => ({
      key: item.key,
      color: item.color,
      label: item.label,
      count: counts[index],
    }));
  }, [
    colorScale,
    valueRange,
    legendClasses,
    manualBreaks,
    manualColors,
    effectiveStagedLegendDefinition,
    computedLegendEntries,
    displayBoundaries,
    getFeatureValue,
  ]);

  /*
    The organisation-unit key. Shown even for a single level — that is the
    common case and the one the DHIS2 reference illustrates. Falls back to the
    plain boundary stroke when no per-level colours are configured.
  */
  const exportLevelItems = useMemo(() => {
    const rgba = (c: { r: number; g: number; b: number; a: number }) =>
      `rgba(${c.r},${c.g},${c.b},${c.a})`;
    const nameFor = (level: number) =>
      boundaryLevelLabels?.[level] || `Level ${level}`;

    if (levelBorderColors?.length) {
      return levelBorderColors.map(levelConfig => ({
        key: String(levelConfig.level),
        color: rgba(levelConfig.color),
        width: levelConfig.width || 1,
        label: nameFor(levelConfig.level),
      }));
    }
    return (boundaryLevels || []).map(level => ({
      key: String(level),
      color: rgba(strokeColor),
      width: 1,
      label: nameFor(level),
    }));
  }, [boundaryLevelLabels, boundaryLevels, levelBorderColors, strokeColor]);

  /*
    Image export. The spec is rebuilt every render and mirrored into a ref that
    a stable getter reads, so "Download as image" always sees current state
    without re-registering — and without the exporter holding a stale closure.
  */
  const exportSpec: MapExportSpec = {
    rootElement: null,
    mapInstance: mapInstanceRef.current,
    boundaries: displayBoundaries,
    title: chartTitle,
    subtitle: chartSubtitle,
    metricName: metricDisplayName,
    periodLabel: exportPeriodLabel,
    legendItems: exportLegendItems,
    noDataColor: `rgba(${legendNoDataColor.r},${legendNoDataColor.g},${legendNoDataColor.b},${legendNoDataColor.a})`,
    levelItems: exportLevelItems,
    levelsHeading: t('Organisation units'),
    attributionHtml: BASE_MAPS[currentBasemap]?.attribution,
    backgroundColor: chartBackgroundColor,
    // Pinned to the map frame's top-left in the export regardless of where it
    // sits on screen — that is the conventional spot for a printed map, and the
    // frame's other corners carry the scale bar and attribution.
    compassNode: compassVisible ? (
      <MapCompass
        position="topleft"
        style={(compassStyle as CompassStyle) || 'north_badge'}
      />
    ) : undefined,
  };

  const exportSpecRef = useRef(exportSpec);
  useEffect(() => {
    exportSpecRef.current = exportSpec;
  });

  useEffect(() => {
    registerMapExporter(exportId, () => ({
      ...exportSpecRef.current,
      // Resolved at download time — the ref is empty on the first render.
      rootElement: mapRootRef.current,
    }));
    return () => unregisterMapExporter(exportId);
  }, [exportId]);

  return (
    <MapWrapper
      ref={mapRootRef}
      {...{ [MAP_EXPORT_ID_ATTRIBUTE]: exportId }}
      $transparentCardContainer={transparentCardContainer}
      style={{ width, height }}
    >
      <MapCanvas $backgroundColor={chartBackgroundColor}>
        {/*
          Always render the overlay wrapper (toggled with `display`) so the
          MapContainer keeps a stable child position — otherwise React would
          remount the Leaflet map when the title appears/disappears, leaving the
          tiles half-rendered.
        */}
        <div
          className="dhis2-map-title-overlay"
          style={{
            position: 'absolute',
            top: 8,
            left: 0,
            right: 0,
            zIndex: 1000,
            pointerEvents: 'none',
            display: hasChartTitle ? 'block' : 'none',
            textAlign: chartTitleAlign === 'left' ? 'left' : 'center',
            padding: chartTitleAlign === 'left' ? '0 12px' : 0,
          }}
        >
          {chartTitle && (
            <div
              style={{
                fontSize: 16,
                fontWeight: 600,
                color: titleColorCss,
                lineHeight: 1.3,
              }}
            >
              {chartTitle}
            </div>
          )}
          {chartSubtitle && (
            <div
              style={{
                fontSize: 12,
                color: subtitleColorCss,
                lineHeight: 1.3,
              }}
            >
              {chartSubtitle}
            </div>
          )}
        </div>
        {/* @ts-ignore - React 19 compatibility */}
        <MapContainer
          key="dhis2-map-container"
          center={[1.3733, 32.2903]}
          zoom={7}
          zoomSnap={0.25}
          zoomDelta={0.25}
          zoomControl={false}
          scrollWheelZoom={false}
          dragging={interactionEnabled}
          doubleClickZoom={interactionEnabled}
          style={{ width: '100%', height: '100%' }}
          boxZoom={interactionEnabled}
          keyboard={interactionEnabled}
          touchZoom={interactionEnabled}
          // Attribution control hidden — the active-metric selector
          // floats in the same bottom-right corner. Basemap attribution
          // is still propagated through to the image exporter via
          // BASE_MAPS[...].attribution.
          attributionControl={false}
        >
          {/* @ts-ignore - React 19 compatibility */}
          <BaseMapLayer mapType={currentBasemap as any} />
          <MapInstanceBridge
            onReady={handleMapInstanceReady}
            width={width}
            height={height}
          />

          {/* Auto-focus map when boundaries load */}
          {/* @ts-ignore - React 19 compatibility */}
          <MapAutoFocus
            boundaries={viewportFocusBoundaries}
            enabled={!loading}
            viewportWidth={width}
            viewportHeight={height}
            layoutSignature={showFilters ? 'filters-open' : 'filters-closed'}
          />

          {/* Light basemap focus mask to de-emphasize areas outside boundaries */}
          {/* @ts-ignore - React 19 compatibility */}
          <BoundaryMask
            boundaries={displayBoundaries}
            enabled={isMaskEnabled}
            maskStyle={boundaryFocusMaskStyle}
          />

          {/* Explicit in-map zoom controls */}
          {/* @ts-ignore - React 19 compatibility */}
          <MapZoomButtons />
          {displayBoundaries.length > 0 && (
            <FocusButton boundaries={displayBoundaries} />
          )}

          {displayBoundaries.length > 0 &&
            /* @ts-ignore - React 19 compatibility */
            shouldFocusSelectedBoundaries &&
            focusedParentBoundaries.length > 0 && (
              <DynamicGeoJSON
                data={
                  {
                    type: 'FeatureCollection',
                    features: focusedParentBoundaries,
                  } as any
                }
                style={getFocusedParentStyle as any}
                onEachFeature={() => undefined}
                styleKey={`focus-parents-${focusedParentBoundaries
                  .map(feature => feature.id)
                  .sort()
                  .join(',')}-${strokeWidth}-${JSON.stringify(strokeColor)}`}
              />
            )}
          {displayBoundaries.length > 0 && (
            /* @ts-ignore - React 19 compatibility */
            <DynamicGeoJSON
              data={
                {
                  type: 'FeatureCollection',
                  features: displayBoundaries,
                } as any
              }
              style={getFeatureStyle as any}
              onEachFeature={onEachFeature as any}
              styleKey={`levels-${boundaryLevelsKey}-drill-${drillState.currentLevel}-${drillState.parentId}-colors-${levelBorderColorSignature}-boundaries-${displayBoundaryIdsSignature}-mode-${mapRenderMode}`}
            />
          )}

          {isBubbleMode && displayBoundaries.length > 0 && (
            <BubbleLayer
              features={displayBoundaries}
              getValue={getFeatureValue}
              colorScale={colorScale}
              radiusScale={radiusScale}
              metricLabel={metricDisplayName}
              formatValue={formatValue}
              fillOpacity={opacity}
            />
          )}

          {/*
            On-map value labels. React-managed so changing the period unmounts
            stale labels and mounts fresh ones — no stacking, and no numbers on
            no-data areas. Suppressed in bubble mode (values live on the bubbles).
          */}
          {showLabels && !isBubbleMode && displayBoundaries.length > 0 && (
            <LabelLayer
              features={displayBoundaries}
              getValue={getFeatureValue}
              labelType={labelType as any}
              formatValue={formatValue}
              fontSize={labelFontSize}
              textColor={labelTextColor}
              total={Array.from(dataMap.values()).reduce(
                (sum, current) => sum + current,
                0,
              )}
            />
          )}
        </MapContainer>

        {!interactionEnabled && (
          <div
            className="map-interaction-overlay"
            role="button"
            tabIndex={0}
            onClick={() => setInteractionEnabled(true)}
            onKeyDown={event => {
              if (event.key === 'Enter' || event.key === ' ') {
                setInteractionEnabled(true);
              }
            }}
          >
            {t('Click to interact with map')}
          </div>
        )}

        <div
          {...{ [EXPORT_HIDE_ATTRIBUTE]: '' }}
          style={{
            position: 'absolute',
            top: 14,
            right: 14,
            zIndex: 1002,
          }}
        >
          <BaseMapSelector
            currentMap={currentBasemap}
            onMapChange={setCurrentBasemap}
          />
        </div>

        {enableDrill && drillState.breadcrumbs.length > 0 && (
          /* @ts-ignore - React 19 compatibility */
          <DrillControls
            breadcrumbs={drillState.breadcrumbs}
            onDrillUp={() => handleDrillUp()}
            onBreadcrumbClick={index => handleDrillUp(index)}
          />
        )}

        {showMapLoadingOverlay && (
          <div className="map-loading-overlay">
            <Spin size="large" />
            <span>{t('Loading map data...')}</span>
          </div>
        )}

        {!showMapLoadingOverlay && boundaryLoading && (
          <div
            style={{
              position: 'absolute',
              bottom: 12,
              right: 12,
              zIndex: 1000,
              background: 'rgba(255,255,255,0.85)',
              borderRadius: 6,
              padding: '4px 10px',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12,
              pointerEvents: 'none',
            }}
          >
            <Spin size="small" />
            <span>{t('Loading boundaries…')}</span>
          </div>
        )}

        {error && <div className="map-error-message">{error}</div>}
        {boundaryPendingStalled && (
          <div
            style={{
              position: 'absolute',
              top: 46,
              right: 8,
              zIndex: 1001,
              background: 'rgba(255, 255, 255, 0.98)',
              border: '1px solid rgba(148, 163, 184, 0.4)',
              borderRadius: 6,
              padding: '8px 10px',
            }}
          >
            <button
              type="button"
              onClick={handleRetryBoundariesNow}
              style={{
                border: '1px solid #94a3b8',
                background: '#f8fafc',
                borderRadius: 4,
                padding: '4px 8px',
                cursor: 'pointer',
                fontSize: 12,
              }}
            >
              {t('Retry boundaries now')}
            </button>
          </div>
        )}

        {/* Show message when no data is available (possibly due to query timeout) */}
        {!showMapLoadingOverlay && !error && effectiveData.length === 0 && (
          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              background: 'rgba(255, 255, 255, 0.95)',
              padding: '20px 30px',
              borderRadius: '8px',
              boxShadow: '0 2px 10px rgba(0,0,0,0.15)',
              zIndex: 1000,
              textAlign: 'center',
              maxWidth: '400px',
            }}
          >
            <div
              style={{ fontSize: '16px', fontWeight: 500, marginBottom: '8px' }}
            >
              {t('No data available')}
            </div>
            <div style={{ fontSize: '13px', color: '#666' }}>
              {t('The query returned no results. This could be due to:')}
              <ul
                style={{
                  textAlign: 'left',
                  margin: '10px 0',
                  paddingLeft: '20px',
                }}
              >
                <li>{t('Query timeout (try reducing date range)')}</li>
                <li>{t('No data for selected filters')}</li>
                <li>{t('Missing data in the source system')}</li>
              </ul>
            </div>
          </div>
        )}

        {/* Legend overlay — floats over the map */}
        {showLegend && (
          <LegendPanel
            colorScale={colorScale}
            valueRange={valueRange}
            position={(legendPosition as any) || 'bottomright'}
            displayType={
              (legendDisplayType as LegendDisplayType) || 'vertical_list'
            }
            fontSize={legendFontSize}
            description={mapDescription}
            classes={legendClasses}
            metricName={metricDisplayName}
            noDataColor={legendNoDataColor}
            levelBorderColors={levelBorderColors}
            levelLabels={boundaryLevelLabels}
            showBoundaryLegend={boundaryLevels && boundaryLevels.length > 1}
            manualBreaks={manualBreaks}
            manualColors={manualColors}
            stagedLegendDefinition={effectiveStagedLegendDefinition}
            legendEntries={computedLegendEntries}
          />
        )}

        {/* Compass overlay */}
        {compassVisible && (
          <MapCompass
            position={(compassPosition as any) || 'topright'}
            style={(compassStyle as CompassStyle) || 'north_badge'}
          />
        )}

        {!hideQuickFilters && quickFilterColumns.length > 0 && !loading && (
          <FloatingControls className="dhis2-map-quick-filters">
            <FloatingActionButton
              type="button"
              $active={showFilters}
              onClick={() => setShowFilters(!showFilters)}
              title="Toggle filters panel"
            >
              <FilterOutlined /> {t('Quick Filters')}
            </FloatingActionButton>
          </FloatingControls>
        )}
      </MapCanvas>

      {showPeriodSlider && orderedPeriods.length > 1 && (
        <div
          className="dhis2-map-period-datazoom-dock"
          style={{ flex: '0 0 auto' }}
        >
          <PeriodDataZoom
            periods={orderedPeriods}
            value={[
              clampPeriodIndex(periodWindow[0], orderedPeriods),
              clampPeriodIndex(periodWindow[1], orderedPeriods),
            ]}
            onChange={setPeriodWindow}
            formatLabel={code => formatDHIS2Period(code) || code}
            playIntervalMs={periodSliderPlaySpeed}
          />
        </div>
      )}

      {dhis2Data && dhis2Data.length > 0 && !loading && (
        <button
          onClick={() => setShowDataPreview(!showDataPreview)}
          style={{
            position: 'absolute',
            top: '16px',
            left: '16px',
            background: showDataPreview ? '#0066cc' : '#ffffff',
            color: showDataPreview ? '#ffffff' : '#333333',
            border: '2px solid #0066cc',
            padding: '8px 12px',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '12px',
            fontWeight: 500,
            zIndex: 1001,
            boxShadow: '0 2px 6px rgba(0, 0, 0, 0.15)',
          }}
          title="Toggle data preview panel"
        >
          📊 Data Preview
        </button>
      )}

      {showDataPreview && (
        /* @ts-ignore - React 19 compatibility */
        <DataPreviewPanel
          data={dhis2Data}
          loading={dhis2DataLoading}
          onClose={() => setShowDataPreview(false)}
        />
      )}

      {!hideQuickFilters && showFilters && (
        <QuickFiltersOverlay className="dhis2-map-quick-filters-panel">
          <FiltersPanel
            data={unfilteredEffectiveData}
            columns={quickFilterColumns}
            filters={localFilters}
            onChange={(col, values) => {
              setLocalFilters(prev => ({
                ...prev,
                [col]: values,
              }));
            }}
            onClose={() => setShowFilters(false)}
          />
        </QuickFiltersOverlay>
      )}
    </MapWrapper>
  );
}

export default DHIS2Map;
