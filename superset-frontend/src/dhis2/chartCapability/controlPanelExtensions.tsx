/*
 * Licensed to the Apache Software Foundation (ASF) under one
 * or more contributor license agreements.  See the NOTICE file
 * distributed with this work for additional information
 * regarding copyright ownership.  The ASF licenses this file
 * to you under the Apache License, Version 2.0 (the
 * "License"); you may not use this file except in compliance
 * with the License.  You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 */

import { t } from '@superset-ui/core';
import { USE_VARIABLE_AXIS_KEY } from './selectedVariables';

/**
 * Shared Selected-variables toggle for any plugin that opts into the
 * bridge. Drop it into a plugin's ``controlSetRows`` as its own row:
 *
 *     ['dhis2_use_variable_axis']
 *
 * Plugins register the control name alongside the shared controls they
 * already consume. The form-data key is the same the preprocessor reads,
 * so nothing else needs rewiring.
 */
export const selectedVariablesControl = {
  name: USE_VARIABLE_AXIS_KEY,
  config: {
    type: 'CheckboxControl',
    label: t('Use metric names as the axis'),
    description: t(
      'When enabled, the selected metrics act as the chart’s category/slice/row axis and the result is reshaped into one point per metric. Leave off for the default behaviour.',
    ),
    default: false,
    renderTrigger: true,
  },
};

export const SELECTED_VARIABLES_CONTROL_NAME = USE_VARIABLE_AXIS_KEY;
