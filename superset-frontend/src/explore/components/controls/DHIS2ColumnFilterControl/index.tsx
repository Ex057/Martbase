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
 * DHIS2ColumnFilterControl
 *
 * A unified filter control for DHIS2 staged datasets.  Users pick any column
 * from the dataset, and the control immediately fetches its distinct values
 * from the backend — no page-reload required, no free-form typing needed.
 *
 * For period columns (dhis2_is_period: true in column extra) the raw DHIS2
 * period codes are displayed with their human-readable label:
 *   202501  →  "January 2025  (202501)"
 *   2025Q1  →  "January – March 2025  (2025Q1)"
 *
 * Multiple column filters are supported simultaneously.  The value stored in
 * formData is an array of {column, values} objects:
 *
 *   [
 *     { column: "period", values: ["2024Q1", "2024Q2"] },
 *     { column: "ou_level_2", values: ["Uganda/Kampala"] }
 *   ]
 *
 * A period filter may also hold a RELATIVE TOKEN rather than concrete codes:
 *
 *   [{ column: "period", values: ["REL::LAST_12_MONTHS"] }]
 *
 * The token is stored as-is and re-resolved against the calendar on every query
 * (see resolveFilterValues), so a saved chart follows the
 * data as it syncs instead of freezing the codes that existed when it was saved.
 *
 * buildQuery.ts translates each entry to a WHERE col IN (...) SQL filter.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  t,
  SupersetClient,
  periodSelectLabel,
  detectPeriodType,
  periodTypeLabel,
  PERIOD_TYPE_ORDER,
  type DHIS2PeriodType,
  RELATIVE_PERIOD_PREFIX,
  getVisibleRelativeGroups,
  relativeTokenLabel,
  relativeTokenOf,
} from '@superset-ui/core';
import { Select, Button, Spin, Tooltip, Input } from 'antd';
import { PlusOutlined, CloseOutlined } from '@ant-design/icons';
import styled from '@emotion/styled';
import {
  detectDHIS2Kind,
  DHIS2ColumnTag,
} from '@superset-ui/chart-controls/components/ColumnTypeLabel/DHIS2ColumnTag';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type DHIS2FilterOp =
  | 'IN'
  | 'NOT IN'
  | '=='
  | '!='
  | '>'
  | '>='
  | '<'
  | '<='
  | 'LIKE'
  | 'NOT LIKE'
  | 'IS NULL'
  | 'IS NOT NULL';

export interface DHIS2ColumnFilter {
  column: string;
  /**
   * Concrete period codes, and/or `REL::`-prefixed relative tokens which are
   * expanded at query time.
   */
  values: string[];
  /**
   * Human label of the relative periods in `values`, e.g. "Last 4 quarters".
   * Display-only.
   */
  relativeLabel?: string;
  /** Operator for the filter. Defaults to IN when omitted. */
  op?: DHIS2FilterOp;
}

/** Operators that need no value payload. */
const VALUELESS_OPS = new Set<DHIS2FilterOp>(['IS NULL', 'IS NOT NULL']);
/** Operators that take a single scalar value. */
const SCALAR_OPS = new Set<DHIS2FilterOp>([
  '==',
  '!=',
  '>',
  '>=',
  '<',
  '<=',
  'LIKE',
  'NOT LIKE',
]);
const OPERATOR_CHOICES: { value: DHIS2FilterOp; label: string }[] = [
  { value: 'IN', label: 'in' },
  { value: 'NOT IN', label: 'not in' },
  { value: '==', label: '=' },
  { value: '!=', label: '≠' },
  { value: '>', label: '>' },
  { value: '>=', label: '≥' },
  { value: '<', label: '<' },
  { value: '<=', label: '≤' },
  { value: 'LIKE', label: 'like' },
  { value: 'NOT LIKE', label: 'not like' },
  { value: 'IS NULL', label: 'is null' },
  { value: 'IS NOT NULL', label: 'is not null' },
];

