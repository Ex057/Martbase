#!/usr/bin/env node
/**
 * OA-02 — per-chart matrix.
 *
 * Reads the OA-01 inventory (coverage/chart-option-coverage.json) and
 * emits a (chart_family × shared_key) matrix recording, for each cell,
 * whether THAT chart's transformProps consumes the key:
 *
 *   WIRED        — chart's transformProps.ts is in the key's transform list
 *   SHARED_ONLY  — chart doesn't consume directly; relies on shared_apply
 *   GAP          — key is declared but no chart-local or shared consumer
 *   NA           — chart has no transformProps / not in current catalog
 *
 * Output:
 *   coverage/chart-matrix.json
 *   docs/.../Chart_Options_Chart_By_Chart_Matrix.md
 *
 * Usage:
 *   node tools/chart-engine-v2/chart-matrix.mjs --write
 */

import { readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const __root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const WRITE = process.argv.includes('--write');

const INV_PATH = resolve(__root, 'docs/osx-dec-changes/chart-engine-v2/coverage/chart-option-coverage.json');
const inventory = JSON.parse(readFileSync(INV_PATH, 'utf8'));

// --- Discover chart families from transformProps files --------------------
const ROOTS = [
  'superset-frontend/plugins/plugin-chart-echarts/src',
  'superset-frontend/plugins/plugin-chart-ag-grid-table/src',
  'superset-frontend/plugins/plugin-chart-table/src',
  'superset-frontend/plugins/plugin-chart-pivot-table/src',
  'superset-frontend/plugins/plugin-chart-word-cloud/src',
  'superset-frontend/plugins/plugin-chart-handlebars/src',
  'superset-frontend/src/visualizations',
];

const SKIP = new Set(['node_modules', 'dist', 'build', 'coverage', '__snapshots__']);

function walkTransformProps(dir, out = []) {
  let entries;
  try { entries = readdirSync(dir); } catch { return out; }
  for (const name of entries) {
    if (SKIP.has(name) || name.startsWith('.')) continue;
    const full = join(dir, name);
    let st;
    try { st = statSync(full); } catch { continue; }
    if (st.isDirectory()) walkTransformProps(full, out);
    else if (st.isFile() && name === 'transformProps.ts') out.push(full);
  }
  return out;
}

const families = [];
for (const root of ROOTS) {
  for (const path of walkTransformProps(resolve(__root, root))) {
    const rel = relative(__root, path).split(sep).join('/');
    // Family name = the directory name just under the plugin's src/,
    // concatenated with subdirs to disambiguate (e.g. BigNumber/Total).
    const inside = rel.replace(/^superset-frontend\/(plugins\/[^/]+\/src|src\/visualizations)\//, '');
    const family = inside.replace(/\/transformProps\.ts$/, '').replace(/\//g, '/');
    families.push({ family, transformPath: rel });
  }
}

families.sort((a, b) => a.family.localeCompare(b.family));

// --- Build matrix ----------------------------------------------------------
const keys = Object.keys(inventory.per_key).sort();
const chartFamilies = families.map(f => f.family);

const matrix = {}; // chart -> key -> status
for (const { family, transformPath } of families) {
  matrix[family] = {};
  for (const key of keys) {
    const row = inventory.per_key[key];
    const consumedHere = row.files.transform.includes(transformPath);
    const sharedOnly =
      row.counts.transform === 0 &&
      row.counts.query === 0 &&
      row.counts.shared_apply > 0 &&
      row.counts.reader > 0;
    const declared = row.counts.declaration > 0;

    let status;
    if (consumedHere) status = 'WIRED';
    else if (sharedOnly) status = 'SHARED_ONLY';
    else if (!declared) status = 'UNDECLARED';
    else status = 'GAP';

    matrix[family][key] = status;
  }
}

// --- Per-family roll-up ----------------------------------------------------
const perFamily = {};
for (const { family, transformPath } of families) {
  const row = matrix[family];
  const counts = { WIRED: 0, SHARED_ONLY: 0, GAP: 0, UNDECLARED: 0 };
  for (const status of Object.values(row)) counts[status] = (counts[status] ?? 0) + 1;
  perFamily[family] = { transformPath, counts };
}

// --- Per-key roll-up -------------------------------------------------------
const perKey = {};
for (const key of keys) {
  const counts = { WIRED: 0, SHARED_ONLY: 0, GAP: 0, UNDECLARED: 0 };
  for (const family of chartFamilies) {
    const status = matrix[family][key];
    counts[status] = (counts[status] ?? 0) + 1;
  }
  perKey[key] = { inventory_status: inventory.per_key[key].status, counts };
}

// --- Output ----------------------------------------------------------------
const report = {
  generated_at: new Date().toISOString(),
  head: inventory.head,
  tool: 'tools/chart-engine-v2/chart-matrix.mjs',
  source_inventory: 'coverage/chart-option-coverage.json',
  chart_family_count: families.length,
  key_count: keys.length,
  per_family: perFamily,
  per_key: perKey,
  matrix,
};

if (WRITE) {
  const outPath = resolve(__root, 'docs/osx-dec-changes/chart-engine-v2/coverage/chart-matrix.json');
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n');
  console.log(`wrote ${outPath}`);

  // Markdown rendering
  const mdPath = resolve(__root, 'docs/osx-dec-changes/chart-engine-v2/Chart_Options_Chart_By_Chart_Matrix.md');
  const md = renderMarkdown(report);
  writeFileSync(mdPath, md);
  console.log(`wrote ${mdPath}`);
}

console.log(JSON.stringify({
  head: report.head,
  chart_families: families.length,
  keys: keys.length,
  total_cells: families.length * keys.length,
  roll_up: Object.values(perFamily).reduce((a, r) => ({
    WIRED: a.WIRED + r.counts.WIRED,
    SHARED_ONLY: a.SHARED_ONLY + r.counts.SHARED_ONLY,
    GAP: a.GAP + r.counts.GAP,
    UNDECLARED: a.UNDECLARED + r.counts.UNDECLARED,
  }), { WIRED: 0, SHARED_ONLY: 0, GAP: 0, UNDECLARED: 0 }),
}, null, 2));

function renderMarkdown(r) {
  const lines = [];
  lines.push('# Chart Options × Chart Family matrix (OA-02)');
  lines.push('');
  lines.push(`**Generated:** ${r.generated_at}`);
  lines.push(`**HEAD:** \`${r.head}\``);
  lines.push(`**Source inventory:** \`${r.source_inventory}\``);
  lines.push(`**Chart families:** ${r.chart_family_count}`);
  lines.push(`**Shared keys:** ${r.key_count}`);
  lines.push('');
  lines.push('Cells:');
  lines.push('- `WIRED` — this chart\'s transformProps consumes the key.');
  lines.push('- `SHARED` — chart relies solely on the shared ECharts apply pipeline.');
  lines.push('- `GAP` — key is declared but neither chart-local nor shared consumer present.');
  lines.push('- `?` — key not declared (schema bug).');
  lines.push('');
  lines.push('## Per-family roll-up');
  lines.push('');
  lines.push('| Family | transformProps | WIRED | SHARED | GAP | ? |');
  lines.push('|---|---|---:|---:|---:|---:|');
  for (const [family, info] of Object.entries(r.per_family)) {
    lines.push(`| ${family} | \`${info.transformPath}\` | ${info.counts.WIRED} | ${info.counts.SHARED_ONLY} | ${info.counts.GAP} | ${info.counts.UNDECLARED} |`);
  }
  lines.push('');
  lines.push('## Per-key roll-up (how many chart families carry this key)');
  lines.push('');
  lines.push('| Key | Inventory | WIRED | SHARED | GAP | ? |');
  lines.push('|---|---|---:|---:|---:|---:|');
  for (const [key, info] of Object.entries(r.per_key)) {
    lines.push(`| \`${key}\` | ${info.inventory_status} | ${info.counts.WIRED} | ${info.counts.SHARED_ONLY} | ${info.counts.GAP} | ${info.counts.UNDECLARED} |`);
  }
  lines.push('');
  lines.push('## Full matrix');
  lines.push('');
  lines.push(`Full matrix is in \`coverage/chart-matrix.json\` under \`.matrix\`.  Too large to render inline here (${r.chart_family_count * r.key_count} cells).`);
  return lines.join('\n') + '\n';
}
