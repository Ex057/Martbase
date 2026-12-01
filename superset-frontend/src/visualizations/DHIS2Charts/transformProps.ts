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
import {
  ChartProps,
  formatDHIS2Period,
  getMetricLabel,
  QueryFormData,
  QueryFormMetric,
  t,
} from '@superset-ui/core';
import type { EChartsOption } from 'echarts';
import {
  attachLayout,
  bucketCardinality,
  deriveFromResult,
  detectComponentOverlap,
  emitTelemetry,
  emitTruncation,
  readTruncation,
  summarize,
  type SelectionSummary,
} from 'src/dhis2/chartCapability';
import {
  barLayout,
  ChartKind,
  columnMetadata,
  getMetrics,
  MAX_PIE_PANELS,
  MAX_RESULT_ROWS,
  numericValue,
  pieLayout,
} from './roles';
import { buildEffectiveLayout } from './effectiveLayout';
import { layoutDataMask, PlotMark, plotMark } from './plotData';

type Row = Record<string, unknown>;
type Field = { column_name?: string; verbose_name?: string; extra?: unknown };
type Metric = {
  key: string;
  label: string;
  column?: string;
  aggregation?: string;
};
type Group = { key: string; label: string };

export type Panel = {
  id: string;
  label?: string;
  option?: EChartsOption;
  message?: string;
  marks?: (PlotMark | undefined)[][];
};

