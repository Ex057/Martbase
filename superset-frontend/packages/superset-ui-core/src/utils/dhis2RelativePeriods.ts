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
 * Relative-period support for the DHIS2 column filter.
 *
 * A relative period (e.g. "Last 12 months", "This year") maps to a date WINDOW,
 * and resolves to every period code that OVERLAPS that window — regardless of
 * the code's own granularity. So "This year" over monthly data selects that
 * year's months, "Last quarter" over monthly data selects the previous
 * quarter's three months, and "Last 5 years" over yearly data selects the five
 * year codes.
 *
 * There are two ways to anchor the window:
 *
 *   - {@link expandRelativePeriod} anchors on the most recent period PRESENT IN
 *     THE DATA and picks from the codes the data actually has. It never selects
 *     an empty period, which makes it right for previews.
 *   - {@link expandRelativeTokenByCalendar} anchors on TODAY and generates the
 *     codes itself. This is what queries use: the token is stored in the chart
 *     and re-resolved on every query, so a chart follows the data as it syncs
 *     instead of freezing the codes that existed when it was saved.
 *
 * Periods are compared in "month units": ym = year * 12 + (monthIndex 0-11).
 */

export type PeriodGranularity = 'month' | 'quarter' | 'year';

/** Prefix distinguishing a relative token from a concrete period code in the Select. */
export const RELATIVE_PERIOD_PREFIX = 'REL::';

export interface PeriodRange {
  granularity: PeriodGranularity;
  /** First month covered, in ym units (year * 12 + monthIndex). */
  startYM: number;
  /** Last month covered, in ym units (inclusive). */
  endYM: number;
}

/**
 * Convert a DHIS2 period code to the month-range it spans, or undefined for
 * codes we don't handle (daily, weekly, six-monthly…).
 */
export function periodToRange(code: string): PeriodRange | undefined {
  const value = String(code || '').trim();
  // Yearly: yyyy (e.g. 2024)
  if (/^\d{4}$/.test(value)) {
    const year = Number(value);
    return { granularity: 'year', startYM: year * 12, endYM: year * 12 + 11 };
  }
  // Monthly: yyyyMM (e.g. 202401)
  if (/^\d{6}$/.test(value)) {
    const year = Number(value.slice(0, 4));
    const month = Number(value.slice(4, 6));
    if (month >= 1 && month <= 12) {
      const ym = year * 12 + (month - 1);
      return { granularity: 'month', startYM: ym, endYM: ym };
    }
    return undefined;
  }
  // Quarterly: yyyyQn (e.g. 2024Q1)
  const quarter = value.match(/^(\d{4})Q([1-4])$/);
  if (quarter) {
    const year = Number(quarter[1]);
    const startMonth = (Number(quarter[2]) - 1) * 3;
    const start = year * 12 + startMonth;
    return { granularity: 'quarter', startYM: start, endYM: start + 2 };
  }
  return undefined;
}

/** The granularity + a sortable order for a period code (order = start month). */
export function classifyPeriodCode(
  code: string,
): { granularity: PeriodGranularity; order: number } | undefined {
  const range = periodToRange(code);
  return range
    ? { granularity: range.granularity, order: range.startYM }
    : undefined;
}

/** The set of granularities that appear among the given concrete period codes. */
export function availableGranularities(
  codes: string[],
): Set<PeriodGranularity> {
  const result = new Set<PeriodGranularity>();
  codes.forEach(code => {
    const info = classifyPeriodCode(code);
    if (info) result.add(info.granularity);
  });
  return result;
}

// Each token maps the anchor month (ym of the most recent period) to an
// inclusive [start, end] month window.
const quarterStartOf = (ym: number): number => {
  const year = Math.floor(ym / 12);
  const month = ym % 12;
  return year * 12 + Math.floor(month / 3) * 3;
};
const yearStartOf = (ym: number): number => Math.floor(ym / 12) * 12;

const RELATIVE_TOKEN_WINDOWS: Record<
  string,
  (anchorEndYM: number) => [number, number]
