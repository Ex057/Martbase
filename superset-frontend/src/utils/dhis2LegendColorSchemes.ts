/**
 * DHIS2 Legend Set → Superset Color Scheme bridge.
 *
 * Converts staged DHIS2 legend sets into CategoricalScheme instances and
 * registers them with the global CategoricalSchemeRegistry so they appear in
 * the color-scheme picker for ALL chart types (bar, line, pie, …) and not
 * only the DHIS2Map.
 *
 * Registration is idempotent — re-registering the same id overwrites with the
 * latest data, which is fine because the registry is a simple Map.
 */

import {
  CategoricalScheme,
  ColorSchemeGroup,
  getCategoricalSchemeRegistry,
} from '@superset-ui/core';
import { PRO_THEME_PRESET_SCHEME_ID } from 'src/theme/applyChartPalette';
import { refreshLabelsColorMap, resetColors } from 'src/utils/colorScheme';
import { CUSTOM_LEGEND_SCHEME_PREFIX } from 'src/utils/customLegendColorSchemes';

/** Prefix used for all auto-registered DHIS2 legend scheme ids. */
export const DHIS2_SCHEME_PREFIX = 'dhis2_legendset_';

/**
 * Color scheme ids that are registered dynamically/asynchronously (DHIS2 legend
 * sets, and the Pro theme preset built at runtime) rather than at app setup.
 *
 * `hydrateExplore` resets a chart's saved `color_scheme` to the registry
 * default when the scheme isn't in the registry yet. For these deferred ids
 * that check races their registration, so a saved value must be preserved
 * rather than clobbered — it becomes valid moments later.
 */
export function isDeferredColorScheme(
  schemeId: string | null | undefined,
): boolean {
  if (!schemeId) return false;
  return (
    schemeId.startsWith(DHIS2_SCHEME_PREFIX) ||
    schemeId.startsWith(CUSTOM_LEGEND_SCHEME_PREFIX) ||
    schemeId === PRO_THEME_PRESET_SCHEME_ID
  );
}

/** localStorage key prefix for cached legend sets per database. */
const LS_CACHE_PREFIX = 'dhis2_legend_sets_db';

/** Cache TTL: 10 minutes */
const CACHE_TTL_MS = 10 * 60 * 1000;

// Track which database IDs have already been registered in this session
// so we only re-register if the localStorage cache is fresher.
const _lastRegisteredAt: Record<number, number> = {};

// Fingerprint of already-registered schemes: id → colors joined string.
// Avoids triggering the Registry OverwritePolicy.Warn console noise when
// the same legend set data is registered more than once (cache hit + network
// fetch both call registerLegendSetsAsColorSchemes with identical data).
const _registeredFingerprints: Record<string, string> = {};

interface LegendItem {
  startValue?: number;
  endValue?: number;
  color?: string;
}

interface LegendDefinition {
  items?: LegendItem[];
  setName?: string;
}

export interface StagedLegendSet {
  id?: string;
  displayName?: string;
  name?: string;
  legendDefinition?: LegendDefinition;
}

/**
 * Extract an ordered list of hex colours from a DHIS2 legend set.
 * Items are sorted ascending by startValue so colours map low→high.
 */
export function legendSetToColors(legendSet: StagedLegendSet): string[] {
  const items = legendSet.legendDefinition?.items;
  if (!Array.isArray(items) || items.length === 0) return [];

  return items
    .slice()
    .sort((a, b) => (a.startValue ?? 0) - (b.startValue ?? 0))
    .map(item => item.color ?? '')
    .filter(Boolean);
}

/**
 * Convert a DHIS2 legend set to a CategoricalScheme id.
 */
