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
  periodSelectLabel,
  relativeTokenOf,
  relativeTokenLabel,
} from '@superset-ui/core';
import { OptionControlLabel } from 'src/explore/components/controls/OptionControls';
import { DndItemType } from 'src/explore/components/DndItemType';
import AdhocFilterPopoverTrigger from 'src/explore/components/controls/FilterControl/AdhocFilterPopoverTrigger';
import AdhocFilter from 'src/explore/components/controls/FilterControl/AdhocFilter';
import { OptionSortType } from 'src/explore/types';
import { Operators } from 'src/explore/constants';
import { useGetTimeRangeLabel } from '../utils';

export interface AdhocFilterOptionProps {
  adhocFilter: AdhocFilter;
  onFilterEdit: () => void;
  onRemoveFilter: () => void;
  options: OptionSortType[];
  sections: string[];
  operators: Operators[];
  datasource: Record<string, any>;
  partitionColumn: string;
  onMoveLabel: () => void;
  onDropLabel: () => void;
  index: number;
  /** Other filters currently on the chart — drives cascade suggestions. */
  siblingAdhocFilters?: AdhocFilter[];
}

function periodAwareFilterLabel(
  filter: AdhocFilter,
  options: OptionSortType[],
): string | undefined {
  const column = options.find(option => option.column_name === filter.subject);
  let extra: any = (column as any)?.extra;
  if (typeof extra === 'string') {
    try {
      extra = JSON.parse(extra);
    } catch {
      extra = undefined;
    }
  }
  const values = Array.isArray(filter.comparator)
    ? filter.comparator
    : [filter.comparator];
  const isPeriodColumn =
    extra?.dhis2_is_period === true || extra?.dhis2IsPeriod === true;
  const hasRelativePeriod = values.some(
    (value: unknown) =>
      typeof value === 'string' && Boolean(relativeTokenOf(value)),
  );
  if (!isPeriodColumn && !hasRelativePeriod) return undefined;

  let label = filter.getDefaultLabel();
  values.forEach((value: unknown) => {
    if (value === null || value === undefined) return;
    const rawValue = String(value);
    const relativeToken = relativeTokenOf(rawValue);
    const readableValue = relativeToken
      ? relativeTokenLabel(relativeToken)
      : periodSelectLabel(rawValue);
    if (readableValue) label = label.replaceAll(rawValue, readableValue);
  });
  return label;
}

export default function AdhocFilterOption({
  adhocFilter,
  options,
  datasource,
  onFilterEdit,
  onRemoveFilter,
  partitionColumn,
  onMoveLabel,
  onDropLabel,
  index,
  sections,
  operators,
  siblingAdhocFilters,
}: AdhocFilterOptionProps) {
  const { actualTimeRange, title } = useGetTimeRangeLabel(adhocFilter);
  const readableFilterLabel = periodAwareFilterLabel(adhocFilter, options);

  return (
    <AdhocFilterPopoverTrigger
      sections={sections}
      operators={operators}
      adhocFilter={adhocFilter}
      options={options}
      datasource={datasource}
      onFilterEdit={onFilterEdit}
      partitionColumn={partitionColumn}
      siblingAdhocFilters={siblingAdhocFilters}
    >
      <OptionControlLabel
        label={
          actualTimeRange ?? readableFilterLabel ?? adhocFilter.getDefaultLabel()
        }
        tooltipTitle={
          title ?? readableFilterLabel ?? adhocFilter.getTooltipTitle()
        }
        onRemove={onRemoveFilter}
        onMoveLabel={onMoveLabel}
        onDropLabel={onDropLabel}
        index={index}
        type={DndItemType.FilterOption}
        withCaret
        isExtra={adhocFilter.isExtra}
      />
    </AdhocFilterPopoverTrigger>
  );
}
