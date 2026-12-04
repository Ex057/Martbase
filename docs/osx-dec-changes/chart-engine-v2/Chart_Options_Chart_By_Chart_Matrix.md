# Chart Options × Chart Family matrix (OA-02)

**Generated:** 2026-12-04T09:27:36.531Z
**HEAD:** `0460208245e94923f6dbdb38e4b85980ec4bac04`
**Source inventory:** `coverage/chart-option-coverage.json`
**Chart families:** 40
**Shared keys:** 68

Cells:
- `WIRED` — this chart's transformProps consumes the key.
- `SHARED` — chart relies solely on the shared ECharts apply pipeline.
- `GAP` — key is declared but neither chart-local nor shared consumer present.
- `?` — key not declared (schema bug).

## Per-family roll-up

| Family | transformProps | WIRED | SHARED | GAP | ? |
|---|---|---:|---:|---:|---:|
| AgeSexPyramid | `superset-frontend/src/visualizations/AgeSexPyramid/transformProps.ts` | 3 | 2 | 61 | 2 |
| BigNumber/BigNumberPeriodOverPeriod | `superset-frontend/plugins/plugin-chart-echarts/src/BigNumber/BigNumberPeriodOverPeriod/transformProps.ts` | 1 | 2 | 63 | 2 |
| BigNumber/BigNumberTotal | `superset-frontend/plugins/plugin-chart-echarts/src/BigNumber/BigNumberTotal/transformProps.ts` | 1 | 2 | 63 | 2 |
| BigNumber/BigNumberWithTrendline | `superset-frontend/plugins/plugin-chart-echarts/src/BigNumber/BigNumberWithTrendline/transformProps.ts` | 2 | 2 | 62 | 2 |
| BoxPlot | `superset-frontend/plugins/plugin-chart-echarts/src/BoxPlot/transformProps.ts` | 2 | 2 | 62 | 2 |
| Bubble | `superset-frontend/plugins/plugin-chart-echarts/src/Bubble/transformProps.ts` | 2 | 2 | 62 | 2 |
| CohortCascade | `superset-frontend/src/visualizations/CohortCascade/transformProps.ts` | 4 | 2 | 60 | 2 |
| ComparisonKPI | `superset-frontend/src/visualizations/ComparisonKPI/transformProps.ts` | 1 | 2 | 63 | 2 |
| ControlChart | `superset-frontend/src/visualizations/ControlChart/transformProps.ts` | 2 | 2 | 62 | 2 |
| DHIS2Charts | `superset-frontend/src/visualizations/DHIS2Charts/transformProps.ts` | 1 | 2 | 63 | 2 |
| DHIS2Map | `superset-frontend/src/visualizations/DHIS2Map/transformProps.ts` | 5 | 2 | 59 | 2 |
| Funnel | `superset-frontend/plugins/plugin-chart-echarts/src/Funnel/transformProps.ts` | 1 | 2 | 63 | 2 |
| Gantt | `superset-frontend/plugins/plugin-chart-echarts/src/Gantt/transformProps.ts` | 2 | 2 | 62 | 2 |
| Gauge | `superset-frontend/plugins/plugin-chart-echarts/src/Gauge/transformProps.ts` | 2 | 2 | 62 | 2 |
| Graph | `superset-frontend/plugins/plugin-chart-echarts/src/Graph/transformProps.ts` | 1 | 2 | 63 | 2 |
| Heatmap | `superset-frontend/plugins/plugin-chart-echarts/src/Heatmap/transformProps.ts` | 2 | 2 | 62 | 2 |
| Histogram | `superset-frontend/plugins/plugin-chart-echarts/src/Histogram/transformProps.ts` | 2 | 2 | 62 | 2 |
| Marquee | `superset-frontend/src/visualizations/Marquee/transformProps.ts` | 1 | 2 | 63 | 2 |
| MixedTimeseries | `superset-frontend/plugins/plugin-chart-echarts/src/MixedTimeseries/transformProps.ts` | 4 | 2 | 60 | 2 |
| Pie | `superset-frontend/plugins/plugin-chart-echarts/src/Pie/transformProps.ts` | 2 | 2 | 62 | 2 |
| plugin | `superset-frontend/plugins/plugin-chart-handlebars/src/plugin/transformProps.ts` | 0 | 2 | 64 | 2 |
| Radar | `superset-frontend/plugins/plugin-chart-echarts/src/Radar/transformProps.ts` | 1 | 2 | 63 | 2 |
| RankedVariance | `superset-frontend/src/visualizations/RankedVariance/transformProps.ts` | 2 | 2 | 62 | 2 |
| Sankey | `superset-frontend/plugins/plugin-chart-echarts/src/Sankey/transformProps.ts` | 1 | 2 | 63 | 2 |
| Slideshow | `superset-frontend/src/visualizations/Slideshow/transformProps.ts` | 1 | 2 | 63 | 2 |
| SmallMultiples | `superset-frontend/src/visualizations/SmallMultiples/transformProps.ts` | 2 | 2 | 62 | 2 |
| StockStatus | `superset-frontend/src/visualizations/StockStatus/transformProps.ts` | 3 | 2 | 61 | 2 |
| Summary | `superset-frontend/src/visualizations/Summary/transformProps.ts` | 4 | 2 | 60 | 2 |
| Sunburst | `superset-frontend/plugins/plugin-chart-echarts/src/Sunburst/transformProps.ts` | 2 | 2 | 62 | 2 |
| Timeseries | `superset-frontend/plugins/plugin-chart-echarts/src/Timeseries/transformProps.ts` | 3 | 2 | 61 | 2 |
| TimeTable/config/transformProps | `superset-frontend/src/visualizations/TimeTable/config/transformProps/transformProps.ts` | 1 | 2 | 63 | 2 |
| transformProps.ts | `superset-frontend/plugins/plugin-chart-table/src/transformProps.ts` | 3 | 2 | 61 | 2 |
| Tree | `superset-frontend/plugins/plugin-chart-echarts/src/Tree/transformProps.ts` | 1 | 2 | 63 | 2 |
| Treemap | `superset-frontend/plugins/plugin-chart-echarts/src/Treemap/transformProps.ts` | 2 | 2 | 62 | 2 |
| UGMaps | `superset-frontend/src/visualizations/UGMaps/transformProps.ts` | 4 | 2 | 60 | 2 |
| ViolinDistribution | `superset-frontend/src/visualizations/ViolinDistribution/transformProps.ts` | 2 | 2 | 62 | 2 |
| Waterfall | `superset-frontend/plugins/plugin-chart-echarts/src/Waterfall/transformProps.ts` | 2 | 2 | 62 | 2 |