function measure(
  metric: QueryFormMetric,
  savedMetrics: Row[],
  labels: Map<string, string>,
): Metric {
  const key = getMetricLabel(metric);
  const expression =
    typeof metric === 'string'
      ? savedMetrics.find(saved => saved.metric_name === metric)?.expression
      : 'sqlExpression' in metric
        ? metric.sqlExpression
        : undefined;
  const match =
    typeof expression === 'string'
      ? /^\s*(SUM|AVG|MAX|MIN)\s*\(\s*["`]?([\w ]+)["`]?\s*\)\s*$/i.exec(
          expression,
        )
      : null;
  const simple =
    typeof metric !== 'string' && 'column' in metric ? metric : undefined;
  const column = simple?.column?.column_name ?? match?.[2].trim();
  return {
    key,
    label: typeof metric === 'string' ? labels.get(key) || key : key,
    column,
    aggregation: (simple?.aggregate ?? match?.[1])?.toUpperCase(),
  };
}

function group(row: Row, columns: string[], periods: Set<string>): Group {
  const values = columns.map(column => row[column] ?? null);
  return {
    key: JSON.stringify(values),
    label: values
      .map((value, index) => {
        if (value == null) return t('(Missing)');
        return periods.has(columns[index])
          ? formatDHIS2Period(String(value))
          : String(value);
      })
      .join(' / '),
  };
}

function barPanels(
  rows: Row[],
  metrics: Metric[],
  formData: QueryFormData,
  periods: Set<string>,
  labels: Map<string, string>,
): Panel[] {
  const { category, series, metricRole } = barLayout(formData);
  if (metricRole === 'series' && !category.length) {
    return [
      { id: 'bar', message: t('Select at least one category dimension.') },
    ];
  }

  const categories = new Map<string, string>();
  const seriesByKey = new Map<
    string,
    { name: string; values: Map<string, PlotMark> }
  >();
  if (metricRole === 'category')
    metrics.forEach(metric => categories.set(metric.key, metric.label));
  for (const row of rows) {
    const rowCategory = group(row, category, periods);
    const rowSeries = group(row, series, periods);
    for (const metric of metrics) {
      const categoryKey =
        metricRole === 'category' ? metric.key : rowCategory.key;
      const seriesKey = JSON.stringify([
        rowSeries.key,
        metricRole === 'series' ? metric.key : null,
      ]);
      categories.set(
        categoryKey,
        metricRole === 'category' ? metric.label : rowCategory.label,
      );
      if (!seriesByKey.has(seriesKey)) {
        seriesByKey.set(seriesKey, {
          name:
            [metricRole === 'series' ? metric.label : '', rowSeries.label]
              .filter(Boolean)
              .join(' · ') || t('Values'),
          values: new Map(),
        });
      }
      const points = seriesByKey.get(seriesKey)!.values;
      if (points.has(categoryKey)) {
        return [
          {
            id: 'bar',
            message: t(
              'The query returned more than one observation per bar. Refine the chart dimensions.',
            ),
          },
        ];
      }
      points.set(
        categoryKey,
        plotMark(
          row,
          [...category, ...series],
          metric.label,
          numericValue(row[metric.key]),
          metricRole === 'category' ? metric.label : rowCategory.label,
          rowSeries.label,
        ),
      );
    }
  }
  const seriesData = [...seriesByKey.values()];
  if (seriesData.length > 60 || categories.size > 200) {
    return [
      {
        id: 'bar',
        message: t(
          'This layout exceeds 60 series or 200 categories. Apply filters or choose fewer dimensions.',
        ),
      },
    ];
  }
  const categoryKeys = [...categories.keys()];
  return [
    {
      id: 'bar',
      marks: seriesData.map(({ values }) =>
        categoryKeys.map(key => values.get(key)),
      ),
      option: {
        tooltip: { trigger: 'axis', renderMode: 'richText' },
        legend: { type: 'scroll', show: seriesData.length > 1 },
        grid: {
          top: seriesData.length > 1 ? 48 : 24,
          bottom: 64,
          containLabel: true,
        },
        xAxis: {
          type: 'category',
          name:
            metricRole === 'category'
              ? t('Selected variables')
              : category.map(field => labels.get(field) || field).join(' / '),
          nameLocation: 'middle',
          nameGap: 44,
          data: categoryKeys.map(key => categories.get(key)!),
          axisLabel: {
            width: 130,
            overflow: 'truncate',
            rotate: categories.size > 8 ? 30 : 0,
          },
        },
        yAxis: { type: 'value', name: t('Values') },
        series: seriesData.map(({ name, values }) => ({
          type: 'bar',
          name,
          data: categoryKeys.map(key => values.get(key)?.value ?? null),
        })),
      },
    },
  ];
}

function piePanels(
  rows: Row[],
  metrics: Metric[],
  formData: QueryFormData,
  periods: Set<string>,
): Panel[] {
  const { panel, slices, composition, confirmed } = pieLayout(formData);
  if (composition && (!confirmed || metrics.length < 2)) {
    return [
      {
        id: 'pie',
        message: t(
          'Select at least two metrics and confirm that they are mutually exclusive components of one whole.',
        ),
      },
    ];
  }
  if (!composition && !slices.length) {
    return [
      {
        id: 'pie',
        message: t(
          'Select a slice dimension or choose Selected variables for related metrics.',
        ),
      },
    ];
  }

  const partitions = new Map<string, { label: string; rows: Row[] }>();
  for (const row of rows) {
    const { key, label } = group(row, panel, periods);
    if (!partitions.has(key)) partitions.set(key, { label, rows: [] });
    partitions.get(key)!.rows.push(row);
  }
  if (partitions.size * (composition ? 1 : metrics.length) > MAX_PIE_PANELS) {
    return [
      {
        id: 'pie',
        message: t(
          'This layout exceeds %s pie panels. Apply filters or select fewer dimensions.',
          MAX_PIE_PANELS,
        ),
      },
    ];
  }

  return [...partitions.entries()].flatMap(([key, partition]) =>
    (composition ? [null] : metrics).map(metric => {
      const id = JSON.stringify([key, metric?.key]);
      const label = [
        partition.label,
        metric?.label || t('Share of selected components'),
      ]
        .filter(Boolean)
        .join(' · ');
      const values = metric
        ? partition.rows.map(row => ({
            name: group(row, slices, periods).label,
            value: numericValue(row[metric.key]),
            row,
            metric: metric.label,
          }))
        : metrics.map(component => ({
            name: component.label,
            value: numericValue(partition.rows[0][component.key]),
            row: partition.rows[0],
            metric: component.label,
          }));
      if (
        (composition && partition.rows.length !== 1) ||
        (!composition &&
          new Set(partition.rows.map(row => group(row, slices, periods).key))
            .size !== partition.rows.length) ||
        values.some(point => point.value == null || point.value < 0)
      ) {
        return {
          id,
          label,
          message: t(
            'Shares require one value per slice and complete, non-negative observations.',
          ),
        };
      }
      const total = values.reduce((sum, point) => sum + (point.value ?? 0), 0);
      if (!Number.isFinite(total) || total <= 0) {
        return {
          id,
          label,
          message: t(
            'Shares are unavailable because the total is zero or invalid.',
          ),
        };
      }

      return {
        id,
        label,
        marks: [
          values.map(point => ({
            ...plotMark(
              point.row,
              [...panel, ...slices],
              point.metric,
              point.value,
              point.name,
              '',
              label,
            ),
            share: point.value! / total,
          })),
        ],
        option: {
          tooltip: {
            trigger: 'item',
            renderMode: 'richText',
            formatter: '{b}: {c} ({d}%)',
          },
          legend: { type: 'scroll', bottom: 0 },
          series: [
            {
              type: 'pie',
              radius: formData.dhis2_donut ? ['38%', '68%'] : '68%',
              center: ['50%', '46%'],
              stillShowZeroSum: false,
              data: values.map(({ name, value }) => ({ name, value: value! })),
            },
          ],
        } satisfies EChartsOption,
      };
    }),
  );
}

export default function transformProps(props: ChartProps, kind: ChartKind) {
  const {
    width,
    height,
    datasource,
    rawDatasource,
    queriesData,
    theme,
    rawFormData,
  } = props;
  const formData: QueryFormData = {
    datasource: rawFormData.datasource,
    viz_type: rawFormData.viz_type,
    ...rawFormData,
    dhis2_donut: props.formData.dhis2Donut ?? rawFormData.dhis2_donut,
  };
  const fields = (rawDatasource.columns || []) as Field[];
  const labels = new Map<string, string>(
    Object.entries(datasource.verboseMap || {}),
  );
  const metadata = new Map<string, Row>();
  const periods = new Set<string>();
  for (const { column_name: name, verbose_name: label, extra } of fields) {
    if (!name) continue;
    if (label) labels.set(name, label);
    const columnExtra = columnMetadata(extra);
    metadata.set(name, columnExtra);
    if (columnExtra.dhis2_is_period || columnExtra.dhis2_is_period_hierarchy)
      periods.add(name);
  }
  const savedMetrics = (rawDatasource.metrics || []) as Row[];
  const metrics = getMetrics(formData).map(metric =>
    measure(metric, savedMetrics, labels),
  );
  const rows = (queriesData[0]?.data || []) as Row[];
  const bar = barLayout(formData);
  const pie = pieLayout(formData);
  const used = [
    ...(kind === 'bar'
      ? [...bar.category, ...bar.series]
      : [...pie.panel, ...pie.slices]),
    ...(formData.dhis2_column_filters || []).map(
      (filter: { column?: string }) => filter.column,
    ),
    ...(formData.adhoc_filters || []).map(filter =>
      'subject' in filter ? filter.subject : undefined,
    ),
    ...(formData.extra_form_data?.filters || []).map(filter => filter.col),
  ].filter((column): column is string => typeof column === 'string');
  const sourceMetadata = (metric: Metric) =>
    metadata.get(metric.column || '') || {};
  const duplicateLabels =
    new Set(metrics.map(metric => metric.key)).size !== metrics.length;
  const unsupportedBreakdown = used.find(column => {
    const eligibility = metadata.get(column)?.dhis2_category_variable_keys;
    return (
      Array.isArray(eligibility) &&
      metrics.some(metric => {
        const item = sourceMetadata(metric);
        return !eligibility.includes(
          `${item.dhis2_source_instance_id ?? ''}:${item.dhis2_variable_id ?? ''}`,
        );
      })
    );
  });
  const observations = new Map<
    string,
    { total: boolean; component: boolean }
  >();
  for (const metric of metrics) {
    const definition = sourceMetadata(metric);
    if (!definition.dhis2_variable_id || !definition.dhis2_disaggregation_mode)
      continue;
    const item = JSON.stringify([
      definition.dhis2_source_instance_id,
      definition.dhis2_variable_id,
    ]);
    const roles = observations.get(item) || { total: false, component: false };
    if (definition.dhis2_coc_uid) roles.component = true;
    else roles.total = true;
    observations.set(item, roles);
  }
  // G08 — if the selection mixes a declared total with its components,
  // reject the chart before executing. Frontend-side check mirrors the
  // backend aggregation_policy.detect_total_component_overlap so the
  // Pie Auto path refuses silently averaging.
  const metricColumns = metrics
    .map(metric => metric.column)
    .filter((column): column is string => typeof column === 'string');
  const overlap = detectComponentOverlap(
    (rawDatasource.columns || []) as any,
    metricColumns,
  );

  let message: string | undefined;
  if (!metrics.length) message = t('Select one or more metrics.');
  else if (overlap)
    message = t(
      'The selection combines %s with its component %s. Remove one before plotting.',
      overlap.total,
      overlap.components.join(', '),
    );
  else if (duplicateLabels)
    message = t(
      'Give the selected metrics distinct names before plotting them.',
    );
  else if (
    kind === 'pie' &&
    pie.composition &&
    [...observations.values()].some(roles => roles.total && roles.component)
  )
    message = t(
      'A DHIS2 total and its own breakdown components cannot share a pie.',
    );
  else if (unsupportedBreakdown)
    message = t(
      'The breakdown %s does not apply to every selected metric.',
      labels.get(unsupportedBreakdown) || unsupportedBreakdown,
    );
  else if (
    metrics.some(
      metric =>
        metric.aggregation === 'SUM' &&
        (sourceMetadata(metric).dhis2_is_indicator ||
          (sourceMetadata(metric).dhis2_aggregation_type &&
            sourceMetadata(metric).dhis2_aggregation_type !== 'SUM')),
    )
  ) {
    message = t(
      'Use an appropriate aggregation. Summing stored DHIS2 indicators or non-additive data elements is not supported.',
    );
  } else if (!rows.length)
    message = t('No observations match the selected filters.');
  else if (rows.length > MAX_RESULT_ROWS) {
    message = t(
      'The query reached its row limit. Apply filters or choose fewer dimensions.',
    );
  }
  const panels = message
    ? [{ id: kind, message }]
    : kind === 'bar'
      ? barPanels(rows, metrics, formData, periods, labels)
      : piePanels(rows, metrics, formData, periods);

  // G14 — rebuild the EffectiveLayout with the datasource context so the
  // SelectionSummary has grain + aggregation policy loaded from manifest
  // extras. Overwrites the conservative layout attached in buildQuery.
  const layout = buildEffectiveLayout(formData, kind, {
    columns: (rawDatasource.columns || []) as any,
  });
  if (overlap) {
    const slice = layout.roles.find(role => role.role === 'slice');
    if (slice) {
      slice.rejected = [
        ...slice.rejected,
        ...overlap.components.map(field => ({
          field,
          reason: `Component of ${overlap.total}.`,
        })),
      ];
    }
  }
  const truncationBase =
    readTruncation(formData) ??
    deriveFromResult(rows.length, MAX_RESULT_ROWS, 0, undefined, 'dimension order');
  const truncation = {
    ...truncationBase,
    hit: rows.length >= MAX_RESULT_ROWS,
  };
  layout.truncation = truncation;
  attachLayout(formData, layout);
  emitTruncation(formData, truncation);
  const summary: SelectionSummary = summarize(layout);

  // Telemetry — rejected combinations, result cardinality and truncation.
  // The sink is a noop by default; tests can register an in-memory sink.
  const vizType = kind === 'bar' ? 'dhis2_bar' : 'dhis2_pie';
  if (overlap) {
    overlap.components.forEach(field =>
      emitTelemetry({
        kind: 'rejected_combination',
        vizType,
        role: 'slice',
        field,
        reason: `Component of ${overlap.total}.`,
      }),
    );
  }
  emitTelemetry({
    kind: 'result_cardinality',
    vizType,
    bucket: bucketCardinality(rows.length),
    rows: rows.length,
  });
  if (truncation.hit && truncation.rowLimit) {
    emitTelemetry({
      kind: 'truncation_hit',
      vizType,
      limit: truncation.rowLimit,
      orderBy: truncation.orderBy,
    });
  }

  return {
    width,
    height,
    chartId: rawFormData.slice_id,
    selectedMark: props.filterState.value,
    onMark:
      props.emitCrossFilters && props.hooks.setDataMask
        ? (mark?: PlotMark) =>
            props.hooks.setDataMask?.(
              layoutDataMask(mark, props.filterState.value),
            )
        : undefined,
    panels: panels.map(panel => ({
      ...panel,
      option: panel.option && {
        textStyle: { color: theme?.colorText },
        ...panel.option,
      },
    })),
    summary,
    truncation,
  };
}
