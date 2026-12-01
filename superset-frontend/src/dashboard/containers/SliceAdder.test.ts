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
import { mapStateToProps } from './SliceAdder';
import { CHART_TYPE } from '../util/componentTypes';

test('dashboard chart picker uses chart IDs from the current layout', () => {
  const props = mapStateToProps(
    {
      dashboardLayout: {
        present: {
          chartA: { type: CHART_TYPE, meta: { chartId: 42 } },
          chartB: { type: CHART_TYPE, meta: { chartId: '51' } },
          markdown: { type: 'MARKDOWN', meta: { chartId: 99 } },
        },
      },
      dashboardState: { sliceIds: [7], editMode: true },
      dashboardInfo: { userId: '3', id: 10 },
      sliceEntities: {
        slices: [],
        isLoading: false,
        errorMessage: '',
        lastUpdated: 0,
      },
    },
    {},
  );

  expect(props.selectedSliceIds).toEqual([42, 51]);
  expect(props.editMode).toBe(true);
});

test('dashboard chart picker falls back before layout state is available', () => {
  const props = mapStateToProps(
    {
      dashboardLayout: {},
      dashboardState: { sliceIds: [7], editMode: false },
      dashboardInfo: { userId: '3', id: 10 },
      sliceEntities: {
        slices: [],
        isLoading: false,
        errorMessage: '',
        lastUpdated: 0,
      },
    },
    {},
  );

  expect(props.selectedSliceIds).toEqual([7]);
});
