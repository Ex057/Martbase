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

import { ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { css, styled, SupersetClient, t } from '@superset-ui/core';
import {
  Button,
  Form,
  Input,
  Modal,
  Popconfirm,
  Radio,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  CopyOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  PlusOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import { useToasts } from 'src/components/MessageToasts/withToasts';

const { Paragraph, Text } = Typography;

const Page = styled.div`
  ${({ theme }) => css`
    padding: ${theme.sizeUnit * 6}px ${theme.sizeUnit * 8}px;
    max-width: 1100px;
    margin: 0 auto;
  `}
`;

const Header = styled.div`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: ${theme.sizeUnit * 4}px;
    margin-bottom: ${theme.sizeUnit * 4}px;
  `}
`;

const ColorStrip = styled.div`
  display: inline-flex;
  border-radius: 4px;
  overflow: hidden;
  min-width: 80px;
  height: 18px;
  vertical-align: middle;
`;

const StripSwatch = styled.div<{ $color: string }>`
  flex: 1;
  background: ${({ $color }) => $color};
`;

const BandRow = styled.div`
  ${({ theme }) => css`
    display: grid;
    grid-template-columns: 24px 32px 1fr 110px 110px 24px auto;
    gap: ${theme.sizeUnit * 2}px;
    align-items: center;
    padding: ${theme.sizeUnit}px 0;
  `}
`;

const BandColorInput = styled.input`
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1px solid ${({ theme }) => theme.colorBorder};
  border-radius: 4px;
  cursor: pointer;
  background: transparent;
`;

const PreviewSection = styled.div`
  ${({ theme }) => css`
    margin-top: ${theme.sizeUnit * 4}px;
    padding-top: ${theme.sizeUnit * 3}px;
    border-top: 1px solid ${theme.colorBorderSecondary};
  `}
`;

interface Band {
  sort_order: number;
  label: string;
  color: string;
  start_value: number | null;
  end_value: number | null;
}

interface LegendSet {
  id: number;
  uuid: string;
  scheme_id: string;
  name: string;
  description?: string | null;
  scheme_type: 'categorical' | 'linear';
  is_active: boolean;
  created_on?: string | null;
  changed_on?: string | null;
  bands?: Band[];
}

const EMPTY_BAND: Band = {
  sort_order: 0,
  label: '',
  color: '#3366cc',
  start_value: null,
  end_value: null,
};

function cloneBand(band: Band, sort_order: number): Band {
  return { ...band, sort_order };
}

function normaliseBands(bands: Band[]): Band[] {
  return bands.map((b, index) => cloneBand(b, index));
}

export default function CustomLegendSets() {
  const { addDangerToast, addSuccessToast } = useToasts();
  const [sets, setSets] = useState<LegendSet[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LegendSet | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftSchemeType, setDraftSchemeType] =
    useState<LegendSet['scheme_type']>('categorical');
  const [draftBands, setDraftBands] = useState<Band[]>([{ ...EMPTY_BAND }]);
  const [saving, setSaving] = useState(false);

  const loadSets = useCallback(async () => {
    setLoading(true);
    try {
      const response = await SupersetClient.get({
        endpoint: '/api/v1/custom_legend_set/?include_inactive=true',
      });
      const result = ((response.json as any)?.result as LegendSet[]) || [];
      // Fetch each full set so we have bands for the colour strip.
      const detailed = await Promise.all(
        result.map(async summary => {
          try {
            const detail = await SupersetClient.get({
              endpoint: `/api/v1/custom_legend_set/${summary.id}`,
            });
            return ((detail.json as any)?.result as LegendSet) || summary;
          } catch {
            return summary;
          }
        }),
      );
      setSets(detailed);
    } catch (error) {
      addDangerToast(t('Failed to load custom legend sets'));
    } finally {
      setLoading(false);
    }
  }, [addDangerToast]);

  useEffect(() => {
    loadSets();
  }, [loadSets]);

  const openCreate = () => {
    setEditing(null);
    setDraftName('');
    setDraftDescription('');
    setDraftSchemeType('categorical');
    setDraftBands([{ ...EMPTY_BAND }]);
    setModalOpen(true);
  };

  const openEdit = (legendSet: LegendSet) => {
    setEditing(legendSet);
    setDraftName(legendSet.name);
    setDraftDescription(legendSet.description || '');
    setDraftSchemeType(legendSet.scheme_type);
    setDraftBands(
      legendSet.bands?.length
        ? normaliseBands(legendSet.bands)
        : [{ ...EMPTY_BAND }],
    );
    setModalOpen(true);
  };

  const updateBand = (index: number, patch: Partial<Band>) => {
    setDraftBands(prev => {
      const next = prev.map((b, i) => (i === index ? { ...b, ...patch } : b));
      return normaliseBands(next);
    });
  };

  const addBand = () => {
    setDraftBands(prev =>
      normaliseBands([
        ...prev,
        { ...EMPTY_BAND, label: `Band ${prev.length + 1}` },
      ]),
    );
  };

  const removeBand = (index: number) => {
    setDraftBands(prev =>
      normaliseBands(prev.filter((_, i) => i !== index)),
    );
  };

  const moveBand = (index: number, delta: number) => {
    setDraftBands(prev => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = prev.slice();
      [next[index], next[target]] = [next[target], next[index]];
      return normaliseBands(next);
    });
  };

  const handleSave = async () => {
    if (!draftName.trim()) {
      addDangerToast(t('Name is required'));
      return;
    }
    if (!draftBands.length) {
      addDangerToast(t('At least one band is required'));
      return;
    }
    const invalid = draftBands.find(
      band => !band.label.trim() || !band.color.trim(),
    );
    if (invalid) {
      addDangerToast(t('Every band needs a label and a colour'));
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: draftName.trim(),
        description: draftDescription || null,
        scheme_type: draftSchemeType,
        bands: normaliseBands(draftBands),
      };
      if (editing) {
        await SupersetClient.put({
          endpoint: `/api/v1/custom_legend_set/${editing.id}`,
          jsonPayload: payload,
        });
        addSuccessToast(t('Legend set updated'));
      } else {
        await SupersetClient.post({
          endpoint: '/api/v1/custom_legend_set/',
          jsonPayload: payload,
        });
        addSuccessToast(t('Legend set created'));
      }
      setModalOpen(false);
      await loadSets();
    } catch (error) {
      addDangerToast(t('Failed to save legend set'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (legendSet: LegendSet) => {
    try {
      await SupersetClient.delete({
        endpoint: `/api/v1/custom_legend_set/${legendSet.id}`,
      });
      addSuccessToast(t('Legend set archived'));
      await loadSets();
    } catch (error) {
      addDangerToast(t('Failed to archive legend set'));
    }
  };

  const handleDuplicate = async (legendSet: LegendSet) => {
    try {
      await SupersetClient.post({
        endpoint: `/api/v1/custom_legend_set/${legendSet.id}/duplicate`,
        jsonPayload: {},
      });
      addSuccessToast(t('Legend set duplicated'));
      await loadSets();
    } catch (error) {
      addDangerToast(t('Failed to duplicate legend set'));
    }
  };

  const previewColors = useMemo(
    () => draftBands.map(band => band.color).filter(Boolean),
    [draftBands],
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExport = useCallback(async () => {
    try {
      const response = await SupersetClient.get({
        endpoint: '/api/v1/custom_legend_set/_export',
      });
      const bundle = (response.json as any) || {};
      const blob = new Blob([JSON.stringify(bundle, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'custom_legend_sets.json';
      anchor.click();
      URL.revokeObjectURL(url);
      addSuccessToast(
        t('Exported %s legend set(s)', (bundle.legend_sets || []).length),
      );
    } catch {
      addDangerToast(t('Failed to export legend sets'));
    }
  }, [addDangerToast, addSuccessToast]);

  const handleImport = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      // Reset so the same file re-triggers change on the next import.
      if (event.target) event.target.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        const bundle = JSON.parse(text);
        const response = await SupersetClient.post({
          endpoint: '/api/v1/custom_legend_set/_import',
          jsonPayload: bundle,
        });
        const summary =
          ((response.json as any)?.result as {
            inserted?: number;
            updated?: number;
          }) || {};
        addSuccessToast(
          t(
            'Imported — new: %s, updated: %s',
            summary.inserted ?? 0,
            summary.updated ?? 0,
          ),
        );
        await loadSets();
      } catch {
        addDangerToast(t('Failed to import — is the file a valid bundle?'));
      }
    },
    [addDangerToast, addSuccessToast, loadSets],
  );

  const columns = [
    {
      title: t('Name'),
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: LegendSet) => (
        <Space direction="vertical" size={0}>
          <Text strong>{name}</Text>
          {record.description && (
            <Text type="secondary" style={{ fontSize: 12 }}>
              {record.description}
            </Text>
          )}
        </Space>
      ),
    },
    {
      title: t('Type'),
      dataIndex: 'scheme_type',
      key: 'scheme_type',
      width: 110,
      render: (type: string) => (
        <Tag color={type === 'linear' ? 'blue' : 'default'}>{type}</Tag>
      ),
    },
    {
      title: t('Bands'),
      dataIndex: 'bands',
      key: 'bands',
      render: (bands: Band[] | undefined) => (
        <Space>
          <Text>{bands?.length ?? 0}</Text>
          {bands && bands.length > 0 && (
            <ColorStrip>
              {bands.map(band => (
                <StripSwatch
                  key={`${band.sort_order}-${band.color}`}
                  $color={band.color}
                  title={band.label}
                />
              ))}
            </ColorStrip>
          )}
        </Space>
      ),
    },
    {
      title: t('Status'),
      dataIndex: 'is_active',
      key: 'is_active',
      width: 100,
      render: (active: boolean) =>
        active ? (
          <Tag color="green">{t('Active')}</Tag>
        ) : (
          <Tag color="default">{t('Archived')}</Tag>
        ),
    },
    {
      title: t('Actions'),
      key: 'actions',
      width: 150,
      render: (_: unknown, record: LegendSet) => (
        <Space>
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => openEdit(record)}
            aria-label={t('Edit')}
          />
          <Button
            size="small"
            icon={<CopyOutlined />}
            onClick={() => handleDuplicate(record)}
            aria-label={t('Duplicate')}
          />
          {record.is_active && (
            <Popconfirm
              title={t('Archive this legend set?')}
              onConfirm={() => handleDelete(record)}
            >
              <Button
                size="small"
                icon={<DeleteOutlined />}
                danger
                aria-label={t('Archive')}
              />
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  const showRangeInputs = draftSchemeType === 'linear';

  return (
    <Page>
      <Header>
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            {t('Custom Legend Sets')}
          </Typography.Title>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            {t(
              'Reusable colour palettes you can pick from any chart’s Customize → Color scheme. Changes take effect immediately after save.',
            )}
          </Paragraph>
        </div>
        <Space>
          <Button
            icon={<DownloadOutlined />}
            onClick={handleExport}
          >
            {t('Export')}
          </Button>
          <Button
            icon={<UploadOutlined />}
            onClick={() => fileInputRef.current?.click()}
          >
            {t('Import')}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={handleImport}
          />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={openCreate}
          >
            {t('New legend set')}
          </Button>
        </Space>
      </Header>

      <Table
        rowKey="id"
        loading={loading}
        columns={columns as any}
        dataSource={sets}
        pagination={{ pageSize: 20, showSizeChanger: false }}
      />

      <Modal
        open={modalOpen}
        title={editing ? t('Edit legend set') : t('New legend set')}
        width={720}
        onCancel={() => setModalOpen(false)}
        onOk={handleSave}
        confirmLoading={saving}
        okText={t('Save')}
        destroyOnHidden
      >
        <Form layout="vertical">
          <Form.Item label={t('Name')} required>
            <Input
              value={draftName}
              onChange={event => setDraftName(event.target.value)}
              placeholder={t('e.g. Malaria RAG')}
              maxLength={128}
            />
          </Form.Item>
          <Form.Item label={t('Description')}>
            <Input.TextArea
              value={draftDescription}
              onChange={event => setDraftDescription(event.target.value)}
              placeholder={t('Optional note for other authors')}
              rows={2}
              maxLength={500}
            />
          </Form.Item>
          <Form.Item label={t('Scheme type')}>
            <Radio.Group
              value={draftSchemeType}
              onChange={event => setDraftSchemeType(event.target.value)}
            >
              <Radio value="categorical">{t('Categorical')}</Radio>
              <Radio value="linear">{t('Linear (value-range)')}</Radio>
            </Radio.Group>
          </Form.Item>

          <Form.Item label={t('Bands')} required>
            <BandRow>
              <Text type="secondary" />
              <Text type="secondary">{t('Colour')}</Text>
              <Text type="secondary">{t('Label')}</Text>
              {showRangeInputs && <Text type="secondary">{t('Start')}</Text>}
              {showRangeInputs && <Text type="secondary">{t('End')}</Text>}
              {!showRangeInputs && <div />}
              {!showRangeInputs && <div />}
              <Text type="secondary" />
            </BandRow>
            {draftBands.map((band, index) => (
              <BandRow key={`band-${index}`}>
                <Space size={0} direction="vertical">
                  <Button
                    type="text"
                    size="small"
                    icon={<ArrowUpOutlined />}
                    onClick={() => moveBand(index, -1)}
                    disabled={index === 0}
                    aria-label={t('Move up')}
                  />
                  <Button
                    type="text"
                    size="small"
                    icon={<ArrowDownOutlined />}
                    onClick={() => moveBand(index, 1)}
                    disabled={index === draftBands.length - 1}
                    aria-label={t('Move down')}
                  />
                </Space>
                <BandColorInput
                  type="color"
                  value={band.color}
                  onChange={event =>
                    updateBand(index, { color: event.target.value })
                  }
                />
                <Input
                  value={band.label}
                  onChange={event =>
                    updateBand(index, { label: event.target.value })
                  }
                  placeholder={t('Label')}
                />
                {showRangeInputs ? (
                  <Input
                    type="number"
                    value={band.start_value ?? ''}
                    onChange={event =>
                      updateBand(index, {
                        start_value:
                          event.target.value === ''
                            ? null
                            : Number(event.target.value),
                      })
                    }
                    placeholder={t('Start')}
                  />
                ) : (
                  <div />
                )}
                {showRangeInputs ? (
                  <Input
                    type="number"
                    value={band.end_value ?? ''}
                    onChange={event =>
                      updateBand(index, {
                        end_value:
                          event.target.value === ''
                            ? null
                            : Number(event.target.value),
                      })
                    }
                    placeholder={t('End')}
                  />
                ) : (
                  <div />
                )}
                <Button
                  type="text"
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  onClick={() => removeBand(index)}
                  disabled={draftBands.length === 1}
                  aria-label={t('Remove band')}
                />
              </BandRow>
            ))}
            <Button icon={<PlusOutlined />} onClick={addBand} type="dashed">
              {t('Add band')}
            </Button>
          </Form.Item>

          <PreviewSection>
            <Space direction="vertical" style={{ width: '100%' }}>
              <Text type="secondary">{t('Preview')}</Text>
              <ColorStrip style={{ minWidth: 300, height: 24 }}>
                {previewColors.length === 0 ? (
                  <Text type="secondary">{t('No colours yet')}</Text>
                ) : (
                  previewColors.map((color, index) => (
                    <StripSwatch key={`${color}-${index}`} $color={color} />
                  ))
                )}
              </ColorStrip>
              {editing && (
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {t('Scheme id')}:{' '}
                  <code>{editing.scheme_id}</code>
                </Text>
              )}
            </Space>
          </PreviewSection>
        </Form>
      </Modal>
    </Page>
  );
}
