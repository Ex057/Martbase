#!/usr/bin/env node
/**
 * OA-01 — inventory verification gate.
 *
 * Confirms the JSON written by inventory-options.mjs is self-consistent
 * and that its denominators match independent measurements.  Exits 0
 * when every check passes; non-zero with a human-readable report
 * otherwise.
 *
 * Checks:
 *   1. Report file exists and parses.
 *   2. canonical_key_count matches the distinct snake-case keys in
 *      types.ts measured here (no stale JSON after types.ts edits).
 *   3. summary counts sum to the total key count.
 *   4. Every per_key row has a valid status.
 *   5. Every file path in per_file exists on disk.
 *   6. For a sentinel WIRED key (dhis2_fx_chart_title), at least one
 *      transform-stage consumer exists.
 *   7. For a sentinel DECLARED_NO_CONSUMER key (dhis2_fx_regression_type),
 *      no transform/query consumer exists — matches the FX-001 audit
 *      finding exactly.
 */

import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const REPORT_PATH = resolve(
  __root,
  'docs/osx-dec-changes/chart-engine-v2/coverage/chart-option-coverage.json',
);
const TYPES_PATH = resolve(__root, 'superset-frontend/src/dhis2/chartEnhancements/types.ts');

const problems = [];
function check(cond, msg) { if (!cond) problems.push(msg); }

if (!existsSync(REPORT_PATH)) {
  console.error(`missing ${REPORT_PATH} — run inventory-options.mjs --write first`);
  process.exit(2);
}

const report = JSON.parse(readFileSync(REPORT_PATH, 'utf8'));

// 2. canonical_key_count parity with types.ts
const typesSrc = readFileSync(TYPES_PATH, 'utf8');
const typesKeys = new Set();
for (const m of typesSrc.matchAll(/^\s*\w+:\s*'(dhis2_fx_[a-z_]+)'/gm)) {
  typesKeys.add(m[1]);
}
check(
  report.canonical_key_count === typesKeys.size,
  `canonical_key_count=${report.canonical_key_count} but types.ts declares ${typesKeys.size}`,
);

// 3. summary sums to total
const totalKeys = Object.keys(report.per_key).length;
const summarySum = Object.values(report.summary).reduce((a, b) => a + b, 0);
check(summarySum === totalKeys, `summary sums to ${summarySum}, per_key has ${totalKeys}`);

// 4. every status is one of the valid ones
const VALID = new Set(['WIRED', 'SHARED_APPLY_ONLY', 'READER_ONLY', 'DECLARED_NO_CONSUMER', 'UNDECLARED', 'ORPHAN']);
for (const [k, row] of Object.entries(report.per_key)) {
  check(VALID.has(row.status), `${k}: invalid status ${row.status}`);
}

// 5. every per_file path exists
for (const path of Object.keys(report.per_file)) {
  check(existsSync(resolve(__root, path)), `per_file path missing on disk: ${path}`);
}

// 6. sentinel WIRED check
const chartTitle = report.per_key['dhis2_fx_chart_title'];
check(chartTitle?.status === 'WIRED', `dhis2_fx_chart_title status=${chartTitle?.status}, expected WIRED`);
check(chartTitle?.counts.transform > 0, `dhis2_fx_chart_title transform consumers=${chartTitle?.counts.transform}, expected >0`);

// 7. sentinel FX-001 trend-line — baseline at OA-01 was
//    DECLARED_NO_CONSUMER (confirming the audit gap).  OA-03 adds
//    a reader + shared_apply consumer; valid states are
//    SHARED_APPLY_ONLY (linear-only lands via applyToECharts) or
//    WIRED (later milestones may push regression into plugin-local
//    transformProps).
const regression = report.per_key['dhis2_fx_regression_type'];
const regressionOk =
  regression?.status === 'SHARED_APPLY_ONLY' ||
  regression?.status === 'WIRED';
check(
  regressionOk,
  `dhis2_fx_regression_type status=${regression?.status}, expected SHARED_APPLY_ONLY or WIRED post-OA-03`,
);
check(
  regression?.counts.reader >= 1,
  `dhis2_fx_regression_type reader count=${regression?.counts.reader}, expected >=1 post-OA-03`,
);

if (problems.length) {
  console.error('inventory-check FAILED:');
  for (const p of problems) console.error('  -', p);
  process.exit(1);
}

console.log(JSON.stringify({
  ok: true,
  report_head: report.head,
  canonical_keys: report.canonical_key_count,
  extra_keys: report.extra_key_count,
  scanned_files: report.scanned_file_count,
  summary: report.summary,
  sentinels: {
    'dhis2_fx_chart_title': { status: chartTitle.status, transform: chartTitle.counts.transform },
    'dhis2_fx_regression_type': { status: regression.status, transform: regression.counts.transform },
  },
}, null, 2));
