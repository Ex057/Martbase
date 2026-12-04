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
import { ControlStateMapping } from '@superset-ui/chart-controls';

import {
  ChartState,
  ExplorePageInitialData,
  ExplorePageState,
} from 'src/explore/types';
import { getChartKey } from 'src/explore/exploreUtils';
import { getControlsState } from 'src/explore/store';
import { Dispatch } from 'redux';
import {
  Currency,
  ensureIsArray,
  getCategoricalSchemeRegistry,
  getColumnLabel,
  getSequentialSchemeRegistry,
  NO_TIME_RANGE,
  QueryFormColumn,
  VizType,
} from '@superset-ui/core';
import {
  getMergedFormDataWithControls,
  applyMapStateToPropsToControl,
} from 'src/explore/controlUtils';
import { getDatasourceUid } from 'src/utils/getDatasourceUid';
import { getUrlParam } from 'src/utils/urlUtils';
import { URL_PARAMS } from 'src/constants';
import { findPermission } from 'src/utils/findPermission';
import { isDeferredColorScheme } from 'src/utils/dhis2LegendColorSchemes';

enum ColorSchemeType {
  CATEGORICAL = 'CATEGORICAL',
  SEQUENTIAL = 'SEQUENTIAL',
}

export const HYDRATE_EXPLORE = 'HYDRATE_EXPLORE';
export const hydrateExplore =
  ({
    form_data,
    slice,
    dataset,
    metadata,
    saveAction = null,
  }: ExplorePageInitialData) =>
  (dispatch: Dispatch, getState: () => ExplorePageState) => {
    const { user, datasources, charts, sliceEntities, common, explore } =
      getState();

    const sliceId = getUrlParam(URL_PARAMS.sliceId);
    const dashboardId = getUrlParam(URL_PARAMS.dashboardId);
    const fallbackSlice = sliceId ? sliceEntities?.slices?.[sliceId] : null;
    const initialSlice = slice ?? fallbackSlice;
    const hasSavedSlice = Boolean(initialSlice?.slice_id);
    const initialFormData = form_data ?? initialSlice?.form_data;
    if (!initialFormData.viz_type) {
      const defaultVizType = common?.conf.DEFAULT_VIZ_TYPE || VizType.Table;
      initialFormData.viz_type =
        getUrlParam(URL_PARAMS.vizType) || defaultVizType;
    }
    if (!initialFormData.time_range && !hasSavedSlice) {
      initialFormData.time_range =
        common?.conf?.DEFAULT_TIME_FILTER || NO_TIME_RANGE;
    }
    if (
      initialFormData.include_time &&
      initialFormData.granularity_sqla &&
      !initialFormData.groupby?.some(
        (col: QueryFormColumn) =>
          getColumnLabel(col) ===
          getColumnLabel(initialFormData.granularity_sqla!),
      )
    ) {
      initialFormData.groupby = [
        initialFormData.granularity_sqla,
        ...ensureIsArray(initialFormData.groupby),
      ];
      initialFormData.granularity_sqla = undefined;
    }

    if (dashboardId) {
      initialFormData.dashboardId = dashboardId;
    }

    // DHIS2 map legacy metric → metrics[] migration.
    // Saved charts that predate the single-metrics-field consolidation
    // carry both `metric` (legacy single-metric control) and `metrics`
    // (new multi-metric array). Since the control panel now exposes
    // only `metrics`, editing + re-saving such a chart drops the
    // legacy entry — the author perceives a metric disappearing.
    // Merge the legacy value into `metrics[]` once at hydrate time so
    // the picker shows both, next Save persists them, and there's no
    // data loss on edit.
    if (
      initialFormData.viz_type === 'dhis2_map' ||
      initialFormData.viz_type === 'ug_maps'
    ) {
      const legacyMetric = (initialFormData as any).metric;
      const metricsArray = Array.isArray((initialFormData as any).metrics)
        ? ((initialFormData as any).metrics as unknown[])
        : [];
      if (legacyMetric) {
        const metricKey = (candidate: unknown): string => {
          if (!candidate) return '';
          if (typeof candidate === 'string') return candidate;
          const obj = candidate as Record<string, unknown>;
          return String(
            obj.label ??
              obj.optionName ??
              (obj.column as Record<string, unknown> | undefined)?.column_name ??
              obj.sqlExpression ??
              '',
          );
        };
        const legacyKey = metricKey(legacyMetric);
        const alreadyPresent =
          legacyKey &&
          metricsArray.some(entry => metricKey(entry) === legacyKey);
        if (!alreadyPresent) {
          (initialFormData as any).metrics = [legacyMetric, ...metricsArray];
        }
      }
    }

    // DHIS2 Dimensions ⇄ Category Axis dedup.
    //
    // When a chart's x_axis column also appears in ``groupby``, the
    // backend ends up GROUPing by it twice.  pivotOperator then
    // emits compound column names like ``metric, <x_val>, <dim_val>``
    // that the ECharts timeseries plugin can't resolve — the chart
    // crashes with "Referenced columns not available in DataFrame".
    //
    // The UI's Dimensions picker is the author's "friendly" column
    // list; the Category Axis column is already in the backend
    // GROUP BY via x_axis.  Strip the duplicate so what the author
    // sees matches what the backend queries.
    const xAxis = (initialFormData as any).x_axis;
    const xAxisName =
      typeof xAxis === 'string'
        ? xAxis
        : xAxis && typeof xAxis === 'object'
          ? (xAxis as any).column_name ||
            (xAxis as any).label ||
            (xAxis as any).sqlExpression
          : null;
    if (xAxisName && Array.isArray((initialFormData as any).groupby)) {
      const nameOf = (entry: unknown) => {
        if (typeof entry === 'string') return entry;
        if (entry && typeof entry === 'object') {
          const o = entry as any;
          return o.column_name || o.label || o.sqlExpression || '';
        }
        return '';
      };
      const filtered = ((initialFormData as any).groupby as unknown[]).filter(
        entry => nameOf(entry) !== xAxisName,
      );
      if (filtered.length !== (initialFormData as any).groupby.length) {
        (initialFormData as any).groupby = filtered;
      }
    }

    // DHIS2 Series / Legend soft migration.
    //
    // Charts saved before the Series / Legend dropdown existed
    // carry ``dhis2_use_variable_axis`` (the old tri-state) but
    // never carry ``dhis2_series_dimension``.  Superset's reducer
    // then fills the control's default ``__auto__`` sentinel, so
    // the UI chip reads "Auto" while the chart actually renders
    // in variable-axis mode via the tri-state fallback — the two
    // disagree.  Translate the tri-state into the modern key on
    // hydrate so the dropdown visibly mirrors the chart's render
    // and the author can see+change the current state in one
    // place.  The on-disk payload only changes on next Save.
    //
    // Mapping:
    //   tri-state 'on' / true  → ``__metric_names__``
    //   tri-state 'off' / false → ``__no_split__``  (new sentinel
    //                                                 that forces
    //                                                 non-variable-
    //                                                 axis render)
    //   tri-state 'auto' / unset → leave as ``__auto__``
    //
    // Only applies when the author has not already explicitly
    // picked a Series / Legend value.
    const existingSeriesDim = (initialFormData as any).dhis2_series_dimension;
    const seriesDimAlreadyExplicit =
      typeof existingSeriesDim === 'string' &&
      existingSeriesDim.length > 0 &&
      existingSeriesDim !== '__auto__';
    if (!seriesDimAlreadyExplicit) {
      const legacy = (initialFormData as any).dhis2_use_variable_axis;
      if (legacy === 'on' || legacy === true) {
        (initialFormData as any).dhis2_series_dimension = '__metric_names__';
      } else if (legacy === 'off' || legacy === false) {
        (initialFormData as any).dhis2_series_dimension = '__no_split__';
      }
    }

    // CE-002 — split category placement away from series breakdown.
    //
    // The Break down by dropdown used to carry a "Metrics as category
    // axis" option; it was moved into its own Category axis control
    // (``dhis2_category_mode``).  Translate any saved / just-migrated
    // ``series_dimension === '__metric_names__'`` into the new
    // category-mode key so the UI chip reflects the actual render
    // and the series slot is free for an independent pick.
    //
    // Only applies when category_mode wasn't already set by the
    // author (respects explicit choices).
    const existingCategoryMode = (initialFormData as any).dhis2_category_mode;
    const categoryModeAlreadyExplicit =
      typeof existingCategoryMode === 'string' &&
      existingCategoryMode.length > 0 &&
      existingCategoryMode !== 'auto';
    if (!categoryModeAlreadyExplicit) {
      const seriesDim = (initialFormData as any).dhis2_series_dimension;
      if (seriesDim === '__metric_names__') {
        (initialFormData as any).dhis2_category_mode = 'metric_names';
        // Free the series slot for a genuine series pick; Auto is the
        // modern default and keeps variable-axis firing via the
        // category-mode gate.
        (initialFormData as any).dhis2_series_dimension = '__auto__';
      }
    }

    const initialDatasource = dataset;
    initialDatasource.currency_formats = Object.fromEntries(
      (initialDatasource.metrics ?? [])
        .filter(metric => !!metric.currency)
        .map((metric): [string, Currency] => [
          metric.metric_name,
          metric.currency!,
        ]),
    );

    const initialExploreState = {
      form_data: initialFormData,
      slice: initialSlice,
      datasource: initialDatasource,
    };
    const initialControls = getControlsState(
      initialExploreState,
      initialFormData,
    ) as ControlStateMapping;
    const colorSchemeKey = initialControls.color_scheme && 'color_scheme';
    const linearColorSchemeKey =
      initialControls.linear_color_scheme && 'linear_color_scheme';
    // if the selected color scheme does not exist anymore
    // fallbacks and selects the available default one
    const verifyColorScheme = (type: ColorSchemeType) => {
      const schemes =
        type === 'CATEGORICAL'
          ? getCategoricalSchemeRegistry()
          : getSequentialSchemeRegistry();
      const key =
        type === 'CATEGORICAL' ? colorSchemeKey : linearColorSchemeKey;
      const registryDefaultScheme = schemes.defaultKey;
      const defaultScheme =
        type === 'CATEGORICAL' ? 'supersetColors' : 'superset_seq_1';
      const currentScheme = initialFormData[key];
      const colorSchemeExists = !!schemes.get(currentScheme, true);

      // DHIS2 legend schemes and the Pro theme preset register
      // asynchronously, so at hydrate time a legitimately-saved scheme may not
      // be in the registry yet. Preserve those values instead of resetting to
      // the default — they become valid moments later when registration lands.
      if (
        currentScheme &&
        !colorSchemeExists &&
        !isDeferredColorScheme(currentScheme)
      ) {
        initialControls[key].value = registryDefaultScheme || defaultScheme;
      }
    };

    if (colorSchemeKey) verifyColorScheme(ColorSchemeType.CATEGORICAL);
    if (linearColorSchemeKey) verifyColorScheme(ColorSchemeType.SEQUENTIAL);

    const exploreState = {
      // note this will add `form_data` to state,
      // which will be manipulable by future reducers.
      can_add: findPermission('can_write', 'Chart', user?.roles),
      can_download: findPermission('can_csv', 'Superset', user?.roles),
      can_overwrite: ensureIsArray(slice?.owners).includes(
        user?.userId as number,
      ),
      isDatasourceMetaLoading: false,
      isStarred: false,
      triggerRender: false,
      // duplicate datasource in exploreState - it's needed by getControlsState
      datasource: initialDatasource,
      // Initial control state will skip `control.mapStateToProps`
      // because `bootstrapData.controls` is undefined.
      controls: initialControls,
      form_data: initialFormData,
      slice: initialSlice,
      controlsTransferred: explore.controlsTransferred,
      standalone: getUrlParam(URL_PARAMS.standalone),
      force: getUrlParam(URL_PARAMS.force),
      metadata,
      saveAction,
      common,
    };

    // apply initial mapStateToProps for all controls, must execute AFTER
    // bootstrapState has initialized `controls`. Order of execution is not
    // guaranteed, so controls shouldn't rely on each other's mapped state.
    Object.entries(exploreState.controls).forEach(([key, controlState]) => {
      exploreState.controls[key] = applyMapStateToPropsToControl(
        controlState,
        exploreState,
      );
    });
    const mergedInitialFormData = getMergedFormDataWithControls(
      initialControls,
      initialFormData,
    );
    const sliceFormData = initialSlice ? mergedInitialFormData : null;

    const chartKey: number = getChartKey(initialExploreState);
    const chart: ChartState = {
      id: chartKey,
      chartAlert: null,
      chartStatus: null,
      chartStackTrace: null,
      chartUpdateEndTime: null,
      chartUpdateStartTime: 0,
      latestQueryFormData: mergedInitialFormData,
      sliceFormData,
      queryController: null,
      queriesResponse: null,
      triggerQuery: false,
      lastRendered: 0,
    };

    return dispatch({
      type: HYDRATE_EXPLORE,
      data: {
        charts: {
          ...charts,
          [chartKey]: chart,
        },
        datasources: {
          ...datasources,
          [getDatasourceUid(initialDatasource)]: initialDatasource,
        },
        saveModal: {
          dashboards: [],
          saveModalAlert: null,
          isVisible: false,
        },
        explore: exploreState,
      },
    });
  };

export type HydrateExplore = {
  type: typeof HYDRATE_EXPLORE;
  data: ExplorePageState;
};
