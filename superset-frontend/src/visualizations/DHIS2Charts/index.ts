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
import { Behavior, ChartMetadata, ChartPlugin, t } from '@superset-ui/core';
import thumbnail from '../DHIS2Map/images/thumbnailUrl';
import controlPanel from './controlPanel';
import buildQuery from './buildQuery';
import transformProps from './transformProps';
import { ChartKind } from './roles';

export default class DHIS2ChartPlugin extends ChartPlugin {
  constructor(kind: ChartKind) {
    const isBar = kind === 'bar';
    super({
      metadata: new ChartMetadata({
        name: isBar ? t('DHIS2 Bar') : t('DHIS2 Pie'),
        description: isBar
          ? t(
              'Compare selected variables across dataset dimensions, or plot variable names as categories.',
            )
          : t(
              'Show category distributions or the shares of related variables with a common whole.',
            ),
        category: isBar ? t('Comparison') : t('Part of a Whole'),
        thumbnail,
        behaviors: [Behavior.InteractiveChart],
        tags: [t('DHIS2'), t('Categorical')],
      }),
      controlPanel: controlPanel(kind),
      buildQuery: formData => buildQuery(formData, kind),
      transformProps: props => transformProps(props, kind),
      loadChart: () => import('./DHIS2Chart'),
    });
  }
}