## Per-key roll-up (how many chart families carry this key)

| Key | Inventory | WIRED | SHARED | GAP | ? |
|---|---|---:|---:|---:|---:|
| `dhis2_category_mode` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_aggregation_type` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_base_line_label` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_base_line_value` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_chart_subtitle` | WIRED | 4 | 0 | 36 | 0 |
| `dhis2_fx_chart_title` | WIRED | 34 | 0 | 6 | 0 |
| `dhis2_fx_chart_title_align` | WIRED | 4 | 0 | 36 | 0 |
| `dhis2_fx_chart_title_color` | WIRED | 1 | 0 | 39 | 0 |
| `dhis2_fx_color_set` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_completed_only` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_cumulative_values` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_data_labels` | SHARED_APPLY_ONLY | 0 | 40 | 0 | 0 |
| `dhis2_fx_density` | WIRED | 4 | 0 | 36 | 0 |
| `dhis2_fx_digit_group_separator` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_display_density` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_domain_axis_title` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_enabled_exports` | READER_ONLY | 0 | 0 | 40 | 0 |
| `dhis2_fx_enabled_interactions` | READER_ONLY | 0 | 0 | 40 | 0 |
| `dhis2_fx_fix_column_headers` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_fix_row_headers` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_font_size` | WIRED | 8 | 0 | 32 | 0 |
| `dhis2_fx_font_style` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_force_axis_legend` | UNDECLARED | 0 | 0 | 0 | 40 |
| `dhis2_fx_hide_empty_columns` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_hide_empty_rows` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_legend_display_strategy` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_legend_display_style` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_legend_set` | WIRED | 2 | 0 | 38 | 0 |
| `dhis2_fx_log_axis` | WIRED | 2 | 0 | 38 | 0 |
| `dhis2_fx_measure_criteria` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_nest_compound_series` | UNDECLARED | 0 | 0 | 0 | 40 |
| `dhis2_fx_no_space_between_columns` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_null_display` | WIRED | 2 | 0 | 38 | 0 |
| `dhis2_fx_outlier_analysis` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_outlier_threshold` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_per_metric_colors` | READER_ONLY | 0 | 0 | 40 | 0 |
| `dhis2_fx_per_metric_formatters` | READER_ONLY | 0 | 0 | 40 | 0 |
| `dhis2_fx_per_series_axis` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_per_series_type` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_range_axis_decimals` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_range_axis_max` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_range_axis_min` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_range_axis_secondary_enabled` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_range_axis_steps` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_range_axis_title` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_range_axis_title_mode` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_reference_lines` | READER_ONLY | 0 | 0 | 40 | 0 |
| `dhis2_fx_regression_type` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_responsive_legend` | SHARED_APPLY_ONLY | 0 | 40 | 0 | 0 |
| `dhis2_fx_series_limit` | WIRED | 0 | 0 | 40 | 0 |
| `dhis2_fx_show_column_subtotals` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_show_column_totals` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_show_dimension_labels` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_show_hierarchy` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_show_row_subtotals` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_show_row_totals` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_skip_rounding` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_sort_direction` | READER_ONLY | 0 | 0 | 40 | 0 |
| `dhis2_fx_target_line_label` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_target_line_value` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_fx_top_limit` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_panel_dimension` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_series_dimension` | DECLARED_NO_CONSUMER | 0 | 0 | 40 | 0 |
| `dhis2_use_variable_axis` | WIRED | 2 | 0 | 38 | 0 |
| `groupbyColumns` | WIRED | 1 | 0 | 39 | 0 |
| `groupbyRows` | WIRED | 0 | 0 | 40 | 0 |
| `metricsLayout` | WIRED | 0 | 0 | 40 | 0 |
| `x_axis` | WIRED | 14 | 0 | 26 | 0 |

## Full matrix

Full matrix is in `coverage/chart-matrix.json` under `.matrix`.  Too large to render inline here (2720 cells).
