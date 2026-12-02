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
import { t } from '@superset-ui/core';
import {
  ControlPanelConfig,
  ControlSetItem,
  ControlSetRow,
  getStandardizedControls,
  sharedControls,
} from '@superset-ui/chart-controls';
import { dhis2DataFiltersSection } from 'src/explore/components/controls/DHIS2ColumnFilterControl/shared';
import type { QueryFormMetric } from '@superset-ui/core';
import {
  ChartKind,
  componentSignature,
  dimensions,
  isDimensionOption,
} from './roles';

const categoryMode: ControlSetItem = {
  name: 'dhis2_category_mode',
  config: {
    type: 'SelectControl',
    label: t('Categories (X-axis)'),
    default: 'variables',
    choices: [
      ['variables', t('Selected variables')],
      ['dimension', t('Dataset dimensions')],
    ],
    clearable: false,
  },
};

const sliceMode: ControlSetItem = {
  name: 'dhis2_slice_mode',
  config: {
    type: 'SelectControl',
    label: t('Slices'),
    default: 'auto',
    choices: [
      ['auto', t('Auto')],
      ['dimension', t('Dataset dimensions')],
      ['variables', t('Selected variables')],
    ],
    clearable: false,
  },
};

const roleDimensions: typeof sharedControls.groupby = {
  ...sharedControls.groupby,
  freeForm: false,
  mapStateToProps(state, controlState) {
    const props = sharedControls.groupby.mapStateToProps?.(state, controlState);
    return {
      ...props,
      options: props?.options?.filter(isDimensionOption),
    };
  },
};

const categoryFields: ControlSetItem = {
  name: 'dhis2_categories',
  config: {
    ...roleDimensions,
    label: t('Category dimensions'),
    visibility: ({ controls }) =>
      controls?.dhis2_category_mode?.value === 'dimension',
  },
};

const swapRoles: ControlSetItem = {
  name: 'dhis2_swap_roles',
  config: {
    type: 'CheckboxControl',
    label: t('Swap categories and series'),
    description: t('Exchange the category axis and series assignments.'),
    default: false,
    visibility: ({ controls }) =>
      dimensions(controls?.groupby?.value).length > 0,
  },
};

const panels: ControlSetItem = {
  name: 'dhis2_panels',
  config: {
    ...roleDimensions,
    label: t('Panels'),
    description: t('Draw separate pies for each combination of panel values.'),
  },
};

const confirmComponents: ControlSetItem = {
  name: 'dhis2_confirm_components',
  config: {
    type: 'SelectControl',
    label: t('Shared whole'),
    description: t(
      'Confirm the selected variables have the same units and scope and represent mutually exclusive parts of one whole. A total and its subset cannot be slices together.',
    ),
    default: null,
    clearable: true,
    visibility: ({ controls }) =>
      controls?.dhis2_slice_mode?.value === 'variables' ||
      (controls?.dhis2_slice_mode?.value === 'auto' &&
        !dimensions(controls?.groupby?.value).length),
    rerender: ['metrics'],
    mapStateToProps: ({ controls }) => {
      const metrics = controls?.metrics?.value;
      return {
        choices:
          Array.isArray(metrics) && metrics.length > 1
            ? [
                [
                  componentSignature(metrics as QueryFormMetric[]),
                  t('Confirm selected components'),
                ],
              ]
            : [],
      };
    },
  },
};

const donut: ControlSetItem = {
  name: 'dhis2_donut',
  config: {
    type: 'CheckboxControl',
    label: t('Donut'),
    default: false,
    renderTrigger: true,
  },
};

export default function controlPanel(kind: ChartKind): ControlPanelConfig {
  const isBar = kind === 'bar';
  const roles: ControlSetRow[] = isBar
    ? [[categoryFields], ['groupby'], [swapRoles]]
    : [['groupby'], [panels], [confirmComponents], [donut]];
  return {
    controlPanelSections: [
      {
        label: t('Chart layout'),
        expanded: true,
        controlSetRows: [
          ['metrics'],
          [isBar ? categoryMode : sliceMode],
          ...roles,
          ['adhoc_filters'],
        ],
      },
      dhis2DataFiltersSection,
    ],
    controlOverrides: {
      metrics: {
        label: t('Metrics'),
        description: t('Select each data item or calculated metric to plot.'),
      },
      groupby: {
        ...roleDimensions,
        label: isBar ? t('Series') : t('Slice dimensions'),
      },
    },
    formDataOverrides: formData => {
      const standardized = getStandardizedControls();
      return {
        ...formData,
        metrics: standardized.popAllMetrics(),
        groupby: standardized.popAllColumns(),
      };
    },
  };
}
