#!/usr/bin/env node
/**
 * OA-14 / FX-032 — non-ECharts transformProps consumer audit.
 *
 * Reads `coverage/chart-option-coverage.json` (OA-01 inventory) and
 * inverts the per_file index: for every non-ECharts transformProps.ts
 * (Table, AG-Grid, Pivot, Summary, StockStatus, CohortCascade,
 * BigNumber family, Gauge, Bullet, Maps, DeckGL, DHIS2Charts,
 * custom React families), lists the shared `dhis2_fx_*` keys that
 * file actually references.
 *
 * "Non-ECharts" = anything under superset-frontend/src/visualizations/
 * OR plugins other than plugin-chart-echarts (plugin-chart-table,
 * plugin-chart-ag-grid-table, plugin-chart-pivot-table,
 * plugin-chart-handlebars, plugin-chart-word-cloud).
 *
 * Output: coverage/non-echarts-consumers.json with:
 *   { generated_at, head, families[], diagnostics[] }
 *
 * Each family row carries:
 *   family           — directory name under its plugin root
 *   transformProps   — path to the file
 *   plugin           — plugin-chart-* or `src/visualizations`
 *   reads            — list of dhis2_fx_* keys this file references
 *   read_count       — len(reads)
 *   missing_canonical — expected canonical keys this family DOES NOT
 *                       read (chart_title is the baseline every
 *                       family should at least tolerate)
 *
 * Usage: node tools/chart-engine-v2/non-echarts-consumers.mjs --write
 */

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const WRITE = process.argv.includes('--write');

const INV_PATH = resolve(
  __root,
  'docs/osx-dec-changes/chart-engine-v2/coverage/chart-option-coverage.json',
);
const inventory = JSON.parse(readFileSync(INV_PATH, 'utf8'));

// --- Classify a path as ECharts / non-ECharts --------------------
function isEchartsFamily(path) {
  return path.startsWith('superset-frontend/plugins/plugin-chart-echarts/');
}

function pluginName(path) {
  const m = path.match(/^superset-frontend\/plugins\/(plugin-chart-[^/]+)\//);
  if (m) return m[1];
  if (path.startsWith('superset-frontend/src/visualizations/')) {
    return 'src/visualizations';
  }
  return null;
}

function familyFromPath(path) {
  const plugin = pluginName(path);
  if (!plugin) return null;
  const base =
    plugin === 'src/visualizations'
      ? 'superset-frontend/src/visualizations/'
      : `superset-frontend/plugins/${plugin}/src/`;
  const rel = path.replace(base, '');
  // "DHIS2Charts/transformProps.ts" → "DHIS2Charts".  Multi-level
  // transforms (BigNumber/Total/transformProps.ts) keep the full
  // path as the family identifier so variants stay distinct.
  return rel.replace(/\/transformProps\.ts$/, '');
}

// --- Walk per_file for transformProps.ts entries ------------------
const canonicalBaseline = [
  'dhis2_fx_chart_title', // every renderer should at least surface a title
];

const familiesByPath = new Map();
for (const [path, keys] of Object.entries(inventory.per_file)) {
  if (!path.endsWith('/transformProps.ts')) continue;
  if (isEchartsFamily(path)) continue;
  const plugin = pluginName(path);
  if (!plugin) continue;
  familiesByPath.set(path, {
    family: familyFromPath(path),
    transformProps: path,
    plugin,
    reads: keys.filter(k => k.startsWith('dhis2_fx_')).sort(),
  });
}

// Also include non-ECharts transformProps.ts files that the inventory
// DIDN'T record (zero dhis2_fx_* hits — family reads NO shared keys).
// We discover these from the chart-matrix output to stay single-
// source-of-truth with OA-02.
const MATRIX_PATH = resolve(
  __root,
  'docs/osx-dec-changes/chart-engine-v2/coverage/chart-matrix.json',
);
try {
  const matrix = JSON.parse(readFileSync(MATRIX_PATH, 'utf8'));
  for (const [family, info] of Object.entries(matrix.per_family)) {
    const path = info.transformPath;
    if (isEchartsFamily(path)) continue;
    if (!path.endsWith('/transformProps.ts')) continue;
    if (familiesByPath.has(path)) continue;
    familiesByPath.set(path, {
      family,
      transformProps: path,
      plugin: pluginName(path),
      reads: [],
    });
  }
} catch {
  /* matrix missing — fall through; per-file index alone suffices */
}

const families = [...familiesByPath.values()]
  .map(entry => ({
    ...entry,
    read_count: entry.reads.length,
    missing_canonical: canonicalBaseline.filter(k => !entry.reads.includes(k)),
  }))
  .sort((a, b) => a.family.localeCompare(b.family));

// --- Diagnostics -------------------------------------------------
const diagnostics = [];
for (const f of families) {
  if (f.read_count === 0) {
    diagnostics.push({
      family: f.family,
      reason: 'no_dhis2_fx_consumer',
      transformProps: f.transformProps,
    });
  }
  for (const missing of f.missing_canonical) {
    diagnostics.push({
      family: f.family,
      reason: 'missing_canonical_key',
      key: missing,
    });
  }
}

const report = {
  generated_at: new Date().toISOString(),
  head: inventory.head,
  source_inventory: 'coverage/chart-option-coverage.json',
  tool: 'tools/chart-engine-v2/non-echarts-consumers.mjs',
  family_count: families.length,
  with_consumer_count: families.filter(f => f.read_count > 0).length,
  zero_consumer_count: families.filter(f => f.read_count === 0).length,
  canonical_baseline: canonicalBaseline,
  families,
  diagnostics,
};

if (WRITE) {
  const outPath = resolve(
    __root,
    'docs/osx-dec-changes/chart-engine-v2/coverage/non-echarts-consumers.json',
  );
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n');
  console.log(`wrote ${outPath}`);
}

console.log(
  JSON.stringify(
    {
      head: report.head,
      family_count: report.family_count,
      with_consumer: report.with_consumer_count,
      zero_consumer: report.zero_consumer_count,
      diagnostics_count: diagnostics.length,
    },
    null,
    2,
  ),
);
