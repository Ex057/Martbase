# Licensed to the Apache Software Foundation (ASF) under one
# or more contributor license agreements.  See the NOTICE file
# distributed with this work for additional information
# regarding copyright ownership.  The ASF licenses this file
# to you under the Apache License, Version 2.0 (the
# "License"); you may not use this file except in compliance
# with the License.  You may obtain a copy of the License at
#
#   http://www.apache.org/licenses/LICENSE-2.0
"""Models for author-managed Custom Legend Sets.

A Custom Legend Set is a reusable, admin-authored colour scheme with an
ordered list of bands (label + colour, optionally value range). At
runtime it is registered into the frontend's categorical colour
registry alongside DHIS2-synced legend sets, so every chart's Customize
→ Color scheme picker lists them automatically with no plugin
changes required.

Soft-delete via ``is_active`` keeps existing charts' ``color_scheme``
ids resolvable after a set is retired.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

import sqlalchemy as sa
from flask_appbuilder import Model
from sqlalchemy.orm import relationship

from superset import security_manager


_CUSTOM_LEGEND_SET_PREFIX = "custom_legendset_"


class CustomLegendSet(Model):
    """Author-managed reusable colour scheme."""

    __tablename__ = "custom_legend_sets"

    __table_args__ = (
        sa.Index("ix_custom_legend_sets_is_active", "is_active"),
    )

    id = sa.Column(sa.Integer, primary_key=True)
    uuid = sa.Column(
        sa.String(36),
        nullable=False,
        unique=True,
        default=lambda: str(uuid.uuid4()),
    )

    name = sa.Column(sa.String(128), nullable=False)
    description = sa.Column(sa.Text, nullable=True)
    # ``categorical`` (phase 1) vs ``linear`` (phase 2, for map shading).
    scheme_type = sa.Column(
        sa.String(16),
        nullable=False,
        default="categorical",
    )
    is_active = sa.Column(sa.Boolean, nullable=False, default=True)

    created_by_fk = sa.Column(
        sa.Integer,
        sa.ForeignKey("ab_user.id", ondelete="SET NULL"),
        nullable=True,
    )
    changed_by_fk = sa.Column(
        sa.Integer,
        sa.ForeignKey("ab_user.id", ondelete="SET NULL"),
        nullable=True,
    )
    created_on = sa.Column(sa.DateTime, default=datetime.utcnow, nullable=True)
    changed_on = sa.Column(
        sa.DateTime,
        default=datetime.utcnow,
        onupdate=datetime.utcnow,
        nullable=True,
    )

    bands: list["CustomLegendSetBand"] = relationship(
        "CustomLegendSetBand",
        back_populates="legend_set",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="CustomLegendSetBand.sort_order",
    )
    created_by = relationship(
        security_manager.user_model,
        foreign_keys=[created_by_fk],
    )
    changed_by = relationship(
        security_manager.user_model,
        foreign_keys=[changed_by_fk],
    )

    @property
    def scheme_id(self) -> str:
        """Id used in a chart's ``color_scheme`` form-data field.

        The ``custom_legendset_<uuid>`` prefix mirrors the DHIS2 synced
        scheme convention (``dhis2_legendset_<uid>``) so the frontend
        ``isDeferredColorScheme`` guard can lump both under the same
        hydrate-race protection.
        """

        return f"{_CUSTOM_LEGEND_SET_PREFIX}{self.uuid}"

    def to_json(self, include_bands: bool = True) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "id": self.id,
            "uuid": self.uuid,
            "scheme_id": self.scheme_id,
            "name": self.name,
            "description": self.description,
            "scheme_type": self.scheme_type,
            "is_active": self.is_active,
            "created_on": self.created_on.isoformat() if self.created_on else None,
            "changed_on": self.changed_on.isoformat() if self.changed_on else None,
        }
        if include_bands:
            payload["bands"] = [band.to_json() for band in self.bands]
        return payload

    def __repr__(self) -> str:
        return (
            f"CustomLegendSet(id={self.id}, uuid={self.uuid!r}, "
            f"name={self.name!r}, bands={len(self.bands)})"
        )


class CustomLegendSetBand(Model):
    """One colour slot inside a CustomLegendSet.

    ``sort_order`` drives the colour order in the generated
    CategoricalScheme; ``start_value`` / ``end_value`` are used only by
    linear schemes (map shading) and may be NULL for pure categorical
    sets.
    """

    __tablename__ = "custom_legend_set_bands"

    __table_args__ = (
        sa.UniqueConstraint(
            "legend_set_id",
            "sort_order",
            name="uq_custom_legend_set_bands_order",
        ),
        sa.Index(
            "ix_custom_legend_set_bands_legend_set_id",
            "legend_set_id",
        ),
    )

    id = sa.Column(sa.Integer, primary_key=True)
    legend_set_id = sa.Column(
        sa.Integer,
        sa.ForeignKey("custom_legend_sets.id", ondelete="CASCADE"),
        nullable=False,
    )
    sort_order = sa.Column(sa.Integer, nullable=False)
    label = sa.Column(sa.String(128), nullable=False)
    # Stored as hex (``#RRGGBB``) or rgba(...) string — thin wrapper so
    # the frontend ColorPicker and the CategoricalScheme both accept.
    color = sa.Column(sa.String(16), nullable=False)
    start_value = sa.Column(sa.Float, nullable=True)
    end_value = sa.Column(sa.Float, nullable=True)

    legend_set: CustomLegendSet = relationship(
        "CustomLegendSet",
        back_populates="bands",
    )

    def to_json(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "sort_order": self.sort_order,
            "label": self.label,
            "color": self.color,
            "start_value": self.start_value,
            "end_value": self.end_value,
        }

    def __repr__(self) -> str:
        return (
            f"CustomLegendSetBand(id={self.id}, order={self.sort_order}, "
            f"label={self.label!r}, color={self.color})"
        )
