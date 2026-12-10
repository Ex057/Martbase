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

/**
 * Auto subtitle: a one-line description of the filters a chart is showing.
 *
 *   "Region: Bukedi, Busoga · Last 12 months · Year > 2020"
 *
 * Shared by every chart type. The rule is that the subtitle describes the
 * ACTIVE FILTERS and nothing else — not the metric, not the dimensions, which
 * the axes, legend and title already say. A chart may prepend its own context
 * segments (the DHIS2 map leads with its org-unit scope) but the filter
 * segments themselves are built identically everywhere.
 *
 * Two filter sources are understood:
 *   - `adhoc_filters`, the standard control every chart has;
 *   - `dhis2_column_filters`, the DHIS2 Data Filters control, whose period
 *     values may be relative tokens ("REL::LAST_12_MONTHS" → "Last 12 months").
 *
 * IMPORTANT: `ChartProps` camelCases top-level formData keys (`rawFormData`
 * keeps the originals), so a chart's transformProps sees `adhocFilters` and
 * `dhis2ColumnFilters`. The readers below accept either spelling — reading only
 * the snake_case name silently yields an empty subtitle.
 */
import {
  formatDHIS2Period,
  t,
  isRelativeValue,
  relativeTokenLabel,
  relativeTokenOf,
} from '@superset-ui/core';

/** How many values to name before collapsing into "+N more". */
export const DEFAULT_MAX_VALUES = 3;

/** The separator between subtitle segments. */
export const SEGMENT_SEPARATOR = ' · ';

/** One filter, as the subtitle sees it. */
export interface SubtitleFilter {
  /** Column display label, e.g. "Data element". */
  label: string;
  values: string[];
  /** Values are DHIS2 periods (relative tokens or period codes). */
  isPeriod?: boolean;
  /** Legacy display label for charts saved before relative tokens were stored. */
  relativeLabel?: string;
  /**
   * Rendered verbatim in place of "label: values". Used for operators that
   * don't read as a list, e.g. "Year > 2020" or "Region is not null".
   */
  text?: string;
}

/** Minimal shape of a datasource column, for resolving display labels. */
export interface LabelledColumn {
  column_name?: string;
  verbose_name?: string | null;
  /** JSON string or object; `parseColumnExtra` handles either. */
  extra?: unknown;
}

export function parseColumnExtra(
  extra: unknown,
): Record<string, any> | undefined {
  if (!extra) return undefined;
  if (typeof extra === 'string') {
    try {
      return JSON.parse(extra);
    } catch {
      return undefined;
    }
  }
  if (typeof extra === 'object') return extra as Record<string, any>;
  return undefined;
}

/** Does a value look like a DHIS2 period code (202401, 2024Q1, 2024, …)? */
export function looksLikeDHIS2Period(value: string): boolean {
  const v = String(value || '').trim();
  return (
    /^\d{4}$/.test(v) ||
    /^\d{6}$/.test(v) ||
    /^\d{8}$/.test(v) ||
    /^\d{4}Q[1-4]$/.test(v) ||
    /^\d{4}W\d{1,2}$/.test(v) ||
    /^\d{4}S[12]$/.test(v) ||
    /^\d{4}(April|July|Oct|Nov|Sep)$/.test(v)
  );
}

/**
 * List a filter's values, keeping the subtitle to one line:
 * "NDVI, Heat stress, Precipitation +3 more".
 */
export function summarizeValues(
  values: string[],
  max = DEFAULT_MAX_VALUES,
): string {
  const shown = values.slice(0, max).join(', ');
  const extra = values.length - max;
  return extra > 0 ? `${shown} +${extra} more` : shown;
}

/**
 * Format period codes: one as-is, several as an earliest – latest range.
 * Relative tokens are skipped — they render from their label, not their codes.
 */
export function formatPeriodList(codes: string[]): string {
  const sorted = Array.from(
    new Set(codes.filter(code => code && !isRelativeValue(code))),
  ).sort();
  if (!sorted.length) return '';
  const format = (code: string) => formatDHIS2Period(code) || code;
  if (sorted.length === 1) return format(sorted[0]);
  return `${format(sorted[0])} – ${format(sorted[sorted.length - 1])}`;
}