interface DatasourceColumn {
  column_name: string;
  verbose_name?: string;
  is_dttm?: boolean;
  extra?: string | Record<string, unknown>;
}

interface Props {
  /** Current value stored in formData. */
  value: DHIS2ColumnFilter[];
  /** Called when the user changes filters — updates formData. */
  onChange: (value: DHIS2ColumnFilter[]) => void;
  /** Datasource object injected via mapStateToProps. */
  datasource?: {
    id?: number;
    columns?: DatasourceColumn[];
    extra?: string | Record<string, unknown>;
  };
  /**
   * Column names that are currently selected as dimensions on the chart
   * (groupby / x_axis / columns). These float to the top of the Column
   * Filter picker so filtering an active dimension is one click away.
   * Injected via the control's mapStateToProps in shared.ts.
   */
  selectedDimensions?: string[];
  label?: string;
  description?: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function parseDatasourceExtra(
  extra: string | Record<string, unknown> | undefined,
): Record<string, unknown> {
  if (!extra) return {};
  if (typeof extra === 'string') {
    try {
      return JSON.parse(extra) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return extra as Record<string, unknown>;
}

function parseColumnExtra(
  extra: string | Record<string, unknown> | undefined,
): Record<string, unknown> {
  return parseDatasourceExtra(extra);
}

function getStagedDatasetId(datasource: Props['datasource']): number | null {
  const extra = parseDatasourceExtra(datasource?.extra);
  const raw =
    (extra as any)?.dhis2_staged_dataset_id ??
    (extra as any)?.dhis2StagedDatasetId ??
    null;
  const id = Number(raw);
  return Number.isFinite(id) && id > 0 ? id : null;
}

function isPeriodColumn(col: DatasourceColumn): boolean {
  const extra = parseColumnExtra(col.extra);
  return (
    (extra as any)?.dhis2_is_period === true ||
    (extra as any)?.dhis2IsPeriod === true
  );
}

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

function colCacheKey(datasetId: number, column: string): string {
  return `dhis2_colvals_sds${datasetId}_col_${column}`;
}

function readCache(key: string): string[] | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data: string[]; ts: number };
    if (Date.now() - parsed.ts > CACHE_TTL_MS) return null;
    return Array.isArray(parsed.data) ? parsed.data : null;
  } catch {
    return null;
  }
}

function writeCache(key: string, data: string[]): void {
  try {
    localStorage.setItem(key, JSON.stringify({ data, ts: Date.now() }));
  } catch {
    // ignore quota errors
  }
}

// ---------------------------------------------------------------------------
// Styled components
// ---------------------------------------------------------------------------

const Root = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const FilterRow = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  border: 1px solid #e8e8e8;
  border-radius: 6px;
  background: #fafafa;
`;

const FilterRowHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
`;

const ColumnLabel = styled.span`
  font-size: 12px;
  font-weight: 600;
  color: #555;
  text-transform: uppercase;
  letter-spacing: 0.3px;
`;

const AddButton = styled(Button)`
  width: 100%;
  border-style: dashed;
`;

const EmptyHint = styled.div`
  font-size: 12px;
  color: #aaa;
  text-align: center;
  padding: 4px 0;
`;

// ---------------------------------------------------------------------------
// Sub-component: one active filter row
// ---------------------------------------------------------------------------

interface FilterEntryProps {
  filter: DHIS2ColumnFilter;
  stagedDatasetId: number | null;
  /** Superset dataset id — fallback source of values when no staged dataset. */
  datasetId?: number | null;
  /** When true, values are formatted using DHIS2 period labels. */
  isPeriod: boolean;
  onValuesChange: (values: string[], relativeLabel?: string) => void;
  onOpChange?: (op: DHIS2FilterOp) => void;
  onRemove: () => void;
  /** Full column metadata for badge + verbose name display. */
  columnMeta?: DatasourceColumn;
}

