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
 * OA-09 / FX-004 — authoritative completion-metadata detector.
 *
 * The Chart Options audit (§3 FX-004) warns: "Completed-only offered
 * universally without dataset completion eligibility in section.
 * Validate actual completion/approval semantics; require authoritative
 * metadata, never conflate statuses."
 *
 * Canonical convention (OA-09): a dataset is eligible for the
 * completed-only filter when it carries a column whose name matches
 * one of CANONICAL_COMPLETION_COLUMNS (case-insensitive).  Nothing
 * else is implied — we do NOT guess which arbitrary status columns
 * mean "completed"; conflating statuses is exactly the risk the audit
 * names.
 *
 * The matched column's name is returned so the query wrapper can use
 * it verbatim (datasource column names may be case-sensitive at
 * execution time).
 */

/**
 * Column names that indicate authoritative completion metadata.
 * Compared case-insensitively.  Deliberately conservative: a dataset
 * that uses a bespoke naming scheme must declare one of these
 * conventional names (or opt in via explicit metadata in a later
 * milestone) before the control becomes active.
 */
export const CANONICAL_COMPLETION_COLUMNS = ['completed', 'is_completed'];

export type DatasourceLike = {
  columns?: Array<{ column_name?: string } | string | null | undefined> | null;
};

/**
 * Find the authoritative completion column on a datasource.
 * Returns the ACTUAL column name (preserving the dataset's case) so
 * the query wrapper can use it in a filter without a second lookup.
 * Returns `null` when the dataset carries no eligible column.
 */
export function findCompletionColumn(
  datasource: DatasourceLike | null | undefined,
): string | null {
  const cols = datasource?.columns;
  if (!Array.isArray(cols)) return null;
  const canonicalLower = new Set(
    CANONICAL_COMPLETION_COLUMNS.map(c => c.toLowerCase()),
  );
  for (const col of cols) {
    if (!col) continue;
    const name =
      typeof col === 'string' ? col : (col as any).column_name;
    if (typeof name !== 'string') continue;
    if (canonicalLower.has(name.toLowerCase())) return name;
  }
  return null;
}

export function hasCompletionColumn(
  datasource: DatasourceLike | null | undefined,
): boolean {
  return findCompletionColumn(datasource) !== null;
}
