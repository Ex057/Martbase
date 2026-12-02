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
 *
 * Unless required by applicable law or agreed to in writing,
 * software distributed under the License is distributed on an
 * "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
 * KIND, either express or implied.  See the License for the
 * specific language governing permissions and limitations
 * under the License.
 */
import type { DataMask, QueryObjectFilterClause } from '@superset-ui/core';

type DimensionValue = string | number | boolean | null;

export type PlotMark = {
  columns: [string, DimensionValue][];
  metric: string;
  value: number | null;
  category: string;
  series: string;
  panel: string;
  share?: number;
  filterable: boolean;
};

export function plotMark(
  row: Record<string, unknown>,
  dimensions: string[],
  metric: string,
  value: number | null,
  category: string,
  series = '',
  panel = '',
): PlotMark {
  const columns: PlotMark['columns'] = dimensions.flatMap(column => {
    const raw = row[column];
    if (
      raw === null ||
      typeof raw === 'string' ||
      typeof raw === 'number' ||
      typeof raw === 'boolean'
    ) {
      return [[column, raw]];
    }
    return [];
  });
  return {
    columns,
    metric,
    value,
    category,
    series,
    panel,
    filterable: columns.length > 0 && columns.length === dimensions.length,
  };
}

export function layoutDataMask(
  mark: PlotMark | undefined,
  selected: unknown,
): DataMask {
  const selection = mark?.filterable ? JSON.stringify(mark.columns) : null;
  if (!selection || !mark || selection === selected) {
    return {
      extraFormData: { filters: [] },
      filterState: { value: null, selectedValues: [] },
    };
  }
  const filters: QueryObjectFilterClause[] = mark.columns.map(([col, val]) =>
    val === null ? { col, op: 'IS NULL' } : { col, op: 'IN', val: [val] },
  );
  return {
    extraFormData: { filters },
    filterState: {
      value: selection,
      selectedValues: [selection],
      label: [mark.panel, mark.category, mark.series]
        .filter(Boolean)
        .join(' / '),
    },
  };
}

function csvCell(value: unknown): string {
  const text = String(value ?? '');
  const safe =
    typeof value === 'string' && /^(?:\s*[=+\-@]|[\t\r\n])/.test(text)
      ? `'${text}`
      : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function plottedCsv(marks: PlotMark[]): string {
  const dimensions = [
    ...new Set(marks.flatMap(mark => mark.columns.map(([column]) => column))),
  ];
  const header = [
    'panel',
    'category',
    'series',
    'metric',
    'value',
    'share',
    ...dimensions.map(column => `dimension:${column}`),
  ];
  return [
    header,
    ...marks.map(mark => {
      const values = new Map(mark.columns);
      return [
        mark.panel,
        mark.category,
        mark.series,
        mark.metric,
        mark.value,
        mark.share,
        ...dimensions.map(column => values.get(column)),
      ];
    }),
  ]
    .map(row => row.map(csvCell).join(','))
    .join('\r\n');
}
