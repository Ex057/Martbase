/**
 * Custom Legend Set → Superset Color Scheme bridge.
 *
 * Converts author-managed Custom Legend Sets (CRUD'd under Data Engine →
 * Legend Sets) into CategoricalScheme instances and registers them with
 * the global CategoricalSchemeRegistry so they appear in every chart's
 * Customize → Color scheme picker alongside stock palettes and
 * DHIS2-synced legend sets.
 *
 * Mirrors the DHIS2 bridge (`dhis2LegendColorSchemes.ts`) but works off
 * a single backend registry endpoint — custom sets are tenant-wide, not
 * per-database.
 *
 * Registration is idempotent — re-registering the same uuid overwrites
 * with the latest colours, which is fine because the registry is a
 * simple Map.
 */

import {
  CategoricalScheme,
  ColorSchemeGroup,
  getCategoricalSchemeRegistry,
  SupersetClient,
} from '@superset-ui/core';
import { refreshLabelsColorMap, resetColors } from 'src/utils/colorScheme';

/** Prefix used for all auto-registered Custom Legend Set scheme ids. */
export const CUSTOM_LEGEND_SCHEME_PREFIX = 'custom_legendset_';

/** How long to trust the first bootstrap fetch before refetching. */
const CACHE_TTL_MS = 10 * 60 * 1000;

/** localStorage key for the warm-cache registry payload. */
const LS_CACHE_KEY = 'custom_legend_sets_registry_v1';

/** Session-level memo of the last network sync so we don't thrash. */
let _lastSyncedAt = 0;

/** Fingerprint per scheme id → colours joined, to silence overwrite warnings. */
const _registeredFingerprints: Record<string, string> = {};

export interface CustomLegendSetBandPayload {
  sort_order: number;
  label: string;
  color: string;
  start_value?: number | null;
  end_value?: number | null;
}

export interface CustomLegendSetPayload {
  uuid: string;
  scheme_id: string;
  name: string;
  scheme_type: 'categorical' | 'linear';
  bands: CustomLegendSetBandPayload[];
}

/**
 * True when the given scheme id looks like a Custom Legend Set id.
 * Used by `isDeferredColorScheme` so saved chart `color_scheme` values
 * survive the Explore bootstrap race (the registry gets populated
 * asynchronously after the hydrateExplore guard would otherwise reset
 * it to the registry default).
 */
export function isCustomLegendScheme(
  schemeId: string | null | undefined,
): boolean {
  if (!schemeId) return false;
  return schemeId.startsWith(CUSTOM_LEGEND_SCHEME_PREFIX);
}

/** Convert a custom legend set payload into an ordered colour list. */
export function customLegendSetToColors(
  legendSet: CustomLegendSetPayload,
): string[] {
  if (!legendSet || !Array.isArray(legendSet.bands)) return [];
  return legendSet.bands
    .slice()
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .map(band => band.color || '')
    .filter(Boolean);
}

/**
 * Register an array of Custom Legend Sets as CategoricalSchemes.
 * Returns true if at least one scheme was newly registered or its
 * colours changed, so callers can nudge a repaint of charts that
 * painted before the scheme was available.
 */
export function registerCustomLegendSets(
  legendSets: CustomLegendSetPayload[],
): boolean {
  const registry = getCategoricalSchemeRegistry();
  let changed = false;

  legendSets.forEach(legendSet => {
    if (!legendSet?.scheme_id) return;
    const colors = customLegendSetToColors(legendSet);
    if (colors.length === 0) return;

    const id = legendSet.scheme_id;
    const fingerprint = colors.join(',');
    if (_registeredFingerprints[id] === fingerprint) return;
    _registeredFingerprints[id] = fingerprint;
    changed = true;

    const label = `Custom: ${legendSet.name || id}`;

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
 * Repaint mounted charts after a scheme registers late. Mirrors the
 * DHIS2 path so a dashboard tile that painted with an empty palette
 * before `_registry` landed picks the new colours up on the next
 * resize/microtask.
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

function readCache(): CustomLegendSetPayload[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as {
      data?: CustomLegendSetPayload[];
      timestamp?: number;
    };
    return Array.isArray(parsed.data) ? parsed.data : [];
  } catch {
    return [];
  }
}

function writeCache(data: CustomLegendSetPayload[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      LS_CACHE_KEY,
      JSON.stringify({ data, timestamp: Date.now() }),
    );
  } catch {
    // Non-fatal — quota exhaustion shouldn't break the picker.
  }
}

/**
 * Fetch the Custom Legend Sets registry and register its contents as
 * categorical colour schemes. Reads a warm cache from localStorage
 * first (so dashboards paint with the right colours on refresh), then
 * fires a network sync in the background that overrides stale cache
 * entries and repaints already-mounted charts.
 *
 * Safe to call from every bootstrap entry point (Explore, Dashboard
 * builder, Chart list); the TTL + fingerprint guards keep it cheap.
 */
export async function syncCustomLegendSchemes(): Promise<void> {
  // Warm-cache fast path: synchronous, immediate repaint eligibility.
  let registeredFromCache = false;
  try {
    const cached = readCache();
    if (cached.length > 0 && registerCustomLegendSets(cached)) {
      registeredFromCache = true;
    }
  } catch {
    // Non-fatal.
  }

  const now = Date.now();
  if (now - _lastSyncedAt < CACHE_TTL_MS) {
    if (registeredFromCache) nudgeChartColorRepaint();
    return;
  }
  _lastSyncedAt = now;

  try {
    const response = await SupersetClient.get({
      endpoint: '/api/v1/custom_legend_set/_registry',
      ignoreUnauthorized: true,
    });
    const legendSets = (response.json as any)?.result;
    if (!Array.isArray(legendSets)) {
      if (registeredFromCache) nudgeChartColorRepaint();
      return;
    }
    writeCache(legendSets as CustomLegendSetPayload[]);
    if (registerCustomLegendSets(legendSets as CustomLegendSetPayload[])) {
      nudgeChartColorRepaint();
    } else if (registeredFromCache) {
      nudgeChartColorRepaint();
    }
  } catch {
    // Allow retry on next call — a failed registry fetch shouldn't pin the
    // TTL to a stale timestamp.
    _lastSyncedAt = 0;
    if (registeredFromCache) nudgeChartColorRepaint();
  }
}
