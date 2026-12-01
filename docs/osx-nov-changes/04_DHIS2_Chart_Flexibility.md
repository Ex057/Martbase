# DHIS2 chart flexibility — Bar and Pie

**Head:** `c30dfab84508c64d8aee38c44dab5c9e456f4cc3`
**Scope:** native `dhis2_bar` and `dhis2_pie`. Generic plugins unchanged.

See also: [`dhis2-chart-flexibility.md`](dhis2-chart-flexibility.md), which
describes the broader design intent that led to these implementations.

## DHIS2 Bar

### Registered key

`superset-frontend/src/visualizations/presets/MainPreset.js:210`

```js
new DHIS2ChartPlugin('bar').configure({ key: 'dhis2_bar' }).register(),
```

### Analyst workflow

1. Pick **Data items** (metrics) in the top picker.
2. Assign to **Categories (X)**, **Series** and **Panels** by drag or
   keyboard. The picker also exposes **Selected variables** as a virtual
   dimension.
3. Toggle orientation (horizontal/vertical) independently of categories.
4. Hit **Swap** to atomically exchange Categories ↔ Series — order, options
   and filters are preserved.
5. Filters remain independent of role placement.

### Required Bar layout — Selected variables on X

Example from directive §4.2:

| Selected metric | Jan 2026 | Feb 2026 |
| --- | --- | --- |
| Malaria tests performed | 120 | 100 |
| Malaria tests positive | 40 | 30 |

- **Metrics:** `Malaria tests performed`, `Malaria tests positive`.
- **X:** `Selected variables`.
- **Series:** none.
- **Period filter:** January 2026.
- **Expected:** two bars, 120 and 40.

Switching **Series → Period** yields two X-axis categories with two bars each.
Swapping (X ↔ Series) exchanges roles preserving the values.

### Implementation notes

- `DHIS2Charts/roles.ts`:
  - `selectedVariables` flag: `dhis2_category_mode !== 'dimension'`.
  - `isDimensionOption()` filters measure-columns out of the dimension picker (G11).
  - `rejectNonAdditiveAggregation()` blocks `SUM` on non-additive data (G07).
- `DHIS2Charts/buildQuery.ts`: resolves DHIS2 filters, region-series,
  monthly-only sentinel; one query for all additive items sharing grain.
- `DHIS2Charts/plotData.ts`: reshapes wide rows into one point per
  `metric_id × series_key`, preserving metric order, formatting and units.
- `DHIS2Charts/layout.test.ts`: unit tests for X/Series swap, Selected
  variables mode, validation banner emission.

### Validation outcomes per selection

Per directive §4.2 each selection resolves to one of:

| Outcome | Where surfaced |
| --- | --- |
| applied | Rendered in chart |
| applied in separate panel | Panel grid with per-panel scope |
| unavailable at the selected grain | Listed in validation banner above chart |
| requires a different layout | Validation banner with suggested swap |

## DHIS2 Pie

### Registered key

`MainPreset.js:211`

```js
new DHIS2ChartPlugin('pie').configure({ key: 'dhis2_pie' }).register(),
```

### Slice modes

Form-data key: `dhis2_slice_mode`.

| Mode | Behavior |
| --- | --- |
| `auto` | Attempt component-set composition if author-confirmed relationship exists; fall back to one pie per measure when ambiguous. |
| `selectedVariables` | Use selected measure names as slices. Denominator = sum of valid components in scope. |
| `dimension` | Use an eligible categorical breakdown of one measure as slices. |

### Safe composition rules

- One denominator per pie.
- Rejects **total + subset** unless the author has explicitly confirmed the
  relationship (`DHIS2Charts/roles.ts:95-114`).
- Keeps true zero as zero; a required missing component blocks the pie unless
  the dataset defines zero-filling.
- Mixed units, overlapping populations and unknown relationships produce the
  validation banner.

### Example — Facility vs community deliveries

- Measures: `Facility deliveries` (72) + `Community deliveries` (28), both
  configured as mutually exclusive components.
- Result: one pie, 72 % / 28 %, denominator = 100. Labels from measure display
  names.

### Generic adapters

The generic `pie` plugin retains its single-metric contribution contract for
saved-chart compatibility. Switching from `dhis2_pie` to `pie` drops the
component-set confirmation; switching back restores it via saved form data.

## Plotted CSV

`DHIS2Charts/plotData.ts` emits:

| Column | Content |
| --- | --- |
| `metric_id` | Stable measure identifier |
| `metric_label` | Display label |
| `category` | Resolved category label (or `null` for Auto Pie denominator row) |
| `series` | Resolved series label |
| `panel` | Panel label when present |
| `value` | Plotted value (undefined → empty) |
| `share` | For Pie — mark share of the denominator |
| `<physical dims>` | Raw dimension columns for cross-filter identity |

## Cross-filter contract

- A Bar or Pie mark emits its complete physical dimension tuple including
  panel fields and null dimension values.
- Selecting the same tuple again or clicking **Clear chart filter** clears
  the chart filter.
- A metric name alone has no column, so no filter.