const FilterEntry: React.FC<FilterEntryProps> = ({
  filter,
  stagedDatasetId,
  datasetId,
  isPeriod,
  onValuesChange,
  onOpChange,
  onRemove,
  columnMeta,
}) => {
  const op: DHIS2FilterOp = filter.op || 'IN';
  const isValueless = VALUELESS_OPS.has(op);
  const isScalar = SCALAR_OPS.has(op);
  const isNumericOp = /^(>|>=|<|<=)$/.test(op);
  const [rawOptions, setRawOptions] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const fetchedRef = useRef(false);

  useEffect(() => {
    if (!filter.column) return;
    if (fetchedRef.current) return;
    // Need either a staged dataset (preferred) or a dataset id (fallback).
    if (!stagedDatasetId && !datasetId) return;

    const key = stagedDatasetId
      ? colCacheKey(stagedDatasetId, filter.column)
      : `dhis2colvals:ds:${datasetId}:${filter.column}`;
    const cached = readCache(key);
    if (cached) {
      setRawOptions(cached);
      fetchedRef.current = true;
      return;
    }

    // Prefer the staged-dataset endpoint; fall back to a dataset-level DISTINCT
    // query for restored/static datasets that have no staged dataset linked.
    const endpoint = stagedDatasetId
      ? `/api/v1/dhis2/staged-datasets/${stagedDatasetId}/column-values?column=${encodeURIComponent(filter.column)}`
      : `/api/v1/dhis2/staged-datasets/dataset-column-values?dataset_id=${datasetId}&column=${encodeURIComponent(filter.column)}`;

    fetchedRef.current = true;
    setLoading(true);
    SupersetClient.get({ endpoint })
      .then(resp => {
        const vals: string[] = resp.json?.result || [];
        setRawOptions(vals);
        writeCache(key, vals);
      })
      .catch(() => {
        // User can still type values if fetch fails
      })
      .finally(() => setLoading(false));
  }, [filter.column, stagedDatasetId, datasetId]);

  // Build Ant Design Select options. For period columns we offer BOTH relative
  // periods (grouped, e.g. "Last 12 months") and the fixed period codes present
  // in the data. A relative option is stored as its `REL::` token and expanded
  // at query time, so the chart re-resolves it against the calendar on every run.
  const fixedPeriodOptions = rawOptions.map(v => ({
    value: v,
    label: isPeriod ? periodSelectLabel(v) : v,
    // Keep the raw code searchable even when the label differs
    title: v,
  }));

  // Group fixed periods by the kind of period they are (Monthly,
  // Quarterly, Yearly, …). Users think about filters that way; a flat
  // list of mixed grains forces them to read every row to find the one
  // bucket they want.
  const fixedPeriodGroups = (() => {
    if (!isPeriod) return [];
    const bucketed = new Map<DHIS2PeriodType, typeof fixedPeriodOptions>();
    rawOptions.forEach(raw => {
      const type = detectPeriodType(raw);
      const option = {
        value: raw,
        label: periodSelectLabel(raw),
        title: raw,
      };
      const existing = bucketed.get(type) || [];
      existing.push(option);
      bucketed.set(type, existing);
    });
    return PERIOD_TYPE_ORDER.filter(type => bucketed.has(type)).map(type => ({
      label: t(periodTypeLabel(type)),
      title: periodTypeLabel(type),
      options: bucketed.get(type)!,
    }));
  })();

  // Typed loosely because period columns use grouped options ({ label, options })
  // while other columns use flat options ({ value, label }) — Ant's Select accepts
  // both, but the inferred union confuses the prop's type.
  const options: any[] = isPeriod
    ? [
        ...getVisibleRelativeGroups(rawOptions).map(group => ({
          label: t(group.label),
          title: group.label,
          options: group.tokens.map(({ token, label }) => ({
            value: `${RELATIVE_PERIOD_PREFIX}${token}`,
            label: t(label),
            title: label,
          })),
        })),
        // Fixed codes split per period type instead of lumped into one
        // "Fixed periods" group.
        ...fixedPeriodGroups,
      ]
    : fixedPeriodOptions;

  // Store relative tokens verbatim — buildQuery expands them against the
  // calendar on every query. Expanding here instead would freeze the codes as
  // of the moment the chart was saved.
  const handleValuesChange = (selected: string[]) => {
    if (!isPeriod) {
      onValuesChange(selected);
      return;
    }
    const relativeLabels = selected
      .map(value => relativeTokenOf(value))
      .filter((token): token is string => Boolean(token))
      .map(relativeTokenLabel)
      .filter(Boolean);
    // Remember the relative label (display-only) so charts can show
    // "Last 4 quarters" rather than a list of concrete codes.
    onValuesChange(
      selected,
      relativeLabels.length ? relativeLabels.join(', ') : undefined,
    );
  };

  // Selected chips: a relative token reads "Last quarter", a code "January 2025".
  const periodValueLabel = (value: string): string => {
    const token = relativeTokenOf(value);
    return token ? relativeTokenLabel(token) || token : periodSelectLabel(value);
  };

  const dhis2Kind = detectDHIS2Kind(columnMeta?.extra);
  const displayLabel =
    columnMeta?.verbose_name || columnMeta?.column_name || filter.column;

  const valueInput = (() => {
    if (isValueless) {
      return (
        <span style={{ fontSize: 12, color: '#999', padding: '4px 0' }}>
          {t('No value needed for this operator.')}
        </span>
      );
    }
    if (isScalar) {
      // Prefer the preloaded value dropdown when we have fetched values;
      // fall back to a plain Input for numeric/LIKE where free-typing is
      // the expected UX.
      const scalarValue = Array.isArray(filter.values) ? filter.values[0] ?? '' : '';
      if (op === 'LIKE' || op === 'NOT LIKE' || isNumericOp) {
        return (
          <Input
            type={isNumericOp ? 'number' : 'text'}
            value={scalarValue}
            placeholder={
              isNumericOp
                ? t('Enter a number')
                : t('Enter a pattern (use % as wildcard)')
            }
            onChange={e => onValuesChange(e.target.value ? [e.target.value] : [])}
          />
        );
      }
      // == / != → single Select from preloaded values
      return (
        <Select
          allowClear
          showSearch
          style={{ width: '100%' }}
          placeholder={loading ? t('Loading values…') : t('Pick a value')}
          value={scalarValue || undefined}
          onChange={v => onValuesChange(v ? [String(v)] : [])}
          options={fixedPeriodOptions}
          filterOption={(input, option) =>
            String(option?.label || '')
              .toLowerCase()
              .includes(input.toLowerCase()) ||
            String(option?.value || '')
              .toLowerCase()
              .includes(input.toLowerCase())
          }
        />
      );
    }
    // IN / NOT IN → multi-select with preloaded + relative period groups
    return (
      <Select
        mode="multiple"
        allowClear
        showSearch
        style={{ width: '100%' }}
        placeholder={
          loading ? t('Loading values…') : t('Select values to filter by')
        }
        value={filter.values}
        onChange={handleValuesChange}
        options={options}
        filterOption={(input, option) => {
          const q = input.toLowerCase();
          return (
            String(option?.value || '')
              .toLowerCase()
              .includes(q) ||
            String(option?.label || '')
              .toLowerCase()
              .includes(q)
          );
        }}
        tagRender={
          isPeriod
            ? ({ value: v, closable, onClose }) => (
                <span
                  className="ant-select-selection-item"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    marginRight: 4,
                  }}
                >
                  {periodValueLabel(String(v))}
                  {closable && (
                    <CloseOutlined
                      style={{ fontSize: 10, cursor: 'pointer' }}
                      onClick={onClose}
                    />
                  )}
                </span>
              )
            : undefined
        }
        notFoundContent={
          loading ? null : (
            <span style={{ fontSize: 12, color: '#aaa' }}>
              {stagedDatasetId || datasetId
                ? t('No values found')
                : t('No staged dataset linked')}
            </span>
          )
        }
      />
    );
  })();

  return (
    <FilterRow>
      <FilterRowHeader>
        <ColumnLabel style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          {dhis2Kind && <DHIS2ColumnTag kind={dhis2Kind} />}
          {displayLabel}
        </ColumnLabel>
        <Select
          size="small"
          style={{ width: 110 }}
          value={op}
          onChange={(nextOp: DHIS2FilterOp) => {
            onOpChange?.(nextOp);
            const nextFamily = VALUELESS_OPS.has(nextOp)
              ? 'none'
              : SCALAR_OPS.has(nextOp)
                ? 'scalar'
                : 'multi';
            const currentFamily = isValueless
              ? 'none'
              : isScalar
                ? 'scalar'
                : 'multi';
            if (nextFamily !== currentFamily) {
              onValuesChange([]);
            }
          }}
          options={OPERATOR_CHOICES}
        />
        <Tooltip title={t('Remove filter')}>
          <Button
            type="text"
            size="small"
            icon={<CloseOutlined />}
            onClick={onRemove}
          />
        </Tooltip>
      </FilterRowHeader>
      <Spin spinning={loading} size="small">
        {valueInput}
      </Spin>
    </FilterRow>
  );
};

