import { buildQueryContext, QueryFormData } from '@superset-ui/core';

export default function buildQuery(formData: QueryFormData) {
  // DHIS2 — promote NONE metric aggregates to the column's natural
  // dhis2_default_agg so sum/avg/etc. is emitted instead of any().
  // User-chosen aggregates flow through unchanged.
  // eslint-disable-next-line @typescript-eslint/no-require-imports, global-require
  formData = require('src/dhis2/chartCapability').normalizeFormDataMetricAggregates(formData);
  // Expand REL:: relative-period tokens inside adhoc_filters so the
  // outgoing query carries concrete codes; the stored chart keeps the
  // tokens and follows the calendar across runs.
  // eslint-disable-next-line @typescript-eslint/no-require-imports, global-require
  formData = require('src/dhis2/chartCapability').expandRelativePeriodsInAdhocFilters(formData);
  const { metric, lat_col, lon_col, geometry_col, label_col, category_col, tooltip_cols = [] } = formData as Record<string, any>;

  const columns = [lat_col, lon_col, geometry_col, label_col, category_col, ...tooltip_cols]
    .filter(Boolean)
    .filter((v, i, a) => a.indexOf(v) === i); // deduplicate

  return buildQueryContext(formData, params => [
    {
      ...(params[0] as object),
      metrics: metric ? [metric] : [],
      columns,
      orderby: [],
      row_limit: (formData as any).row_limit ?? 50000,
    },
  ]);
}