export function legendSetToSchemeId(legendSet: StagedLegendSet): string {
  const raw = legendSet.id || legendSet.displayName || legendSet.name || '';
  // Sanitise: keep alphanumeric + hyphens, replace spaces with underscores
  return `${DHIS2_SCHEME_PREFIX}${raw.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

/**
 * Register an array of DHIS2 legend sets as CategoricalSchemes.
 * Safe to call multiple times — overwrites stale registrations.
 *
 * Returns true if at least one scheme was newly registered or changed, so
 * callers can trigger a repaint of charts that were painted before the scheme
 * was available (see `nudgeChartColorRepaint`).
 */
export function registerLegendSetsAsColorSchemes(
  legendSets: StagedLegendSet[],
): boolean {
  const registry = getCategoricalSchemeRegistry();
  let changed = false;

  legendSets.forEach(legendSet => {
    const colors = legendSetToColors(legendSet);
    if (colors.length === 0) return;

    const id = legendSetToSchemeId(legendSet);
    if (!id || id === DHIS2_SCHEME_PREFIX) return;

    // Skip if we already registered the exact same colors for this id.
    // This prevents the CategoricalSchemeRegistry OverwritePolicy.Warn noise
    // that fires when both the cache-hit path and the network-fetch path call
    // this function with identical data (new object reference == "overwrite").
    const fingerprint = colors.join(',');
    if (_registeredFingerprints[id] === fingerprint) return;
    _registeredFingerprints[id] = fingerprint;
    changed = true;

    const label = `DHIS2: ${
      legendSet.legendDefinition?.setName ||
      legendSet.displayName ||
      legendSet.name ||
      legendSet.id ||
      id
    }`;

    registry.registerValue(
      id,
      new CategoricalScheme({
        id,
        label,
        colors,
        group: ColorSchemeGroup.Custom,
      }),
    );
  });

  return changed;
}

/**
 * Repaint already-mounted charts after a DHIS2 scheme registers late.
 *
 * A chart that painted while its `dhis2_legendset_*` scheme was still missing
 * built its color scale with an empty palette (CategoricalColorNamespace
 * returns `scheme?.colors ?? []`) and will not self-heal. This mirrors the
 * theme-preset path in `applyChartPalette.ts`: clear cached label→color pairs
 * and nudge mounted echarts/SVG charts to repaint. Dashboards re-apply their
 * own `label_colors` afterwards via their labels-color effect.
 */
export function nudgeChartColorRepaint(): void {
  if (typeof window === 'undefined') return;
  try {
    resetColors();
    refreshLabelsColorMap();
    window.dispatchEvent(new Event('resize'));
  } catch {
    // Non-fatal — a failed repaint nudge should never break rendering.
  }
}

/**
 * Read cached legend sets from localStorage (set by the DHIS2Map
 * controlPanel's async fetch).
 */
export function readCachedLegendSets(
  databaseId: number | string | null | undefined,
): StagedLegendSet[] {
  if (!databaseId) return [];
  try {
    const raw = window.localStorage.getItem(
      `${LS_CACHE_PREFIX}${Number(databaseId)}`,
    );
    if (!raw) return [];
    const parsed = JSON.parse(raw) as {
      data?: StagedLegendSet[];
      timestamp?: number;
    };
    if (!Array.isArray(parsed.data)) return [];
    return parsed.data;
  } catch {
    return [];
  }
}

/**
 * Fetch DHIS2 legend sets for a database, cache them, and register as color
 * schemes.  Skips if recently registered (< CACHE_TTL_MS).
 */
export async function syncDHIS2LegendSchemesForDatabase(
  databaseId: number | string,
  options: {
    isPublicView?: boolean;
    chartId?: number;
    dashboardId?: number;
  } = {},
): Promise<void> {
  const dbId = Number(databaseId);
  const lastAt = _lastRegisteredAt[dbId] ?? 0;
  const now = Date.now();

  // Try from localStorage cache first
  const cached = readCachedLegendSets(dbId);
  if (cached.length > 0 && registerLegendSetsAsColorSchemes(cached)) {
    // Newly registered from cache — repaint any charts already painted with an
    // empty palette.
    nudgeChartColorRepaint();
  }

  // Skip network fetch if recently synced
  if (now - lastAt < CACHE_TTL_MS) return;
  _lastRegisteredAt[dbId] = now;

  try {
    const { SupersetClient } = await import('@superset-ui/core');
    const { isPublicView, chartId, dashboardId } = options;

    const protectedEndpoint = `/api/v1/database/${dbId}/dhis2_metadata/?type=legendSets&staged=true`;
    const publicEndpoint =
      chartId != null
        ? `/api/v1/database/${dbId}/dhis2_metadata_public/?type=legendSets&staged=true&slice_id=${chartId}${
            dashboardId ? `&dashboard_id=${dashboardId}` : ''
          }`
        : null;

    let response;
    try {
      response = await SupersetClient.get({
        endpoint: protectedEndpoint,
        ignoreUnauthorized: true,
      });
    } catch (error) {
      const status = Number((error as any)?.status);
      // eslint-disable-next-line no-console
      console.warn(
        '[DHIS2Map] Protected legendSets request failed, evaluating public fallback',
        {
          databaseId: dbId,
          chartId,
          dashboardId,
          isPublicView,
          status,
        },
      );

      // Fall back to the public endpoint whenever we have one (i.e. a chartId is
      // known) and the protected request failed with an auth/availability status.
      // This mirrors the geoJSON loader (shouldTryPublicChartFallback), so public
      // dashboards get legend colors without needing an explicit isPublicView flag.
      if (!publicEndpoint || ![400, 401, 403, 404].includes(status)) {
        // eslint-disable-next-line no-console
        console.warn('[DHIS2Map] Public legendSets fallback not attempted', {
          databaseId: dbId,
          chartId,
          dashboardId,
          isPublicView,
          status,
          reason: 'Request is not eligible for public legendSets fallback',
        });
        throw error;
      }

      // eslint-disable-next-line no-console
      console.info('[DHIS2Map] Attempting public legendSets fallback', {
        databaseId: dbId,
        chartId,
        dashboardId,
        endpoint: publicEndpoint,
      });

      try {
        response = await SupersetClient.get({
          endpoint: publicEndpoint,
        });
        // eslint-disable-next-line no-console
        console.info('[DHIS2Map] Public legendSets fallback succeeded', {
          databaseId: dbId,
          chartId,
          dashboardId,
          status: response.json?.status || 'success',
          resultCount: Array.isArray(response.json?.result)
            ? response.json.result.length
            : undefined,
        });
      } catch (publicError) {
        // eslint-disable-next-line no-console
        console.error('[DHIS2Map] Public legendSets fallback failed', {
          databaseId: dbId,
          chartId,
          dashboardId,
          status: Number((publicError as any)?.status),
          endpoint: publicEndpoint,
          error: publicError,
        });
        throw publicError;
      }
    }

    const legendSets = response.json?.result;
    const responseStatus = response.json?.status || 'success';
    if (!Array.isArray(legendSets)) return;

    // Only persist to localStorage if not pending.
    // Overwriting with status='pending' and data=[] causes the UI to show
    // "No legend sets found" even if valid data was previously cached.
    if (responseStatus !== 'pending') {
      window.localStorage.setItem(
        `${LS_CACHE_PREFIX}${dbId}`,
        JSON.stringify({
          data: legendSets,
          timestamp: now,
          status: responseStatus,
        }),
      );
      if (registerLegendSetsAsColorSchemes(legendSets)) {
        // Registered from the network after first paint — repaint mounted
        // charts so they pick up the now-available scheme colors.
        nudgeChartColorRepaint();
      }
    }
  } catch {
    _lastRegisteredAt[dbId] = 0; // Allow retry on error
    // Non-fatal — fall back to cached or no DHIS2 legend sets
  }
}

/**
 * Extract the distinct DHIS2 source database ids from a map of datasources
 * (redux `state.datasources`). Only staged-local DHIS2 datasets carry legend
 * sets, so others are ignored.
 */
export function collectDHIS2SourceDatabaseIds(
  datasources: Record<string, any> | null | undefined,
): number[] {
  const ids = new Set<number>();
  Object.values(datasources || {}).forEach(ds => {
    try {
      const rawExtra = (ds as any)?.extra;
      const extra =
        typeof rawExtra === 'string' ? JSON.parse(rawExtra) : (rawExtra ?? {});
      const dbId = Number(extra?.dhis2_source_database_id);
      if (
        extra?.dhis2_staged_local === true &&
        Number.isFinite(dbId) &&
        dbId > 0
      ) {
        ids.add(dbId);
      }
    } catch {
      // Ignore datasources with unparseable extra.
    }
  });
  return [...ids];
}

/**
 * Register DHIS2 legend color schemes for every DHIS2 source database backing
 * the given datasources. Registers from the localStorage cache synchronously
 * (fast path so warm-cache dashboards paint correctly), then kicks the network
 * sync which repaints on late registration. Safe to call repeatedly.
 */
export function registerDHIS2SchemesForDatasources(
  datasources: Record<string, any> | null | undefined,
): void {
  const dbIds = collectDHIS2SourceDatabaseIds(datasources);
  if (dbIds.length === 0) return;
  let changedFromCache = false;
  dbIds.forEach(dbId => {
    try {
      if (registerLegendSetsAsColorSchemes(readCachedLegendSets(dbId))) {
        changedFromCache = true;
      }
    } catch {
      // Non-fatal — the network sync below still refreshes.
    }
    // Fire-and-forget network refresh; it repaints on its own if it registers
    // something new.
    syncDHIS2LegendSchemesForDatabase(dbId).catch(() => {});
  });
  if (changedFromCache) {
    nudgeChartColorRepaint();
  }
}

/**
 * Remove all previously registered DHIS2 legend set color schemes.
 * Useful when switching databases.
 */
export function clearDHIS2LegendSchemes(): void {
  // getCategoricalSchemeRegistry does not expose a delete API.
  // Re-registration with newer data is sufficient for session use.
}
