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
 */

/**
 * Universal control-panel enhancer.
 *
 * ``withEnhancedControls`` takes a plugin's existing ``controlPanel``
 * config and returns a new config with an extra ``Advanced options``
 * section appended. Existing sections, overrides and renderers are
 * preserved, so every chart gains the shared presentation / behaviour
 * controls without any plugin-side change.
 *
 * The enhancer is idempotent — invoking it twice does not duplicate the
 * section. If a plugin already exposes a control with the same form-data
 * name, the shared row is skipped so the plugin's own control wins.
 */

import { advancedSectionRows, ADVANCED_SECTION_LABEL } from './controls';
import { ENHANCED_FORM_KEYS } from './types';

type ControlConfig = {
  name: string;
  config: Record<string, unknown>;
};
type ControlRow = ControlConfig[] | string[] | null | undefined;
type ControlSection = {
  label?: unknown;
  expanded?: boolean;
  controlSetRows?: ControlRow[];
};
type ControlPanelConfig = {
  controlPanelSections?: ControlSection[];
  controlOverrides?: Record<string, unknown>;
  [key: string]: unknown;
};

const ADVANCED_SECTION_MARKER = '__dhis2_advanced_section__';

function sectionLabel(section: ControlSection | undefined): string {
  if (!section) return '';
  const label = section.label;
  if (typeof label === 'string') return label;
  // Superset accepts a t('…') ReactNode here; fall back to its toString.
  return label == null ? '' : String((label as any).props?.children ?? '');
}

function pluginDeclaredNames(config: ControlPanelConfig): Set<string> {
  const names = new Set<string>();
  for (const section of config.controlPanelSections ?? []) {
    for (const row of section.controlSetRows ?? []) {
      if (!Array.isArray(row)) continue;
      for (const entry of row) {
        if (!entry) continue;
        if (typeof entry === 'string') {
          names.add(entry);
        } else if (
          typeof entry === 'object' &&
          typeof (entry as ControlConfig).name === 'string'
        ) {
          names.add((entry as ControlConfig).name);
        }
      }
    }
  }
  return names;
}

function pickAdvancedRows(skip: Set<string>): ControlRow[] {
  return advancedSectionRows()
    .map(row => row.filter(r => !skip.has(r.name)))
    .filter(row => row.length > 0);
}

export function withEnhancedControls(
  config: ControlPanelConfig | undefined,
): ControlPanelConfig {
  if (!config || typeof config !== 'object') {
    return {
      controlPanelSections: [buildSection(new Set())],
    };
  }
  const sections = Array.isArray(config.controlPanelSections)
    ? config.controlPanelSections
    : [];
  const alreadyEnhanced = sections.some(
    section =>
      section && (section as any)[ADVANCED_SECTION_MARKER] === true,
  );
  if (alreadyEnhanced) return config;

  const skip = pluginDeclaredNames(config);
  const advancedSection = buildSection(skip);
  return {
    ...config,
    controlPanelSections: [...sections, advancedSection],
  };
}

function buildSection(skip: Set<string>): ControlSection {
  return {
    label: ADVANCED_SECTION_LABEL,
    expanded: false,
    controlSetRows: pickAdvancedRows(skip),
    [ADVANCED_SECTION_MARKER]: true,
  } as unknown as ControlSection;
}

/** True if a form-data key belongs to the shared enhancement surface. */
export function isEnhancedFormKey(key: string): boolean {
  return (Object.values(ENHANCED_FORM_KEYS) as string[]).includes(key);
}
