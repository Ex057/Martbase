"""
Licensed to the Apache Software Foundation (ASF) under one
or more contributor license agreements.  See the NOTICE file
distributed with this work for additional information
regarding copyright ownership.  The ASF licenses this file
to you under the Apache License, Version 2.0 (the
"License"); you may not use this file except in compliance
with the License.  You may obtain a copy of the License at

  http://www.apache.org/licenses/LICENSE-2.0
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from typing import Any, Iterable, Mapping, Optional

"""
DHIS2 aggregation policy and total/component overlap detector (G07 / G08).

This module is the authoritative source for how a DHIS2 variable may be
aggregated in a chart query, and whether a selection of variables mixes a
documented total with its own components. It is consumed by:

  * ``analytical_serving._emit_dataset_columns`` — publishes the policy
    alongside each variable column so the frontend can honour it without
    re-deriving from the DHIS2 variable type.
  * The native DHIS2 Bar and Pie plugins — reject unsafe roll-ups,
    forbid total + component Pie compositions, and label non-additive
    metrics in the Explore legend.
  * Future serving engines — the policy keyword maps directly to the
    ClickHouse / DuckDB aggregator function.

The policy intentionally covers the common DHIS2 metadata vocabulary and
leaves ``NONE`` for the irreducible cases. Weighted rollups require a
separate backend implementation and are declared as ``weighted`` here only
when a numerator / denominator pair is published alongside the indicator;
otherwise ``none`` is returned so a plain mean is never silently used.
"""

AggregationMethod = str  # one of: 'sum', 'avg', 'min', 'max', 'count', 'weighted', 'none'


@dataclass
class AggregationPolicy:
    method: AggregationMethod
    additive: bool
    rationale: str
    weighted_by: Optional[str] = None

    def to_dict(self) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "method": self.method,
            "additive": self.additive,
            "rationale": self.rationale,
        }
        if self.weighted_by:
            payload["weighted_by"] = self.weighted_by
        return payload


_SUM_METADATA_HINTS = {"SUM", "COUNT"}
_AVG_METADATA_HINTS = {"AVERAGE"}
_MIN_METADATA_HINTS = {"MIN"}
_MAX_METADATA_HINTS = {"MAX"}
_NONE_METADATA_HINTS = {"NONE"}


def resolve_policy(column_extra: Mapping[str, Any]) -> AggregationPolicy:
    """Return the AggregationPolicy for a single variable column.

    ``column_extra`` is the already-decoded ``extra`` dict from a dataset
    column. Callers that persist ``extra`` as a JSON string must decode it
    first via ``_decoded_extra`` below.
    """
    variable_type = str(column_extra.get("dhis2_variable_type") or "").lower()
    aggregation_hint = str(column_extra.get("dhis2_aggregation_type") or "").upper()
    is_indicator = bool(column_extra.get("dhis2_is_indicator"))

    if variable_type in {"indicator", "indicators"} or is_indicator:
        numerator = column_extra.get("dhis2_indicator_numerator")
        denominator = column_extra.get("dhis2_indicator_denominator")
        if numerator and denominator:
            return AggregationPolicy(
                method="weighted",
                additive=False,
                rationale=(
                    "Indicator — recompute from numerator/denominator rather "
                    "than averaging stored percentages."
                ),
                weighted_by=str(denominator),
            )
        return AggregationPolicy(
            method="none",
            additive=False,
            rationale="Indicator — reliable roll-up requires num/den; none allowed.",
        )

    if variable_type in {"programindicator", "programindicators"}:
        return AggregationPolicy(
            method="none",
            additive=False,
            rationale="Program indicator — roll-up is program-specific and unsafe to generalize.",
        )

    if aggregation_hint in _NONE_METADATA_HINTS:
        return AggregationPolicy(
            method="none",
            additive=False,
            rationale="Metadata declares no additive roll-up.",
        )

    if aggregation_hint in _AVG_METADATA_HINTS:
        return AggregationPolicy(
            method="avg",
            additive=False,
            rationale="Metadata declares average aggregation.",
        )

    if aggregation_hint in _MIN_METADATA_HINTS:
        return AggregationPolicy(
            method="min",
            additive=False,
            rationale="Metadata declares minimum aggregation.",
        )

    if aggregation_hint in _MAX_METADATA_HINTS:
        return AggregationPolicy(
            method="max",
            additive=False,
            rationale="Metadata declares maximum aggregation.",
        )

    if aggregation_hint in _SUM_METADATA_HINTS or variable_type in {
        "dataelement",
        "dataelements",
    }:
        return AggregationPolicy(
            method="sum",
            additive=True,
            rationale="Additive count or sum.",
        )

    return AggregationPolicy(
        method="none",
        additive=False,
        rationale="Policy unknown; safest default is no roll-up.",
    )


def decoded_extra(raw_extra: Any) -> dict[str, Any]:
    if isinstance(raw_extra, dict):
        return raw_extra
    if isinstance(raw_extra, str) and raw_extra.strip():
        try:
            parsed = json.loads(raw_extra)
            return parsed if isinstance(parsed, dict) else {}
        except (TypeError, ValueError, json.JSONDecodeError):
            return {}
    return {}


def annotate_column_extra(column_extra: Mapping[str, Any]) -> dict[str, Any]:
    """Return a copy of ``column_extra`` with the resolved policy embedded.

    Serving callers invoke this when publishing each variable column so
    the frontend can read ``dhis2_aggregation_policy`` instead of
    re-deriving from the raw DHIS2 variable type.
    """
    enriched = dict(column_extra)
    policy = resolve_policy(column_extra)
    enriched["dhis2_aggregation_policy"] = policy.to_dict()
    return enriched


# ---------------------------------------------------------------------------
# Total / component overlap detection (G08)
# ---------------------------------------------------------------------------


@dataclass
class ComponentOverlap:
    """Result of inspecting a Pie / Bar selection for total ∪ component.

    When ``overlap`` is True, at least one selected variable is published
    as the authoritative total of another selected variable's component
    set. Rendering those together in a Pie / stacked Bar double-counts.
    """

    overlap: bool
    offending_total: Optional[str] = None
    offending_components: tuple[str, ...] = field(default_factory=tuple)


def detect_total_component_overlap(
    columns: Iterable[Mapping[str, Any]],
) -> ComponentOverlap:
    """Return a ComponentOverlap describing whether the selection mixes a
    documented total with its components.

    Expected markers on column extra:
      * ``dhis2_is_total`` — True on an authoritative total column.
      * ``dhis2_total_of`` — list / tuple of variable column names that
        this total aggregates.
      * ``dhis2_component_of`` — on the reverse direction, naming the
        total column this variable contributes to.
    """
    by_name: dict[str, dict[str, Any]] = {}
    for column in columns:
        name = str(column.get("column_name") or "")
        if not name:
            continue
        by_name[name] = decoded_extra(column.get("extra"))

    for name, extra in by_name.items():
        if not extra.get("dhis2_is_total"):
            continue
        component_names: list[str] = []
        raw_members = extra.get("dhis2_total_of") or []
        if isinstance(raw_members, (list, tuple)):
            component_names = [str(m) for m in raw_members if m]
        # If any declared component is also in the selection the overlap
        # is real and the selection is unsafe.
        offending = tuple(m for m in component_names if m in by_name)
        if offending:
            return ComponentOverlap(
                overlap=True,
                offending_total=name,
                offending_components=offending,
            )

    # Reverse-direction check — a component selected alongside its
    # declared parent total.
    for name, extra in by_name.items():
        parent = extra.get("dhis2_component_of")
        if not parent:
            continue
        parent_str = str(parent)
        if parent_str in by_name:
            return ComponentOverlap(
                overlap=True,
                offending_total=parent_str,
                offending_components=(name,),
            )

    return ComponentOverlap(overlap=False)