> = {
  THIS_MONTH: e => [e, e],
  LAST_MONTH: e => [e - 1, e - 1],
  LAST_3_MONTHS: e => [e - 2, e],
  LAST_6_MONTHS: e => [e - 5, e],
  LAST_12_MONTHS: e => [e - 11, e],
  THIS_QUARTER: e => [quarterStartOf(e), quarterStartOf(e) + 2],
  LAST_QUARTER: e => [quarterStartOf(e) - 3, quarterStartOf(e) - 1],
  LAST_4_QUARTERS: e => [quarterStartOf(e) - 9, quarterStartOf(e) + 2],
  THIS_YEAR: e => [yearStartOf(e), yearStartOf(e) + 11],
  LAST_YEAR: e => [yearStartOf(e) - 12, yearStartOf(e) - 1],
  LAST_5_YEARS: e => [yearStartOf(e) - 48, yearStartOf(e) + 11],
};

/** Relative-period options grouped by granularity, for the Select dropdown. */
export const RELATIVE_PERIOD_GROUPS: Array<{
  granularity: PeriodGranularity;
  label: string;
  tokens: Array<{ token: string; label: string }>;
}> = [
  {
    granularity: 'month',
    label: 'Relative · Monthly',
    tokens: [
      { token: 'THIS_MONTH', label: 'This month' },
      { token: 'LAST_MONTH', label: 'Last month' },
      { token: 'LAST_3_MONTHS', label: 'Last 3 months' },
      { token: 'LAST_6_MONTHS', label: 'Last 6 months' },
      { token: 'LAST_12_MONTHS', label: 'Last 12 months' },
    ],
  },
  {
    granularity: 'quarter',
    label: 'Relative · Quarterly',
    tokens: [
      { token: 'THIS_QUARTER', label: 'This quarter' },
      { token: 'LAST_QUARTER', label: 'Last quarter' },
      { token: 'LAST_4_QUARTERS', label: 'Last 4 quarters' },
    ],
  },
  {
    granularity: 'year',
    label: 'Relative · Yearly',
    tokens: [
      { token: 'THIS_YEAR', label: 'This year' },
      { token: 'LAST_YEAR', label: 'Last year' },
      { token: 'LAST_5_YEARS', label: 'Last 5 years' },
    ],
  },
];

const RELATIVE_TOKEN_LABELS: Record<string, string> = {};
RELATIVE_PERIOD_GROUPS.forEach(group =>
  group.tokens.forEach(({ token, label }) => {
    RELATIVE_TOKEN_LABELS[token] = label;
  }),
);

/**
 * Convert a raw token name into a Title-Case label with spaces as the
 * last-resort fallback: e.g. "QUARTERS_LAST_YEAR" → "Quarters last year",
 * "LAST_3_MONTHS" → "Last 3 months". Keeps numbers intact. Only kicks in
 * when the token isn't in `RELATIVE_TOKEN_LABELS`, so authored labels
 * ("Last quarter" etc.) still win.
 */