/** The combined label of every relative token in a set of values. */
export function relativeLabelOf(values: string[]): string {
  return (values || [])
    .map(value => relativeTokenOf(value))
    .filter((token): token is string => Boolean(token))
    .map(relativeTokenLabel)
    .filter(Boolean)
    .join(', ');
}

/**
 * Render a period filter's values. It can hold relative tokens, fixed codes, or
 * both, and the query filters on all of them — so name all of them.
 */
export function describePeriodValues(
  values: string[],
  relativeLabel?: string,
): string {
  const selected = (values || []).filter(Boolean);
  const tokenLabel = relativeLabelOf(selected);
  const fixedCodes = selected.filter(value => !isRelativeValue(value));

  if (tokenLabel) {
    // Fixed codes alongside a token are extra periods the user added.
    const extras = formatPeriodList(fixedCodes);
    return extras ? `${tokenLabel}, ${extras}` : tokenLabel;
  }
  if (relativeLabel) {
    // Saved before tokens were persisted: `values` IS the expansion of
    // `relativeLabel`, so listing the codes would just repeat the label.
    return relativeLabel;
  }
  return formatPeriodList(fixedCodes) || summarizeValues(fixedCodes);
}

/** Render one filter as a subtitle segment. */
export function renderFilterSegment(filter: SubtitleFilter): string {
  if (filter.text) return filter.text;
  if (!filter.values?.length) return '';
  if (filter.isPeriod) {
    // A period reads as a heading on its own — no column label.
    return describePeriodValues(filter.values, filter.relativeLabel);
  }
  const values = summarizeValues(filter.values);
  return values && filter.label ? `${filter.label}: ${values}` : values;
}

/**
 * Join context and filter segments into the final subtitle.
 * Empty segments are dropped, so a chart with no filters gets its prefix alone.
 */
export function buildAutoSubtitle({
  prefix = [],
  filters = [],
  suffix = [],
}: {
  prefix?: string[];
  filters?: SubtitleFilter[];
  suffix?: string[];
}): string {
  return [...prefix, ...filters.map(renderFilterSegment), ...suffix]
    .map(segment => String(segment || '').trim())
    .filter(Boolean)
    .join(SEGMENT_SEPARATOR)
    .trim();
}

// ---------------------------------------------------------------------------
// Reading filters out of formData
// ---------------------------------------------------------------------------

/** Read a formData key by either its camelCase or snake_case spelling. */
function readFormDataKey(
  formData: Record<string, any> | undefined,
  camelCase: string,
  snakeCase: string,
): any {
  return formData?.[camelCase] ?? formData?.[snakeCase];
}

/** Resolve a column's display label from the datasource. */
export function makeColumnLabeller(columns: LabelledColumn[] = []) {
  // Index once; a datasource can have many columns (one per DHIS2 data element)
  // and this is called per filter.
  const labels = new Map<string, string>();
  columns.forEach(column => {
    const name = String(column?.column_name ?? '');
    // First occurrence wins, matching the previous Array.find behaviour.
    if (name && !labels.has(name))
      labels.set(name, column?.verbose_name || name);
  });
  return (columnName: string): string => labels.get(columnName) || columnName;
}

const OPERATOR_PHRASES: Record<string, string> = {
  '!=': '≠',
  '>': '>',
  '<': '<',
  '>=': '≥',
  '<=': '≤',
};

/**
 * Turn `adhoc_filters` into subtitle segments.
 *
 * An `IN` on a set reads as a list ("Region: Bukedi, Busoga"); comparisons read
 * as an expression ("Year > 2020"); a raw SQL filter shows its own label. A
 * filter marked `isExtra` came from a dashboard filter rather than the chart,
 * and is skipped so the subtitle describes the saved chart.
 */
