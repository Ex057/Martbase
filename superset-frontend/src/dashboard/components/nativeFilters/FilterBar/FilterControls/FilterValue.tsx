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
  FC,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  ChartDataResponseResult,
  Behavior,
  DataMask,
  isFeatureEnabled,
  FeatureFlag,
  getChartMetadataRegistry,
  JsonObject,
  QueryFormData,
  styled,
  SuperChart,
  t,
  ClientErrorObject,
  getClientErrorObject,
  SupersetClient,
} from '@superset-ui/core';
import { GenericDataType } from '@apache-superset/core/api/core';
import { useDispatch, useSelector } from 'react-redux';
import { isEqual, isEqualWith } from 'lodash';
import { getChartDataRequest } from 'src/components/Chart/chartAction';
import { ErrorAlert, ErrorMessageWithStackTrace } from 'src/components';
import { Constants } from '@superset-ui/core/components';
import { waitForAsyncData } from 'src/middleware/asyncEvent';
import { FilterBarOrientation, RootState } from 'src/dashboard/types';
import {
  onFiltersRefreshSuccess,
  setDirectPathToChild,
} from 'src/dashboard/actions/dashboardState';
import { RESPONSIVE_WIDTH } from 'src/filters/components/common';
import { dispatchHoverAction, dispatchFocusAction } from './utils';
import { FilterControlProps } from './types';
import { getFormData, getDefaultRowLimit } from '../../utils';
import { useFilterDependencies } from './state';
import { useFilterOutlined } from '../useFilterOutlined';
import { useFilters } from '../state';

const HEIGHT = 32;

// Overrides superset-ui height with min-height
const StyledDiv = styled.div`
  & > div {
    height: auto !important;
    min-height: ${HEIGHT}px;
  }
`;

const queriesDataPlaceholder = [{ data: [{}] }];

// Session-scoped cache of DHIS2 repository cascade-filter options. Keyed by the
// full request signature so re-selecting a previously visited parent renders the
// child dropdown instantly instead of re-hitting the backend. Reset on reload.
const dhis2OptionsCache = new Map<string, Record<string, unknown>[]>();
const behaviors = [Behavior.NativeFilter];

type DHis2FilterMeta = {
  generated?: boolean;
  category?: string;
  columnName?: string;
  level?: number;
  useRepositoryOptions?: boolean;
};

const useShouldFilterRefresh = () => {
  const isDashboardRefreshing = useSelector<RootState, boolean>(
    state => state.dashboardState.isRefreshing,
  );
  const isFilterRefreshing = useSelector<RootState, boolean>(
    state => state.dashboardState.isFiltersRefreshing,
  );

  // trigger filter requests only after charts requests were triggered
  return !isDashboardRefreshing && isFilterRefreshing;
};

const hasSelectedValue = (value: unknown) =>
  value != null && (!Array.isArray(value) || value.length > 0);