// ---------------------------------------------------------------------------
// Sub-component: column picker for adding a new filter
// ---------------------------------------------------------------------------

interface ColumnPickerProps {
  columns: DatasourceColumn[];
  existingColumns: Set<string>;
  onSelect: (column: string) => void;
  onCancel: () => void;
  /** Column names currently active as dimensions on the chart. */
  selectedDimensions?: string[];
}

const ColumnPicker: React.FC<ColumnPickerProps> = ({
  columns,
  existingColumns,
  onSelect,
  onCancel,
  selectedDimensions,
}) => {
  // G11 — the shared chartCapability eligibility helper is the single
  // source of truth for which columns can act as a dimension. We import
  // lazily to keep the dependency direction one-way (control → capability).
  // eslint-disable-next-line @typescript-eslint/no-require-imports, global-require
  const { isDimensionOption } = require('src/dhis2/chartCapability') as {
    isDimensionOption: (column: {
      extra?: unknown;
      type?: string;
    }) => boolean;
  };
  const available = columns.filter(
    c =>
      c.column_name &&
      !existingColumns.has(c.column_name) &&
      isDimensionOption({
        extra: c.extra,
        type: (c as unknown as { type?: string }).type,
      }),
  );
  // Sort: columns the user has already placed as dimensions on this
  // chart (groupby / x_axis / columns) come first — filtering them is
  // the most common follow-up action. Everything else follows in the
  // column's natural order.
  const selectedSet = new Set(selectedDimensions || []);
  const availableSorted = [...available].sort((a, b) => {
    const aPinned = selectedSet.has(a.column_name) ? 0 : 1;
    const bPinned = selectedSet.has(b.column_name) ? 0 : 1;
    return aPinned - bPinned;
  });
  return (
    <FilterRow>
      <FilterRowHeader>
        <ColumnLabel>{t('Select a column to filter')}</ColumnLabel>
        <Button
          type="text"
          size="small"
          icon={<CloseOutlined />}
          onClick={onCancel}
        />
      </FilterRowHeader>
      <Select
        autoFocus
        showSearch
        style={{ width: '100%' }}
        placeholder={t('Choose column…')}
        options={availableSorted.map(c => ({
          label: c.verbose_name || c.column_name,
          value: c.column_name,
          extra: c.extra,
          pinned: selectedSet.has(c.column_name),
        }))}
        onSelect={(val: string) => onSelect(val)}
        filterOption={(input, option) =>
          String(option?.label || '')
            .toLowerCase()
            .includes(input.toLowerCase())
        }
        optionRender={option => {
          const kind = detectDHIS2Kind(
            (option.data as { extra?: unknown }).extra,
          );
          const pinned = Boolean(
            (option.data as { pinned?: boolean }).pinned,
          );
          return (
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {kind && <DHIS2ColumnTag kind={kind} />}
              {option.label}
              {pinned && (
                <span
                  style={{
                    marginLeft: 'auto',
                    fontSize: 10,
                    padding: '0 6px',
                    borderRadius: 4,
                    background: '#E6F7FF',
                    color: '#1890FF',
                  }}
                >
                  {t('in use')}
                </span>
              )}
            </span>
          );
        }}
        notFoundContent={
          <span style={{ fontSize: 12, color: '#aaa' }}>
            {t('All columns already filtered')}
          </span>
        }
      />
    </FilterRow>
  );
};

