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
 * DHIS2 chart telemetry (Phase 3 §3.3 of the directive).
 *
 * Emits coarse, non-PII counters for:
 *   * rejected-combination events   — author tried an unsupported layout
 *   * result-cardinality buckets    — the final row count
 *   * truncation hits               — when the row/series limit fires
 *
 * The transport is injected so the host application can funnel the events
 * through its existing analytics pipeline (logger / Sentry / segment). By
 * default we noop, so unit tests and server-side rendering do nothing.
 */

export type TelemetryEvent =
  | {
      kind: 'rejected_combination';
      vizType: string;
      role: string;
      field: string;
      reason: string;
    }
  | {
      kind: 'result_cardinality';
      vizType: string;
      bucket: 'small' | 'medium' | 'large' | 'overflow';
      rows: number;
    }
  | {
      kind: 'truncation_hit';
      vizType: string;
      limit: number;
      orderBy?: string;
    };

export type TelemetrySink = (event: TelemetryEvent) => void;

let sink: TelemetrySink = () => {};

export function registerTelemetrySink(nextSink: TelemetrySink): void {
  sink = nextSink;
}

export function emitTelemetry(event: TelemetryEvent): void {
  try {
    sink(event);
  } catch {
    /* swallow — telemetry must never break the chart */
  }
}

export type CardinalityBucket = 'small' | 'medium' | 'large' | 'overflow';

export function bucketCardinality(rows: number): CardinalityBucket {
  if (rows <= 1000) return 'small';
  if (rows <= 10000) return 'medium';
  if (rows <= 100000) return 'large';
  return 'overflow';
}