export function adhocFilterSegments(
  adhocFilters: any[],
  columnLabel: (columnName: string) => string,
  {
    periodColumns = [],
    timeColumn,
  }: {
    periodColumns?: string[];
    timeColumn?: string;
  } = {},
): SubtitleFilter[] {
  const periodColumnNames = new Set(periodColumns);
  const isPeriodFilter = (column: string, values: string[]) => {
    if (periodColumnNames.has(column)) return true;
    if (typeof timeColumn === 'string' && column === timeColumn) return true;
    // A relative token is unambiguous period metadata even when the
    // datasource declares other period columns but not this specific one.
    if (values.some(isRelativeValue)) return true;
    if (periodColumnNames.size) return false;
    return values.every(
      value => isRelativeValue(value) || looksLikeDHIS2Period(value),
    );
  };

  return (adhocFilters || [])
    .filter(filter => filter && !filter.isExtra)
    .map((filter): SubtitleFilter | null => {
      if (filter.expressionType === 'SQL') {
        const text = String(filter.label || filter.sqlExpression || '').trim();
        return text ? { label: '', values: [], text } : null;
      }
      const { subject, operator, comparator } = filter;
      if (!subject || !operator) return null;
      const label = columnLabel(String(subject));

      if (operator === 'IS NULL') {
        return { label, values: [], text: t('%s is null', label) };
      }
      if (operator === 'IS NOT NULL') {
        return { label, values: [], text: t('%s is not null', label) };
      }

      const values = (Array.isArray(comparator) ? comparator : [comparator])
        .filter(value => value !== undefined && value !== null && value !== '')
        .map(String);
      if (!values.length) return null;
      const isPeriod = isPeriodFilter(String(subject), values);
      const periodDetails = isPeriod
        ? { isPeriod: true, relativeLabel: filter.relativeLabel }
        : {};

      if (operator === 'IN') return { label, values, ...periodDetails };
      if (operator === 'NOT IN') {
        const summary = isPeriod
          ? describePeriodValues(values, filter.relativeLabel)
          : summarizeValues(values);
        return {
          label,
          values,
          text: `${label} ${t('not in')}: ${summary}`,
        };
      }
      if (operator === 'TEMPORAL_RANGE') {
        return { label, values, text: `${label}: ${values.join(', ')}` };
      }
      if (operator === '==') return { label, values, ...periodDetails };

      const phrase = OPERATOR_PHRASES[operator] || operator;
      const formattedValues = isPeriod
        ? describePeriodValues(values, filter.relativeLabel)
        : values.join(', ');
      return {
        label,
        values,
        text: `${label} ${phrase} ${formattedValues}`,
      };
    })
    .filter((segment): segment is SubtitleFilter => segment !== null);
}

/**
 * Turn `dhis2_column_filters` into subtitle segments.
 *
 * A filter is a period filter when its column is flagged as one on the
 * datasource, or is the chart's time column. Only when the datasource declares
 * no period column at all do we guess from the values — a guess that would
 * otherwise misread a region filter on "2024".
 */
export function dhis2FilterSegments(
  columnFilters: any[],
  {
    columnLabel,
    periodColumns = [],
    timeColumn,
  }: {
    columnLabel: (columnName: string) => string;
    periodColumns?: string[];
    timeColumn?: string;
  },
): SubtitleFilter[] {
  const periodColumnNames = new Set(periodColumns);
  const isPeriodFilter = (filter: { column?: string; values?: string[] }) => {
    if (periodColumnNames.has(String(filter.column))) return true;
    if (typeof timeColumn === 'string' && filter.column === timeColumn) {
      return true;
    }
    if ((filter.values || []).some(value => isRelativeValue(String(value)))) {
      return true;
    }
    if (periodColumnNames.size) return false;
    return (filter.values || []).every(
      value =>
        isRelativeValue(String(value)) || looksLikeDHIS2Period(String(value)),
    );
  };

  return (columnFilters || [])
    .filter(filter => filter?.column && (filter.values?.length ?? 0) > 0)
    .map(filter => ({
      label: columnLabel(String(filter.column)),
      values: (filter.values || []).map(String),
      isPeriod: isPeriodFilter(filter),
      relativeLabel: filter.relativeLabel,
    }));
}