// ---------------------------------------------------------------------------
// Main control
// ---------------------------------------------------------------------------

const DHIS2ColumnFilterControl: React.FC<Props> = ({
  value,
  onChange,
  datasource,
  selectedDimensions,
}) => {
  const [addingFilter, setAddingFilter] = useState(false);

  const safeValue: DHIS2ColumnFilter[] = Array.isArray(value) ? value : [];
  const stagedDatasetId = getStagedDatasetId(datasource);
  const datasetId = datasource?.id ?? null;
  const columns: DatasourceColumn[] = Array.isArray(datasource?.columns)
    ? (datasource.columns as DatasourceColumn[])
    : [];

  // Pre-build a lookup of column name → isPeriod flag
  const periodColumnSet = new Set(
    columns.filter(isPeriodColumn).map(c => c.column_name),
  );

  const existingColumns = new Set(safeValue.map(f => f.column));

  const handleAddColumn = useCallback(
    (column: string) => {
      setAddingFilter(false);
      onChange([...safeValue, { column, values: [] }]);
    },
    [safeValue, onChange],
  );

  const handleValuesChange = useCallback(
    (idx: number, values: string[], relativeLabel?: string) => {
      const updated = safeValue.map((f, i) =>
        i === idx ? { ...f, values, relativeLabel } : f,
      );
      onChange(updated);
    },
    [safeValue, onChange],
  );

  const handleRemove = useCallback(
    (idx: number) => {
      onChange(safeValue.filter((_, i) => i !== idx));
    },
    [safeValue, onChange],
  );

  const columnByName = React.useMemo(
    () =>
      Object.fromEntries(columns.map(c => [c.column_name, c])) as Record<
        string,
        DatasourceColumn
      >,
    [columns],
  );

  return (
    <Root>
      {safeValue.map((filter, idx) => (
        <FilterEntry
          // eslint-disable-next-line react/no-array-index-key
          key={`${filter.column}-${idx}`}
          filter={filter}
          stagedDatasetId={stagedDatasetId}
          datasetId={datasetId}
          isPeriod={periodColumnSet.has(filter.column)}
          onValuesChange={(values, relativeLabel) =>
            handleValuesChange(idx, values, relativeLabel)
          }
          onRemove={() => handleRemove(idx)}
          columnMeta={columnByName[filter.column]}
        />
      ))}

      {addingFilter ? (
        <ColumnPicker
          columns={columns}
          existingColumns={existingColumns}
          onSelect={handleAddColumn}
          onCancel={() => setAddingFilter(false)}
          selectedDimensions={selectedDimensions}
        />
      ) : (
        <AddButton
          type="dashed"
          icon={<PlusOutlined />}
          onClick={() => setAddingFilter(true)}
          disabled={columns.length === 0}
        >
          {t('Add Column Filter')}
        </AddButton>
      )}

      {safeValue.length === 0 && !addingFilter && (
        <EmptyHint>{t('No filters applied — all data shown')}</EmptyHint>
      )}
    </Root>
  );
};

export default DHIS2ColumnFilterControl;
