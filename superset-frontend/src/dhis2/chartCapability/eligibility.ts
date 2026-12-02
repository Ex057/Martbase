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
 * Field-kind eligibility helpers (G11).
 *
 * Extracted from the DHIS2Charts package so the generic plugin gallery can
 * apply the same rule: numeric DHIS2 variables are measures by default and
 * never show up in a dimension picker, while non-DHIS2 numeric columns stay
 * eligible as dimensions (they may be ordinal codes).
 */

export type ColumnShape = {
  column_name?: string;
  type?: string;
  type_generic?: string;
  extra?: unknown;
};

const NUMERIC_TYPE =
  /^(FLOAT|DOUBLE|REAL|INTEGER|INT|BIGINT|SMALLINT|DECIMAL|NUMERIC|NUMBER)\b/i;

export function columnMetadata(value: unknown): Record<string, unknown> {
  try {
    const metadata = typeof value === 'string' ? JSON.parse(value) : value;
    return metadata && typeof metadata === 'object'
      ? (metadata as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

/** True when the column is a legitimate grouping dimension. */
export function isDimensionOption(column: ColumnShape): boolean {
  const metadata = columnMetadata(column.extra);
  if (metadata.dhis2_is_internal) return false;
  if (
    metadata.dhis2_variable_id &&
    NUMERIC_TYPE.test(column.type || '')
  ) {
    return false;
  }
  return true;
}

/** True when the column is a measure-eligible numeric variable. */
export function isMeasureOption(column: ColumnShape): boolean {
  const metadata = columnMetadata(column.extra);
  if (metadata.dhis2_is_internal) return false;
  return Boolean(
    metadata.dhis2_variable_id || NUMERIC_TYPE.test(column.type || ''),
  );
}

/** True when the column is temporal (period or period-hierarchy). */
export function isTemporalOption(column: ColumnShape): boolean {
  const metadata = columnMetadata(column.extra);
  if (metadata.dhis2_is_internal) return false;
  if (metadata.dhis2_period_grain) return true;
  const generic = (column.type_generic ?? '').toString().toLowerCase();
  return generic === 'temporal' || /date|time|timestamp/i.test(column.type || '');
}

/** True when a column is a geometry field — maps only. */
export function isGeometryOption(column: ColumnShape): boolean {
  const metadata = columnMetadata(column.extra);
  return Boolean(metadata.dhis2_geometry) || /geom|geography/i.test(column.type || '');
}
