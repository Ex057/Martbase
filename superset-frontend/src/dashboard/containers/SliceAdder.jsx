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
import { bindActionCreators } from 'redux';
import { connect } from 'react-redux';
import { createSelector } from '@reduxjs/toolkit';
import { fetchSlices, updateSlices } from '../actions/sliceEntities';
import SliceAdder from '../components/SliceAdder';
import { CHART_TYPE } from '../util/componentTypes';

export function getDashboardChartIds(dashboardLayout) {
  const layout = dashboardLayout?.present;
  if (!layout || typeof layout !== 'object') return undefined;

  return Object.values(layout)
    .filter(
      component =>
        component?.type === CHART_TYPE &&
        component?.meta?.chartId !== undefined &&
        component?.meta?.chartId !== null,
    )
    .map(component => Number(component.meta.chartId))
    .filter(Number.isFinite);
}

const selectDashboardChartIds = createSelector(
  [state => state.dashboardLayout, state => state.dashboardState.sliceIds],
  (dashboardLayout, sliceIds) =>
    getDashboardChartIds(dashboardLayout) ?? sliceIds,
);

export function mapStateToProps(state, ownProps) {
  const { sliceEntities, dashboardInfo, dashboardState } = state;
  return {
    height: ownProps.height,
    userId: +dashboardInfo.userId,
    dashboardId: dashboardInfo.id,
    // The layout is the source of truth for the charts actually on this
    // dashboard. dashboardState.sliceIds can retain stale IDs after layout
    // hydration or dashboard edits and incorrectly disable picker cards.
    selectedSliceIds: selectDashboardChartIds(state),
    slices: sliceEntities.slices,
    isLoading: sliceEntities.isLoading,
    errorMessage: sliceEntities.errorMessage,
    lastUpdated: sliceEntities.lastUpdated,
    editMode: dashboardState.editMode,
  };
}

function mapDispatchToProps(dispatch) {
  return bindActionCreators(
    {
      fetchSlices,
      updateSlices,
    },
    dispatch,
  );
}

export default connect(mapStateToProps, mapDispatchToProps)(SliceAdder);
