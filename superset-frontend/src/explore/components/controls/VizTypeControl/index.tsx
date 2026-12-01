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
import { useCallback, useMemo, useState } from 'react';
import {
  css,
  t,
  getChartMetadataRegistry,
  styled,
  SupersetTheme,
} from '@superset-ui/core';
import { usePluginContext } from 'src/components';
import { Icons, Modal } from '@superset-ui/core/components';
import { noOp } from 'src/utils/common';
import getBootstrapData from 'src/utils/getBootstrapData';
import { FilterPlugins } from 'src/constants';
import {
  emitTelemetry,
  readLayout,
  switchChart,
} from 'src/dhis2/chartCapability';
import VizTypeGallery, {
  MAX_ADVISABLE_VIZ_GALLERY_WIDTH,
} from './VizTypeGallery';
import { FastVizSwitcher } from './FastVizSwitcher';
import { VizTypeControlProps } from './types';

const bootstrapData = getBootstrapData();
const denyList: string[] = (
  bootstrapData.common.conf.VIZ_TYPE_DENYLIST || []
).concat(Object.values(FilterPlugins));
const metadataRegistry = getChartMetadataRegistry();

export const VIZ_TYPE_CONTROL_TEST_ID = 'viz-type-control';

function VizSupportValidation({ vizType }: { vizType: string }) {
  const state = usePluginContext();
  if (state.loading || metadataRegistry.has(vizType)) {
    return null;
  }
  return (
    <div
      className="text-danger"
      css={(theme: SupersetTheme) => css`
        margin-top: ${theme.sizeUnit}px;
      `}
    >
      <Icons.ExclamationCircleOutlined className="text-danger" />{' '}
      <small>{t('This visualization type is not supported.')}</small>
    </div>
  );
}

const UnpaddedModal = styled(Modal)`
  .ant-modal-body {
    padding: 0;
  }
`;

/** Manages the viz type and the viz picker modal */
const VizTypeControl = ({
  value: initialValue,
  onChange = noOp,
  isModalOpenInit,
}: VizTypeControlProps) => {
  const [showModal, setShowModal] = useState(!!isModalOpenInit);
  // a trick to force re-initialization of the gallery each time the modal opens,
  // ensuring that the modal always opens to the correct category.
  const [modalKey, setModalKey] = useState(0);
  const [selectedViz, setSelectedViz] = useState<string | null>(initialValue);
  const [pending, setPending] = useState<
    { field: string; priorRole: string; reason: string }[]
  >([]);

  // G25 — intercept viz type changes with a role-aware switch so pending
  // fields are surfaced to the author rather than dropped silently. We
  // rely on the EffectiveLayout attached to the form data by native
  // DHIS2 charts; for other plugins there is nothing to switch and the
  // original onChange path runs untouched.
  const wrappedOnChange = useMemo(() => {
    if (onChange === noOp) return onChange;
    return (nextVizType: string | null) => {
      if (!nextVizType || nextVizType === initialValue) {
        onChange(nextVizType);
        return;
      }
      // formData lives on window.__exploreFormData when Explore is open —
      // when that bridge is unavailable we fall through to the regular
      // onChange and the pending list stays empty.
      const formData =
        typeof window !== 'undefined'
          ? (window as any).__exploreFormData
          : undefined;
      const layout = readLayout(formData);
      if (layout) {
        const result = switchChart(layout, nextVizType);
        setPending(result.pending);
        result.pending.forEach(entry => {
          emitTelemetry({
            kind: 'rejected_combination',
            vizType: nextVizType,
            role: entry.priorRole,
            field: entry.field,
            reason: entry.reason,
          });
        });
      } else {
        setPending([]);
      }
      onChange(nextVizType);
    };
  }, [initialValue, onChange]);

  const openModal = useCallback(() => {
    setShowModal(true);
  }, []);

  const onSubmit = useCallback(() => {
    wrappedOnChange(selectedViz);
    setShowModal(false);
  }, [selectedViz, wrappedOnChange]);

  const onCancel = useCallback(() => {
    setShowModal(false);
    setModalKey(key => key + 1);
    // make sure the modal re-opens to the last submitted viz
    setSelectedViz(initialValue);
  }, [initialValue]);

  return (
    <>
      <div
        css={(theme: SupersetTheme) => css`
          min-width: ${theme.sizeUnit * 72}px;
          max-width: fit-content;
        `}
      >
        <FastVizSwitcher onChange={wrappedOnChange} currentSelection={initialValue} />
        {initialValue && <VizSupportValidation vizType={initialValue} />}
        {pending.length > 0 && (
          <div
            role="status"
            aria-live="polite"
            css={(theme: SupersetTheme) => css`
              margin-top: ${theme.sizeUnit}px;
              padding: ${theme.sizeUnit}px ${theme.sizeUnit * 2}px;
              background: ${theme.colors.warning.light2};
              border: 1px solid ${theme.colors.warning.base};
              border-radius: ${theme.sizeUnit}px;
              font-size: ${theme.fontSizeSM}px;
              color: ${theme.colors.grayscale.dark1};
            `}
          >
            {t('%s selection(s) remain pending after chart switch:', pending.length)}
            <ul style={{ margin: '4px 0 0 16px' }}>
              {pending.map(entry => (
                <li key={`${entry.priorRole}-${entry.field}`}>
                  <strong>{entry.field}</strong> ({entry.priorRole}) — {entry.reason}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <div
        css={(theme: SupersetTheme) => css`
          display: flex;
          justify-content: flex-end;
          margin-top: ${theme.sizeUnit * 2}px;
          color: ${theme.colorTextSecondary};
          text-decoration: underline;
          font-size: ${theme.fontSizeSM}px;
          color: ${theme.colorTextTertiary};
        `}
      >
        <span role="button" tabIndex={0} onClick={openModal}>
          {t('View all charts')}
        </span>
      </div>
      <UnpaddedModal
        show={showModal}
        onHide={onCancel}
        title={t('Select a visualization type')}
        primaryButtonName={t('Select')}
        disablePrimaryButton={!selectedViz}
        onHandledPrimaryAction={onSubmit}
        maxWidth={`${MAX_ADVISABLE_VIZ_GALLERY_WIDTH}px`}
        responsive
      >
        {/* When the key increments, it forces react to re-init the gallery component */}
        <VizTypeGallery
          key={modalKey}
          selectedViz={selectedViz}
          onChange={setSelectedViz}
          onDoubleClick={onSubmit}
          denyList={denyList}
        />
      </UnpaddedModal>
    </>
  );
};

export default VizTypeControl;