/** The period columns a datasource declares, regardless of the query result. */
export function datasourcePeriodColumns(columns: LabelledColumn[] = []) {
  return columns
    .filter(column => {
      const extra = parseColumnExtra(column?.extra);
      return (
        Boolean(column?.column_name) &&
        (extra?.dhis2_is_period === true || extra?.dhis2IsPeriod === true)
      );
    })
    .map(column => column.column_name as string);
}

/** Options for buildFilterSubtitle. */
export interface BuildFilterSubtitleOptions {
  /** Include metric names as a prefix (e.g., "Malaria Cases · Last 12 months"). */
  includeMetricPrefix?: boolean;
}

/**
 * Extract a display label from a metric definition.
 * Handles string metrics, object metrics with label/column, and aggregate expressions.
 */
function getMetricDisplayLabel(metric: any): string | null {
  if (!metric) return null;
  if (typeof metric === 'string') return metric;
  if (typeof metric === 'object') {
    // Check for explicit label first
    if (metric.label) return String(metric.label);
    // Then column-based metric
    if (metric.column?.column_name) return String(metric.column.column_name);
    if (metric.column?.verbose_name) return String(metric.column.verbose_name);
    // SQL expression metric
    if (metric.sqlExpression) {
      const expr = String(metric.sqlExpression);
      // Try to extract a readable name from simple aggregates like SUM(column)
      const match = expr.match(/^\s*\w+\s*\(\s*(\w+)\s*\)\s*$/);
      return match ? match[1] : expr.slice(0, 30);
    }
  }
  return null;
}

/**
 * Build a prefix string from the chart's selected metrics.
 * Shows up to 2 metric names, then "+N" for additional ones.
 */
function buildMetricPrefix(formData: Record<string, any> | undefined): string {
  const metrics = readFormDataKey(formData, 'metrics', 'metrics');
  const metric = readFormDataKey(formData, 'metric', 'metric');

  // Normalize to array
  const allMetrics = [
    ...(Array.isArray(metrics) ? metrics : metrics ? [metrics] : []),
    ...(metric && !metrics ? [metric] : []),
  ];

  const labels = allMetrics
    .map(getMetricDisplayLabel)
    .filter((label): label is string => !!label);

  if (labels.length === 0) return '';
  if (labels.length <= 2) return labels.join(', ');
  return `${labels.slice(0, 2).join(', ')} +${labels.length - 2}`;
}

/**
 * The subtitle for a chart that has no context of its own: every active filter,
 * in the order the user added them. This is what the shared ECharts title
 * helper calls, so all 22 chart types behave identically.
 *
 * With `includeMetricPrefix: true`, prepends metric names:
 *   "Malaria Cases · Last 12 months · Region: Bukedi"
 */
export function buildFilterSubtitle(
  formData: Record<string, any> | undefined,
  columns: LabelledColumn[] = [],
  extraPrefix: string[] = [],
  options: BuildFilterSubtitleOptions = {},
): string {
  const { includeMetricPrefix = false } = options;
  const columnLabel = makeColumnLabeller(columns);
  const timeColumn = readFormDataKey(
    formData,
    'granularitySqla',
    'granularity_sqla',
  );

  const adhoc = readFormDataKey(formData, 'adhocFilters', 'adhoc_filters');
  const dhis2 = readFormDataKey(
    formData,
    'dhis2ColumnFilters',
    'dhis2_column_filters',
  );
  const periodColumns = datasourcePeriodColumns(columns);

  // Build prefix: extra prefix + optional metric names
  const prefix = [...extraPrefix];
  if (includeMetricPrefix) {
    const metricPrefix = buildMetricPrefix(formData);
    if (metricPrefix) prefix.push(metricPrefix);
  }

  return buildAutoSubtitle({
    prefix,
    filters: [
      ...dhis2FilterSegments(Array.isArray(dhis2) ? dhis2 : [], {
        columnLabel,
        periodColumns,
        timeColumn: typeof timeColumn === 'string' ? timeColumn : undefined,
      }),
      ...adhocFilterSegments(Array.isArray(adhoc) ? adhoc : [], columnLabel, {
        periodColumns,
        timeColumn: typeof timeColumn === 'string' ? timeColumn : undefined,
      }),
    ],
  });
}

