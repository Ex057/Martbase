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
 * OA-18 / FX-005 — display-precision policy for `dhis2_fx_skip_rounding`.
 *
 * Audit §3 FX-005: "Skip rounding not read by shared reader; use
 * correct display precision policy, not query value mutation."
 *
 * When skipRounding is TRUE, numeric values render with FULL
 * precision (as many significant digits as JS's Number.toString
 * emits) — nothing is rounded for display.  When FALSE (default),
 * callers fall through to whatever formatter they already use.
 *
 * Important contract: skipRounding NEVER modifies the datum itself.
 * Callers pass the original numeric value in and get a string back;
 * the underlying number in the series.data array / query result
 * stays exactly as the backend produced it.
 */

/**
 * Format a numeric value as a string with full precision preserved.
 * Returns a non-localized decimal representation — the digits exactly
 * as `Number.toString()` renders them.  Non-finite / nullish values
 * return the empty string.
 */
export function formatFullPrecision(value: number | null | undefined): string {
  if (value == null) return '';
  if (typeof value !== 'number' || !Number.isFinite(value)) return '';
  return value.toString();
}

/**
 * Pick a formatter based on the skip-rounding flag.  When TRUE,
 * returns a function that preserves full precision regardless of
 * what fallback the caller would otherwise use.  When FALSE,
 * returns the caller's fallback formatter unchanged (or a no-op
 * `String(value)` if no fallback is provided).
 */
export function pickValueFormatter(
  skipRounding: boolean,
  fallback?: (value: number | null | undefined) => string,
): (value: number | null | undefined) => string {
  if (skipRounding) return formatFullPrecision;
  return fallback ?? ((v: number | null | undefined) => (v == null ? '' : String(v)));
}
