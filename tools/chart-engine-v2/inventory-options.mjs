#!/usr/bin/env node
/**
 * OA-01 — static inventory of chart options.
 *
 * Reads the 56 canonical `dhis2_fx_*` shared keys declared in
 *   superset-frontend/src/dhis2/chartEnhancements/types.ts
 * plus the role/dim/legacy keys named in §4 of the audit, and traces
 * every key through the codebase by walking the source tree with
 * Node's fs APIs (no shell dependency).
 *
 * Each hit is classified by the file path it occurred in:
 *   declaration  — types.ts, sections/*.ts, controls.ts, controlPanel.*
 *   reader       — readers.ts
 *   query        — any buildQuery.ts
 *   transform    — transformProps.ts
 *   shared_apply — applyToECharts / applyGlobally / applyPanel* / optionsComposer / etc.
 *   test         — *.test.ts* (excluded from consumer counts)
 *   docs         — any path under /docs/
 *   other        — residual
 *
 * Status per key:
 *   WIRED                 — declaration + reader + >=1 query/transform consumer
 *   SHARED_APPLY_ONLY     — declaration + reader + only shared_apply (G risk)
 *   READER_ONLY           — declaration + reader + no consumer
 *   DECLARED_NO_CONSUMER  — declaration only
 *   UNDECLARED            — key referenced but not declared
 *   ORPHAN                — key named only in types/constants, never used
 *
 * Output: docs/osx-dec-changes/chart-engine-v2/coverage/chart-option-coverage.json
 *
 * Usage:
 *   node tools/chart-engine-v2/inventory-options.mjs --write
 */

import { execSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const __root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const WRITE = process.argv.includes('--write');

// --- Canonical key set -----------------------------------------------------
const TYPES_PATH = 'superset-frontend/src/dhis2/chartEnhancements/types.ts';
const typesSrc = readFileSync(resolve(__root, TYPES_PATH), 'utf8');
const canonical = [];
for (const m of typesSrc.matchAll(/^\s*(\w+):\s*'(dhis2_fx_[a-z_]+)'/gm)) {
  canonical.push({ camel: m[1], snake: m[2] });
}

const extraKeys = [
  'x_axis', 'dhis2_series_dimension', 'dhis2_panel_dimension',
  'dhis2_use_variable_axis', 'dhis2_category_mode',
  'dhis2_fx_force_axis_legend', 'dhis2_fx_nest_compound_series',
  'groupbyRows', 'groupbyColumns', 'metricsLayout',
].map(s => ({ camel: s.replace(/_(.)/g, (_, c) => c.toUpperCase()), snake: s }));

const allKeys = [...canonical, ...extraKeys];

// --- File walk -------------------------------------------------------------
const SCAN_ROOTS = ['superset-frontend/src', 'superset-frontend/plugins'];
const SKIP_DIRS = new Set(['node_modules', 'dist', 'build', '.next', 'coverage', '__snapshots__']);
const EXT = new Set(['.ts', '.tsx', '.js', '.jsx']);

function walk(dir, out = []) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of entries) {
    if (SKIP_DIRS.has(name) || name.startsWith('.')) continue;
    const full = join(dir, name);
    let st;
    try { st = statSync(full); } catch { continue; }
    if (st.isDirectory()) walk(full, out);
    else if (st.isFile()) {
      const dot = full.lastIndexOf('.');
      if (dot >= 0 && EXT.has(full.slice(dot))) out.push(full);
    }
  }
  return out;
}

const files = [];
for (const root of SCAN_ROOTS) files.push(...walk(resolve(__root, root)));

