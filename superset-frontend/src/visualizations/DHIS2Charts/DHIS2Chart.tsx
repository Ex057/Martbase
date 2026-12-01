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
import { useEffect, useRef } from 'react';
import { styled, t } from '@superset-ui/core';
import { Button } from '@superset-ui/core/components';
import { saveAs } from 'file-saver';
import { init } from 'echarts';
import type { ECharts, EChartsOption } from 'echarts';
import type { Panel } from './transformProps';
import { plottedCsv, PlotMark } from './plotData';

const ChartGrid = styled.div`
  display: grid;
  gap: 16px;
  align-content: start;
  overflow: auto;
  height: 100%;
`;

const Canvas = styled.div`
  width: 100%;
  flex: 1;
  min-height: 0;
`;

function Plot({
  option,
  marks,
  onMark,
}: {
  option: EChartsOption;
  marks?: Panel['marks'];
  onMark?: (mark: PlotMark) => void;
}) {
  const element = useRef<HTMLDivElement>(null);
  const chart = useRef<ECharts>();
  useEffect(() => {
    const target = element.current;
    if (!target) return undefined;
    const instance = init(target);
    chart.current = instance;
    const resize = new ResizeObserver(() => instance.resize());
    resize.observe(target);
    return () => {
      resize.disconnect();
      instance.dispose();
      chart.current = undefined;
    };
  }, []);
  useEffect(() => {
    chart.current?.setOption(option, true);
  }, [option]);
  useEffect(() => {
    const instance = chart.current;
    if (!instance || !onMark) return undefined;
    const click = (event: { seriesIndex?: number; dataIndex?: number }) => {
      if (event.seriesIndex === undefined || event.dataIndex === undefined)
        return;
      const mark = marks?.[event.seriesIndex]?.[event.dataIndex];
      if (mark?.filterable) onMark(mark);
    };
    instance.on('click', click);
    return () => {
      instance.off('click', click);
    };
  }, [marks, onMark]);
  return <Canvas ref={element} />;
}

export default function DHIS2Chart({
  height,
  panels,
  width,
  chartId,
  selectedMark,
  onMark,
}: {
  height: number;
  panels: Panel[];
  width: number;
  chartId?: number;
  selectedMark?: unknown;
  onMark?: (mark?: PlotMark) => void;
}) {
  const columns = panels.length > 1 && width >= 650 ? 2 : 1;
  const marks = panels.flatMap(
    panel =>
      panel.marks?.flat().filter((mark): mark is PlotMark => Boolean(mark)) ||
      [],
  );
  const canClear = Boolean(selectedMark) && onMark;
  const hasToolbar = marks.length > 0 || canClear;
  return (
    <ChartGrid
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {hasToolbar && (
        <div style={{ gridColumn: '1 / -1' }}>
          {marks.length > 0 && (
            <Button
              buttonSize="small"
              onClick={() =>
                saveAs(
                  new Blob([plottedCsv(marks)], {
                    type: 'text/csv;charset=utf-8',
                  }),
                  chartId
                    ? `chart-${chartId}-plotted.csv`
                    : 'plotted-chart.csv',
                )
              }
            >
              {t('Download plotted CSV')}
            </Button>
          )}
          {canClear && (
            <Button buttonSize="small" onClick={() => onMark?.()}>
              {t('Clear chart filter')}
            </Button>
          )}
        </div>
      )}
      {panels.map(({ id, label, message, option, marks: panelMarks }) => (
        <section
          key={id}
          style={{
            minWidth: 0,
            height:
              panels.length > 1
                ? Math.max(220, height / 2)
                : Math.max(120, height - (hasToolbar ? 48 : 0)),
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {label && <strong>{label}</strong>}
          {message && <p role="status">{message}</p>}
          {option && (
            <Plot option={option} marks={panelMarks} onMark={onMark} />
          )}
        </section>
      ))}
    </ChartGrid>
  );
}