const FilterValue: FC<FilterControlProps> = ({
  dataMaskSelected,
  filter,
  onFilterSelectionChange,
  inView = true,
  showOverflow,
  parentRef,
  setFilterActive,
  orientation = FilterBarOrientation.Vertical,
  overflow = false,
  validateStatus,
  clearAllTrigger,
  onClearAllComplete,
}) => {
  const {
    id,
    targets,
    filterType,
    adhoc_filters,
    time_range,
    cascadeParentId,
  } = filter;
  const metadata = getChartMetadataRegistry().get(filterType);
  const dependencies = useFilterDependencies(id, dataMaskSelected);
  const shouldRefresh = useShouldFilterRefresh();
  const allFilters = useFilters();
  const [state, setState] = useState<ChartDataResponseResult[]>([]);
  const dashboardId = useSelector<RootState, number>(
    state => state.dashboardInfo.id,
  );

  const [error, setError] = useState<ClientErrorObject>();
  const [formData, setFormData] = useState<Partial<QueryFormData>>({
    inView: false,
  });
  const [ownState, setOwnState] = useState<JsonObject>({});
  const [inViewFirstTime, setInViewFirstTime] = useState(inView);
  const inputRef = useRef<HTMLInputElement>(null);
  const mountedRef = useRef(true);
  useEffect(() => () => { mountedRef.current = false; }, []);
  const [target] = targets;
  const {
    datasetId,
    column = {},
  }: Partial<{ datasetId: number; column: { name?: string } }> = target;
  const { name: groupby } = column;
  const dhis2FilterMeta = (filter.controlValues as Record<string, unknown> | undefined)
    ?.dhis2FilterMeta as DHis2FilterMeta | undefined;
  const hasDataSource = !!datasetId;
  const [isLoading, setIsLoading] = useState<boolean>(hasDataSource);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const dispatch = useDispatch();

  const { outlinedFilterId, lastUpdated } = useFilterOutlined();

  const handleFilterLoadFinish = useCallback(() => {
    setIsRefreshing(false);
    setIsLoading(false);
    if (shouldRefresh) {
      dispatch(onFiltersRefreshSuccess());
    }
  }, [dispatch, shouldRefresh]);

  useEffect(() => {
    if (!inViewFirstTime && inView) {
      setInViewFirstTime(true);
    }
  }, [inView, inViewFirstTime, setInViewFirstTime]);

  const resolvedCascadeParentId = useMemo(() => {
    if (cascadeParentId) {
      return cascadeParentId;
    }

    const parentIds = filter?.cascadeParentIds || [];
    return parentIds.length ? parentIds[parentIds.length - 1] : undefined;
  }, [cascadeParentId, filter?.cascadeParentIds]);

  const cascadeParentLevel = useMemo(() => {
    if (!resolvedCascadeParentId) {
      return undefined;
    }
    const parentFilter = allFilters?.[resolvedCascadeParentId];
    const parentMeta = (
      parentFilter?.controlValues as Record<string, unknown> | undefined
    )?.dhis2FilterMeta as DHis2FilterMeta | undefined;
    return parentMeta?.level;
  }, [resolvedCascadeParentId, allFilters]);

  const getCascadeParentInfo = useCallback(() => {
    if (!resolvedCascadeParentId) {
      return {
        cascade_parent_column: undefined,
        cascade_parent_value: undefined,
      };
    }
    const parentFilter = allFilters?.[resolvedCascadeParentId];
    if (!parentFilter) {
      return {
        cascade_parent_column: undefined,
        cascade_parent_value: undefined,
      };
    }
    const parentTarget = parentFilter.targets?.[0];
    const parentColumn = parentTarget?.column?.name;
    const parentDataMask = dataMaskSelected?.[resolvedCascadeParentId];
    const parentSelectedValue = parentDataMask?.filterState?.value;
    const isEmptyParentValue =
      parentSelectedValue == null ||
      (Array.isArray(parentSelectedValue) && parentSelectedValue.length === 0);
    if (isEmptyParentValue) {
      return {
        cascade_parent_column: undefined,
        cascade_parent_value: undefined,
      };
    }
    return {
      cascade_parent_column: parentColumn,
      cascade_parent_value: parentSelectedValue,
    };
  }, [resolvedCascadeParentId, allFilters, dataMaskSelected]);

  useEffect(() => {
    if (!inViewFirstTime) {
      return;
    }
    const cascadeParentInfo = getCascadeParentInfo();
    const newFormData = getFormData({
      ...filter,
      datasetId,
      dependencies,
      groupby,
      adhoc_filters,
      time_range,
      dashboardId,
      ...cascadeParentInfo,
    });
    const filterOwnState = filter.dataMask?.ownState || {};
    if (resolvedCascadeParentId) {
      const parentValue =
        dataMaskSelected?.[resolvedCascadeParentId]?.filterState?.value;

      if (!hasSelectedValue(parentValue)) {
        return;
      }
    } else if (filter?.cascadeParentIds?.length) {
      const selectedParentFiltersWithValue = filter.cascadeParentIds.filter(
        parentId =>
          hasSelectedValue(dataMaskSelected?.[parentId]?.filterState?.value),
      ).length;
      const depsCount = filter.cascadeParentIds.length;

      if (selectedParentFiltersWithValue !== depsCount) {
        return;
      }
    }

    // TODO: We should try to improve our useEffect hooks to depend more on
    // granular information instead of big objects that require deep comparison.
    const customizer = (
      objValue: Partial<QueryFormData>,
      othValue: Partial<QueryFormData>,
      key: string,
    ) => (key === 'url_params' ? true : undefined);
    if (
      !isRefreshing &&
      (!isEqualWith(formData, newFormData, customizer) ||
        !isEqual(ownState, filterOwnState) ||
        shouldRefresh)
    ) {
      setFormData(newFormData);
      setOwnState(filterOwnState);
      if (!hasDataSource) {
        return;
      }
      const shouldUseRepositoryOptions =
        dhis2FilterMeta?.generated === true &&
        dhis2FilterMeta?.useRepositoryOptions === true &&
        dhis2FilterMeta?.category === 'ou_hierarchy' &&
        !!dashboardId &&
        !!datasetId &&
        !!groupby &&
        // Defensive: don't kick off a repository refetch while a Clear All is in
        // flight, otherwise the async result can resurrect the just-cleared value.
        !clearAllTrigger;
      if (shouldUseRepositoryOptions) {
        const parentVal = cascadeParentInfo.cascade_parent_value;
        const cacheKey = JSON.stringify([
          dashboardId,
          datasetId,
          groupby,
          dhis2FilterMeta?.level,
          Array.isArray(parentVal) ? [...parentVal].sort() : parentVal,
          cascadeParentLevel,
        ]);
        const applyOptions = (options: Record<string, unknown>[]) => {
          setState([
            {
              data: options.map((option: Record<string, unknown>) => ({
                [groupby]: option.value,
              })),
              colnames: [groupby],
              coltypes: [GenericDataType.String],
            } as ChartDataResponseResult,
          ]);
          setError(undefined);
          handleFilterLoadFinish();
        };
        const cached = dhis2OptionsCache.get(cacheKey);
        if (cached) {
          // Instant: reuse a previously fetched level, no network round-trip.
          applyOptions(cached);
          return;
        }
        setIsRefreshing(true);
        SupersetClient.post({
          endpoint: `/api/v1/dashboard/${dashboardId}/dhis2-filter-options`,
          jsonPayload: {
            dataset_id: datasetId,
            column_name: groupby,
            category: dhis2FilterMeta?.category,
            level: dhis2FilterMeta?.level,
            parent_value: cascadeParentInfo.cascade_parent_value,
            parent_level: cascadeParentLevel,
            row_limit: getDefaultRowLimit(),
          },
        })
          .then(({ json }) => {
            if (!mountedRef.current) return;
            const options = Array.isArray(json?.result?.options)
              ? json.result.options
              : [];
            dhis2OptionsCache.set(cacheKey, options);
            applyOptions(options);
          })
          .catch((error: Response) => {
            if (!mountedRef.current) return;
            getClientErrorObject(error).then(clientErrorObject => {
              if (!mountedRef.current) return;
              setError(clientErrorObject);
              handleFilterLoadFinish();
            });
          });
        return;
      }
      setIsRefreshing(true);
      getChartDataRequest({
        formData: newFormData,
        force: shouldRefresh,
        ownState: filterOwnState,
      })
        .then(({ response, json }) => {
          if (!mountedRef.current) return;
          if (isFeatureEnabled(FeatureFlag.GlobalAsyncQueries)) {
            // deal with getChartDataRequest transforming the response data
            const result = 'result' in json ? json.result[0] : json;
            if (response.status === 200) {
              setState([result]);
              handleFilterLoadFinish();
            } else if (response.status === 202) {
              waitForAsyncData(result)
                .then((asyncResult: ChartDataResponseResult[]) => {
                  if (!mountedRef.current) return;
                  setState(asyncResult);
                  handleFilterLoadFinish();
                })
                .catch((error: Response) => {
                  if (!mountedRef.current) return;
                  getClientErrorObject(error).then(clientErrorObject => {
                    if (!mountedRef.current) return;
                    setError(clientErrorObject);
                    handleFilterLoadFinish();
                  });
                });
            } else {
              throw new Error(
                `Received unexpected response status (${response.status}) while fetching chart data`,
              );
            }
          } else {
            setState(json.result);
            setError(undefined);
            handleFilterLoadFinish();
          }
        })
        .catch((error: Response) => {
          if (!mountedRef.current) return;
          getClientErrorObject(error).then(clientErrorObject => {
            if (!mountedRef.current) return;
            setError(clientErrorObject);
            handleFilterLoadFinish();
          });
        });
    }
  }, [
    inViewFirstTime,
    dependencies,
    datasetId,
    groupby,
    handleFilterLoadFinish,
    filter,
    hasDataSource,
    isRefreshing,
    shouldRefresh,
    dataMaskSelected,
    getCascadeParentInfo,
    resolvedCascadeParentId,
    dhis2FilterMeta,
    dashboardId,
    cascadeParentLevel,
    clearAllTrigger,
  ]);

  useEffect(() => {
    if (outlinedFilterId && outlinedFilterId === filter.id) {
      setTimeout(
        () => {
          inputRef?.current?.focus();
        },
        overflow ? Constants.FAST_DEBOUNCE : 0,
      );
    }
  }, [inputRef, outlinedFilterId, lastUpdated, filter.id, overflow]);

  const setDataMask = useCallback(
    (dataMask: DataMask) => onFilterSelectionChange(filter, dataMask),
    [filter, onFilterSelectionChange],
  );

  const setFocusedFilter = useCallback(() => {
    // don't highlight charts in scope if filter was focused programmatically
    if (outlinedFilterId !== id) {
      dispatchFocusAction(dispatch, id);
    }
  }, [dispatch, id, outlinedFilterId]);

  const unsetFocusedFilter = useCallback(() => {
    dispatchFocusAction(dispatch);
    if (outlinedFilterId === id) {
      dispatch(setDirectPathToChild([]));
    }
  }, [dispatch, id, outlinedFilterId]);

  const setHoveredFilter = useCallback(
    () => dispatchHoverAction(dispatch, id),
    [dispatch, id],
  );
  const unsetHoveredFilter = useCallback(
    () => dispatchHoverAction(dispatch),
    [dispatch],
  );

  const hooks = useMemo(
    () => ({
      setDataMask,
      setHoveredFilter,
      unsetHoveredFilter,
      setFocusedFilter,
      unsetFocusedFilter,
      setFilterActive,
      clearAllTrigger,
      onClearAllComplete,
    }),
    [
      setDataMask,
      setFilterActive,
      setHoveredFilter,
      unsetHoveredFilter,
      setFocusedFilter,
      unsetFocusedFilter,
      clearAllTrigger,
      onClearAllComplete,
    ],
  );

  const filterState = useMemo(
    () => ({
      ...filter.dataMask?.filterState,
      validateStatus,
    }),
    [filter.dataMask?.filterState, validateStatus],
  );

  const displaySettings = useMemo(
    () => ({
      filterBarOrientation: orientation,
      isOverflowingFilterBar: overflow,
    }),
    [orientation, overflow],
  );

  if (error) {
    return (
      <ErrorMessageWithStackTrace
        error={error.errors?.[0]}
        compact
        fallback={
          <ErrorAlert
            errorType={t('Network error')}
            message={t('Network error while attempting to fetch resource')}
            type="error"
            compact
          />
        }
      />
    );
  }

  return (
    <StyledDiv data-test="form-item-value">
      {isLoading ? (
        <div
          aria-busy="true"
          aria-label={t('Loading filter options')}
          style={{ minHeight: HEIGHT }}
        />
      ) : (
        <SuperChart
          height={HEIGHT}
          width={RESPONSIVE_WIDTH}
          showOverflow={showOverflow}
          formData={formData}
          displaySettings={displaySettings}
          parentRef={parentRef}
          inputRef={inputRef}
          // For charts that don't have datasource we need workaround for empty placeholder
          queriesData={hasDataSource ? state : queriesDataPlaceholder}
          chartType={filterType}
          behaviors={behaviors}
          filterState={filterState}
          ownState={filter.dataMask?.ownState}
          enableNoResults={metadata?.enableNoResults}
          isRefreshing={isRefreshing}
          hooks={hooks}
        />
      )}
    </StyledDiv>
  );
};
export default memo(FilterValue);