/** True when the chart opted into an auto-generated subtitle. */
export function isAutoSubtitleEnabled(
  formData: Record<string, any> | undefined,
): boolean {
  return Boolean(
    readFormDataKey(formData, 'chartAutoSubtitle', 'chart_auto_subtitle'),
  );
}

// ---------------------------------------------------------------------------
// The title block: title + (manual or auto) subtitle, resolved for rendering
// ---------------------------------------------------------------------------

/** RGBA colour object as stored by ColorPickerControl. */
export type ColorObj = { r: number; g: number; b: number; a?: number };

/**
 * Convert a ColorPickerControl value ({ r, g, b, a }) to a CSS colour string,
 * or undefined when unset so the caller's default colour is used instead.
 */
export function pickerToCssColor(color?: ColorObj): string | undefined {
  if (
    !color ||
    typeof color.r !== 'number' ||
    typeof color.g !== 'number' ||
    typeof color.b !== 'number'
  ) {
    return undefined;
  }
  const { r, g, b, a } = color;
  const hex = (n: number) => n.toString(16).padStart(2, '0');
  return typeof a === 'number' && a < 1
    ? `rgba(${r}, ${g}, ${b}, ${a})`
    : `#${hex(r)}${hex(g)}${hex(b)}`;
}

/** Everything a title block needs to render, resolved from formData. */
export interface ResolvedChartTitle {
  title: string;
  subtitle: string;
  titleColor?: string;
  subtitleColor?: string;
  align: 'left' | 'center';
}

/**
 * Resolve the title block from a chart's (camelCased) formData and its
 * datasource columns. Title is the user's wording; subtitle is either their
 * wording or, when Auto subtitle is on, the generated filter description. This
 * is the single bridge every chart type uses — the ECharts helper and the React
 * component both build on it, so they can never drift.
 */
export function resolveChartTitle(
  formData: Record<string, any> | undefined,
  columns: LabelledColumn[] = [],
  extraPrefix: string[] = [],
): ResolvedChartTitle {
  // Read once, but keep the old falsy→'' semantics so a coerced 0/false title
  // stays blank rather than rendering as the literal '0'/'false'.
  const rawTitle = readFormDataKey(formData, 'chartTitle', 'chart_title');
  const title = rawTitle ? String(rawTitle).trim() : '';
  const rawSubtitle = readFormDataKey(
    formData,
    'chartSubtitle',
    'chart_subtitle',
  );
  const manualSubtitle = rawSubtitle ? String(rawSubtitle).trim() : '';
  const includeMetricPrefix = Boolean(
    readFormDataKey(
      formData,
      'chartAutoSubtitleMetrics',
      'chart_auto_subtitle_metrics',
    ) ?? true, // Default to true when not explicitly set
  );
  const subtitle = isAutoSubtitleEnabled(formData)
    ? buildFilterSubtitle(formData, columns, extraPrefix, { includeMetricPrefix })
    : manualSubtitle;

  return {
    title,
    subtitle,
    titleColor: pickerToCssColor(
      readFormDataKey(formData, 'chartTitleColor', 'chart_title_color'),
    ),
    subtitleColor: pickerToCssColor(
      readFormDataKey(formData, 'chartSubtitleColor', 'chart_subtitle_color'),
    ),
    align:
      readFormDataKey(formData, 'chartTitleAlign', 'chart_title_align') ===
      'left'
        ? 'left'
        : 'center',
  };
}

/** Height (px) a rendered title block occupies, for charts that reserve space. */
export function chartTitleHeight(resolved: {
  title: string;
  subtitle: string;
}): number {
  if (!resolved.title && !resolved.subtitle) return 0;
  return resolved.subtitle ? 48 : 30;
}