function humanizeRelativeToken(token: string): string {
  if (!token) return '';
  const lower = token.toLowerCase().replace(/_/g, ' ').trim();
  if (!lower) return '';
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

/** The human label for a relative token, e.g. "Last 4 quarters". */
export function relativeTokenLabel(token: string): string {
  return RELATIVE_TOKEN_LABELS[token] || humanizeRelativeToken(token);
}

/**
 * Which relative-period groups to offer for the given data. Coarser granularities
 * roll up from finer ones, so monthly data unlocks month + quarter + year, and
 * quarterly data unlocks quarter + year.
 */
export function getVisibleRelativeGroups(
  codes: string[],
): typeof RELATIVE_PERIOD_GROUPS {
  const grans = availableGranularities(codes);
  const hasMonth = grans.has('month');
  const hasQuarter = grans.has('quarter');
  const hasYear = grans.has('year');
  return RELATIVE_PERIOD_GROUPS.filter(group => {
    if (group.granularity === 'month') return hasMonth;
    if (group.granularity === 'quarter') return hasMonth || hasQuarter;
    return hasMonth || hasQuarter || hasYear; // year
  });
}

/**
 * Expand a relative token into the concrete period codes it selects, drawn from
 * the codes present in the data (most-recent-first). Any code whose month-range
 * overlaps the token's window is included, so tokens resolve across
 * granularities (e.g. a "This year" token selects that year's monthly codes).
 */
export function expandRelativePeriod(
  token: string,
  availableCodes: string[],
): string[] {
  const window = RELATIVE_TOKEN_WINDOWS[token];
  if (!window) return [];
  const ranges = availableCodes
    .map(code => ({ code, range: periodToRange(code) }))
    .filter(
      (entry): entry is { code: string; range: PeriodRange } =>
        entry.range !== undefined,
    );
  if (!ranges.length) return [];
  const anchorEndYM = Math.max(...ranges.map(entry => entry.range.endYM));
  const [windowStart, windowEnd] = window(anchorEndYM);
  return ranges
    .filter(
      entry =>
        entry.range.endYM >= windowStart && entry.range.startYM <= windowEnd,
    )
    .sort((a, b) => b.range.startYM - a.range.startYM)
    .map(entry => entry.code);
}

/** True when a stored filter value is a relative token rather than a period code. */
export function isRelativeValue(value: string): boolean {
  return String(value || '').startsWith(RELATIVE_PERIOD_PREFIX);
}

/** The bare token behind a `REL::`-prefixed value, or undefined for period codes. */
export function relativeTokenOf(value: string): string | undefined {
  const raw = String(value || '');
  return raw.startsWith(RELATIVE_PERIOD_PREFIX)
    ? raw.slice(RELATIVE_PERIOD_PREFIX.length)
    : undefined;
}

const monthCode = (ym: number): string =>
  `${Math.floor(ym / 12)}${String((ym % 12) + 1).padStart(2, '0')}`;
const quarterCode = (ym: number): string =>
  `${Math.floor(ym / 12)}Q${Math.floor((ym % 12) / 3) + 1}`;
const yearCode = (ym: number): string => String(Math.floor(ym / 12));

/**
 * Windows for the CALENDAR anchor, where the anchor month `e` is the current,
 * in-progress month rather than the newest month that has data.
 *
 * These are NOT the same as RELATIVE_TOKEN_WINDOWS. Under a data anchor,
 * "last 12 months" naturally ends on the newest month with data, so the window
 * is [e-11, e]. Under a calendar anchor, `e` has barely started, and DHIS2
 * defines LAST_N as the last N *completed* periods — so the window ends at e-1
 * and reaches back N. THIS_* tokens still include the current period.
 *
 * This table deliberately mirrors `_expand_relative_period` in
 * superset/dhis2/sync_service.py. If the two disagree, a chart asks for periods
 * the sync never fetches (and skips ones it did), which is exactly the drift
 * this feature exists to eliminate.
 */
const CALENDAR_TOKEN_WINDOWS: Record<
  string,
  (anchorYM: number) => [number, number]
> = {
  THIS_MONTH: e => [e, e],
  LAST_MONTH: e => [e - 1, e - 1],
  LAST_3_MONTHS: e => [e - 3, e - 1],
  LAST_6_MONTHS: e => [e - 6, e - 1],
  LAST_12_MONTHS: e => [e - 12, e - 1],
  THIS_QUARTER: e => [quarterStartOf(e), quarterStartOf(e) + 2],
  LAST_QUARTER: e => [quarterStartOf(e) - 3, quarterStartOf(e) - 1],
  LAST_4_QUARTERS: e => [quarterStartOf(e) - 12, quarterStartOf(e) - 1],
  THIS_YEAR: e => [yearStartOf(e), yearStartOf(e) + 11],
  LAST_YEAR: e => [yearStartOf(e) - 12, yearStartOf(e) - 1],
  LAST_5_YEARS: e => [yearStartOf(e) - 60, yearStartOf(e) - 1],
  LAST_10_YEARS: e => [yearStartOf(e) - 120, yearStartOf(e) - 1],
  MONTHS_THIS_YEAR: e => [yearStartOf(e), e],
  MONTHS_LAST_YEAR: e => [yearStartOf(e) - 12, yearStartOf(e) - 1],
  QUARTERS_THIS_YEAR: e => [yearStartOf(e), e],
  QUARTERS_LAST_YEAR: e => [yearStartOf(e) - 12, yearStartOf(e) - 1],
};

const formatMonthCode = (year: number, month: number): string =>
  `${year}${String(month).padStart(2, '0')}`;

const shiftCalendarMonth = (date: Date, delta: number): [number, number] => {
  const shifted = new Date(date.getFullYear(), date.getMonth() + delta, 1);
  return [shifted.getFullYear(), shifted.getMonth() + 1];
};

const isoWeekCode = (date: Date): string => {
  const isoDate = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
  );
  isoDate.setUTCDate(isoDate.getUTCDate() + 4 - (isoDate.getUTCDay() || 7));
  const isoYear = isoDate.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const week = Math.ceil(
    ((isoDate.getTime() - yearStart.getTime()) / 86400000 + 1) / 7,
  );
  return `${isoYear}W${week}`;
};

