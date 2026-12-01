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
import { styled } from '@superset-ui/core';
import { init } from 'echarts';
import type { ECharts, EChartsOption } from 'echarts';
import type { Panel } from './transformProps';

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

function Plot({ option }: { option: EChartsOption }) {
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
  return <Canvas ref={element} />;
}

export default function DHIS2Chart({
  height,
  panels,
  width,
}: {
  height: number;
  panels: Panel[];
  width: number;
}) {
  const columns = panels.length > 1 && width >= 650 ? 2 : 1;
  return (
    <ChartGrid
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {panels.map(({ id, label, message, option }) => (
        <section
          key={id}
          style={{
            minWidth: 0,
            height: panels.length > 1 ? Math.max(220, height / 2) : height,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {label && <strong>{label}</strong>}
          {message && <p role="status">{message}</p>}
          {option && <Plot option={option} />}
        </section>
      ))}
    </ChartGrid>
  );
}
