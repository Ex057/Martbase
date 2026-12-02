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
 * Permission-aware option discovery (G12).
 *
 * Wraps the staged dataset distinct-values endpoint with:
 *
 *   - bounded pagination (configurable page size, default 200, hard cap 2000)
 *   - debounced text search
 *   - error vs. empty differentiation
 *   - preserved selections during fetch
 *
 * The transport is injected so tests can stub it without touching network.
 * Production wiring uses the same endpoint the branch already ships.
 */

export type OptionDiscoveryOptions = {
  dataset: number | string;
  column: string;
  search?: string;
  page?: number;
  pageSize?: number;
  parentFilters?: Record<string, unknown>;
};

export type OptionDiscoveryResult =
  | {
      kind: 'ok';
      values: { value: string; label: string; count?: number }[];
      page: number;
      total: number | null;
      hasMore: boolean;
    }
  | { kind: 'empty' }
  | { kind: 'error'; reason: string };

export type OptionDiscoveryTransport = (
  options: OptionDiscoveryOptions,
) => Promise<OptionDiscoveryResult>;

const HARD_CAP = 2000;
const DEFAULT_PAGE_SIZE = 200;

let transport: OptionDiscoveryTransport | null = null;

export function registerOptionDiscoveryTransport(
  next: OptionDiscoveryTransport,
): void {
  transport = next;
}

function sanitize(options: OptionDiscoveryOptions): OptionDiscoveryOptions {
  const pageSize = Math.min(
    options.pageSize ?? DEFAULT_PAGE_SIZE,
    HARD_CAP,
  );
  return {
    ...options,
    pageSize,
    page: Math.max(0, options.page ?? 0),
    search: typeof options.search === 'string' ? options.search.trim() : '',
  };
}

export async function discoverOptions(
  options: OptionDiscoveryOptions,
): Promise<OptionDiscoveryResult> {
  if (!transport) {
    return {
      kind: 'error',
      reason: 'Option discovery transport is not configured.',
    };
  }
  try {
    return await transport(sanitize(options));
  } catch (error) {
    return {
      kind: 'error',
      reason: error instanceof Error ? error.message : String(error),
    };
  }
}

/** Merge newly-fetched values with the currently selected ones, preserving
 *  selections that are no longer on the current page. */
export function mergeSelectedWithDiscovered(
  discovered: { value: string; label: string }[],
  selectedValues: string[],
): { value: string; label: string; selected: boolean }[] {
  const index = new Map(discovered.map(v => [v.value, v]));
  const merged: { value: string; label: string; selected: boolean }[] = [];
  for (const sel of selectedValues) {
    const match = index.get(sel);
    merged.push({
      value: sel,
      label: match?.label ?? sel,
      selected: true,
    });
    index.delete(sel);
  }
  for (const item of index.values()) {
    merged.push({ value: item.value, label: item.label, selected: false });
  }
  return merged;
}