// --- Classify a path -------------------------------------------------------
function classify(path) {
  const rel = relative(__root, path).split(sep).join('/');
  if (/\.test\.(ts|tsx|js|jsx)$/.test(rel)) return 'test';
  if (/\/chartEnhancements\/types\.ts$/.test(rel)) return 'declaration';
  if (/\/chartEnhancements\/sections\//.test(rel)) return 'declaration';
  if (/\/chartEnhancements\/controls\.ts$/.test(rel)) return 'declaration';
  if (/\/chartEnhancements\/readers\.ts$/.test(rel)) return 'reader';
  if (/\/chartEnhancements\/(applyToECharts|applyGlobally|applyPanel|applyFaceted|optionsComposer|withPanelFacets|applyChartEnhancements)/.test(rel)) {
    return 'shared_apply';
  }
  if (/\/chartEnhancements\//.test(rel)) return 'shared_apply';
  if (/\/buildQuery\.ts$/.test(rel)) return 'query';
  if (/\/transformProps\.ts$/.test(rel)) return 'transform';
  if (/\/controlPanel\.(ts|tsx)$/.test(rel)) return 'declaration';
  if (/\/docs\//.test(rel)) return 'docs';
  return 'other';
}

// --- Scan ------------------------------------------------------------------
const BUCKETS = ['declaration', 'reader', 'query', 'transform', 'shared_apply', 'test', 'docs', 'other'];

const perKey = {};
const perFile = {};

// Pre-build: for each file, cache its text + classification once.
const fileTable = [];
for (const path of files) {
  let src;
  try { src = readFileSync(path, 'utf8'); } catch { continue; }
  fileTable.push({ path, bucket: classify(path), src });
}

// Build per-key counts by scanning each file once per key pair.
for (const { camel, snake } of allKeys) {
  const needleSnake = snake;
  const needleCamel = camel;
  const needleCamelWord = new RegExp(`\\b${needleCamel}\\b`);
  const byBucket = Object.fromEntries(BUCKETS.map(b => [b, new Set()]));
  for (const { path, bucket, src } of fileTable) {
    const hitSnake = src.includes(needleSnake);
    // Use word-boundary regex for camelCase to avoid partial matches like
    // `chartTitleAlign` matching `chartTitle` when both camel keys exist.
    const hitCamel =
      needleCamel !== needleSnake && needleCamel.length >= 4
        ? needleCamelWord.test(src)
        : false;
    if (!hitSnake && !hitCamel) continue;
    byBucket[bucket].add(path);
    const rel = relative(__root, path).split(sep).join('/');
    perFile[rel] ??= new Set();
    perFile[rel].add(snake);
  }
  const hasDecl = byBucket.declaration.size > 0;
  const hasReader = byBucket.reader.size > 0;
  const hasQuery = byBucket.query.size > 0;
  const hasTransform = byBucket.transform.size > 0;
  const hasShared = byBucket.shared_apply.size > 0;

  let status;
  const anyHit = hasDecl || hasReader || hasQuery || hasTransform || hasShared ||
    byBucket.test.size > 0 || byBucket.docs.size > 0 || byBucket.other.size > 0;
  if (!anyHit) status = 'ORPHAN';
  else if (!hasDecl) status = 'UNDECLARED';
  else if (hasQuery || hasTransform) status = 'WIRED';
  // A shared_apply consumer alone is sufficient — not every key
  // routes through readers.ts (OA-32's style/legend applier reads
  // form_data directly).  Previously those were mis-reported as
  // DECLARED_NO_CONSUMER even though the applier wires them.
  else if (hasShared) status = 'SHARED_APPLY_ONLY';
  else if (hasReader) status = 'READER_ONLY';
  else status = 'DECLARED_NO_CONSUMER';

  perKey[snake] = {
    camel,
    snake,
    status,
    counts: Object.fromEntries(BUCKETS.map(b => [b, byBucket[b].size])),
    files: Object.fromEntries(
      BUCKETS.map(b => [b, [...byBucket[b]].map(p => relative(__root, p).split(sep).join('/')).sort()]),
    ),
  };
}

// --- Report ----------------------------------------------------------------
const diagnostics = Object.values(perKey)
  .filter(r => ['DECLARED_NO_CONSUMER', 'READER_ONLY', 'SHARED_APPLY_ONLY', 'UNDECLARED'].includes(r.status))
  .map(r => ({ key: r.snake, status: r.status, declaration_count: r.counts.declaration, reader_count: r.counts.reader }));

const summary = { WIRED: 0, SHARED_APPLY_ONLY: 0, READER_ONLY: 0, DECLARED_NO_CONSUMER: 0, UNDECLARED: 0, ORPHAN: 0 };
for (const r of Object.values(perKey)) summary[r.status] = (summary[r.status] ?? 0) + 1;

const perFileOut = {};
for (const [path, keys] of Object.entries(perFile)) perFileOut[path] = [...keys].sort();

let head;
try { head = execSync('git rev-parse HEAD', { cwd: __root, encoding: 'utf8' }).trim(); }
catch { head = 'unknown'; }

const report = {
  generated_at: new Date().toISOString(),
  head,
  tool: 'tools/chart-engine-v2/inventory-options.mjs',
  canonical_key_count: canonical.length,
  extra_key_count: extraKeys.length,
  scanned_file_count: fileTable.length,
  summary,
  diagnostics,
  per_key: perKey,
  per_file: perFileOut,
};

if (WRITE) {
  const outPath = resolve(__root, 'docs/osx-dec-changes/chart-engine-v2/coverage/chart-option-coverage.json');
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n');
  console.log(`wrote ${outPath}`);
}
console.log(JSON.stringify({ head, scanned: fileTable.length, canonical: canonical.length, extra: extraKeys.length, summary, diagnostics_count: diagnostics.length }, null, 2));