function expandExactRelativeToken(token: string, today: Date): string[] {
  const year = today.getFullYear();
  const month = today.getMonth() + 1;
  const isoWeek = Number(isoWeekCode(today).split('W')[1]);
  const dateCode = (date: Date) =>
    `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
  const days = token.match(/^LAST_(\d+)_DAYS$/);
  if (token === 'TODAY') return [dateCode(today)];
  if (token === 'YESTERDAY') {
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    return [dateCode(yesterday)];
  }
  if (days) {
    const count = Number(days[1]);
    return Array.from({ length: count }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - count + index);
      return dateCode(date);
    });
  }

  if (token === 'THIS_WEEK' || token === 'LAST_WEEK') {
    const date = new Date(today);
    if (token === 'LAST_WEEK') date.setDate(date.getDate() - 7);
    return [isoWeekCode(date)];
  }
  const weeks = token.match(/^LAST_(\d+)_WEEKS$/);
  if (weeks) {
    const count = Number(weeks[1]);
    return Array.from({ length: count }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - 7 * (count - index));
      return isoWeekCode(date);
    });
  }
  if (token === 'WEEKS_THIS_YEAR' || token === 'WEEKS_LAST_YEAR') {
    const targetYear = token.endsWith('LAST_YEAR') ? year - 1 : year;
    const count = token.endsWith('LAST_YEAR') ? 52 : isoWeek;
    return Array.from(
      { length: count },
      (_, index) => `${targetYear}W${index + 1}`,
    );
  }

  if (token === 'THIS_BIWEEK' || token === 'LAST_BIWEEK') {
    const date = new Date(today);
    if (token === 'LAST_BIWEEK') date.setDate(date.getDate() - 14);
    const [isoYear, week] = isoWeekCode(date).split('W');
    return [`${isoYear}BiW${Math.max(1, Math.ceil(Number(week) / 2))}`];
  }
  const biweeks = token.match(/^LAST_(\d+)_BIWEEKS$/);
  if (biweeks) {
    const count = Number(biweeks[1]);
    return Array.from({ length: count }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - 14 * (count - index));
      const [isoYear, week] = isoWeekCode(date).split('W');
      return `${isoYear}BiW${Math.max(1, Math.ceil(Number(week) / 2))}`;
    });
  }
  if (token === 'BIWEEKS_THIS_YEAR' || token === 'BIWEEKS_LAST_YEAR') {
    const targetYear = token.endsWith('LAST_YEAR') ? year - 1 : year;
    const count = token.endsWith('LAST_YEAR') ? 26 : Math.ceil(isoWeek / 2);
    return Array.from(
      { length: count },
      (_, index) => `${targetYear}BiW${index + 1}`,
    );
  }

  if (token === 'THIS_BIMONTH' || token === 'LAST_BIMONTH') {
    const [targetYear, targetMonth] = shiftCalendarMonth(
      today,
      token === 'LAST_BIMONTH' ? -2 : 0,
    );
    const startMonth = targetMonth % 2 === 0 ? targetMonth - 1 : targetMonth;
    return [`${formatMonthCode(targetYear, startMonth)}B`];
  }
  if (token === 'LAST_6_BIMONTHS') {
    return Array.from({ length: 6 }, (_, index) => {
      const [targetYear, targetMonth] = shiftCalendarMonth(
        today,
        -2 * (6 - index),
      );
      const startMonth = targetMonth % 2 === 0 ? targetMonth - 1 : targetMonth;
      return `${formatMonthCode(targetYear, startMonth)}B`;
    });
  }

  if (token === 'THIS_SIX_MONTH' || token === 'LAST_SIX_MONTH') {
    let targetYear = year;
    let targetMonth = month;
    if (token === 'LAST_SIX_MONTH') {
      targetMonth = month <= 6 ? 7 : 1;
      if (month <= 6) targetYear -= 1;
    }
    return [`${targetYear}S${targetMonth <= 6 ? 1 : 2}`];
  }
  if (token === 'LAST_2_SIXMONTHS') {
    const lastHalf = month <= 6 ? 2 : 1;
    const lastYear = month <= 6 ? year - 1 : year;
    const priorHalf = lastHalf === 1 ? 2 : 1;
    const priorYear = priorHalf === 2 ? lastYear - 1 : lastYear;
    return [`${priorYear}S${priorHalf}`, `${lastYear}S${lastHalf}`];
  }
  if (token === 'SIXMONTHS_THIS_YEAR' || token === 'SIXMONTHS_LAST_YEAR') {
    const targetYear = token.endsWith('LAST_YEAR') ? year - 1 : year;
    const count = token.endsWith('LAST_YEAR') ? 2 : month <= 6 ? 1 : 2;
    return Array.from(
      { length: count },
      (_, index) => `${targetYear}S${index + 1}`,
    );
  }

  if (token === 'BIMONTHS_THIS_YEAR' || token === 'BIMONTHS_LAST_YEAR') {
    const targetYear = token.endsWith('LAST_YEAR') ? year - 1 : year;
    const count = token.endsWith('LAST_YEAR') ? 6 : Math.ceil(month / 2);
    return Array.from(
      { length: count },
      (_, index) => `${formatMonthCode(targetYear, index * 2 + 1)}B`,
    );
  }

  const financialYears = token.match(/^LAST_(\d+)_FINANCIAL_YEARS$/);
  if (
    token === 'THIS_FINANCIAL_YEAR' ||
    token === 'LAST_FINANCIAL_YEAR' ||
    financialYears
  ) {
    const currentStartYear = month < 4 ? year - 1 : year;
    if (token === 'THIS_FINANCIAL_YEAR') {
      return [
        `${currentStartYear}April`,
        `${month < 7 ? year - 1 : year}July`,
        `${month < 10 ? year - 1 : year}Oct`,
      ];
    }
    const count = financialYears ? Number(financialYears[1]) : 1;
    return Array.from(
      { length: count },
      (_, index) => currentStartYear - count + index,
    ).flatMap(periodYear => [
      `${periodYear}April`,
      `${periodYear}July`,
      `${periodYear}Oct`,
    ]);
  }
  return [];
}

/**
 * Expand a relative token into the period codes it selects, anchored on `today`
 * rather than on the data.
 *
 * Emits a code at every granularity the window overlaps — months, quarters and
 * years — because the caller (a query builder) cannot see which granularity the
 * period column actually uses. Codes the column doesn't contain simply fail to
 * match the resulting `IN` list, so over-generating is safe. The overlap rule is
 * the same one {@link expandRelativePeriod} applies.
 */
export function expandRelativeTokenByCalendar(
  token: string,
  today: Date = new Date(),
): string[] {
  const window = CALENDAR_TOKEN_WINDOWS[token];
  if (!window) return expandExactRelativeToken(token, today);
  const anchorYM = today.getFullYear() * 12 + today.getMonth();
  const [windowStart, windowEnd] = window(anchorYM);
  if (windowEnd < windowStart) return [];

  const codes: string[] = [];
  for (let ym = windowStart; ym <= windowEnd; ym += 1) {
    codes.push(monthCode(ym));
  }
  for (let ym = quarterStartOf(windowStart); ym <= windowEnd; ym += 3) {
    codes.push(quarterCode(ym));
  }
  for (let ym = yearStartOf(windowStart); ym <= windowEnd; ym += 12) {
    codes.push(yearCode(ym));
  }
  return codes;
}

/**
 * Resolve stored filter values into the concrete period codes to query with:
 * relative tokens expand against `today`, plain codes pass through. Order is
 * preserved and duplicates are dropped.
 */
export function resolveFilterValues(
  values: string[],
  today: Date = new Date(),
): string[] {
  const resolved: string[] = [];
  (values || []).forEach(value => {
    const token = relativeTokenOf(value);
    if (token) {
      resolved.push(...expandRelativeTokenByCalendar(token, today));
    } else if (value) {
      resolved.push(value);
    }
  });
  return Array.from(new Set(resolved));
}

export const isMonthlyPeriod = (value: string) =>
  /^\d{4}(0[1-9]|1[0-2])$/.test(value);

export const NO_MONTHLY_PERIOD = '__DHIS2_NO_MONTHLY_PERIOD__';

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

/** One entry stored by the control. `op` defaults to IN when omitted. */
export interface DHIS2ColumnFilter {
  column: string;
  values: string[];
  relativeLabel?: string;
  op?: DHIS2FilterOp;
}

/**
 * Read the control's value from (camelCased or snake_case) formData and turn it
 * into query filter clauses, expanding relative period tokens. Returns [] when
 * the control is unset, so it is safe to spread unconditionally.
 */
/**
 * Operators that don't require a value payload (IS NULL / IS NOT NULL).
 * Everything else must come with at least one value to be emitted.
 */
const VALUELESS_OPS: ReadonlySet<DHIS2FilterOp> = new Set([
  'IS NULL',
  'IS NOT NULL',
]);
/** Operators that take exactly one value (scalar comparisons / patterns). */
const SCALAR_OPS: ReadonlySet<DHIS2FilterOp> = new Set([
  '==',
  '!=',
  '>',
  '>=',
  '<',
  '<=',
  'LIKE',
  'NOT LIKE',
]);

export function dhis2ColumnFilterClauses(
  formData: Record<string, any> | undefined,
): any[] {
  const raw = (formData?.dhis2ColumnFilters ??
    formData?.dhis2_column_filters) as DHIS2ColumnFilter[] | undefined;
  if (!Array.isArray(raw)) return [];

  return raw
    .filter(filter => {
      if (!filter?.column) return false;
      const op: DHIS2FilterOp = filter.op || 'IN';
      if (VALUELESS_OPS.has(op)) return true;
      return Array.isArray(filter.values) && filter.values.length > 0;
    })
    .map(filter => {
      const op: DHIS2FilterOp = filter.op || 'IN';
      if (VALUELESS_OPS.has(op)) {
        return { col: filter.column, op, val: null as unknown };
      }
      const values = resolveFilterValues(filter.values);
      if (SCALAR_OPS.has(op)) {
        // Scalar ops take the first value only; coerce to number for
        // numeric comparisons so the query layer binds the right type.
        const first = values[0];
        const numeric = /^(>|>=|<|<=)$/.test(op);
        const val =
          numeric && first != null && first !== ''
            ? Number(first)
            : first;
        return { col: filter.column, op, val };
      }
      // Default: IN / NOT IN
      return { col: filter.column, op, val: values };
    })
    .filter(clause => {
      if (VALUELESS_OPS.has(clause.op as DHIS2FilterOp)) return true;
      if (Array.isArray(clause.val)) return clause.val.length > 0;
      return clause.val != null && clause.val !== '';
    });
}
