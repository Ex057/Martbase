# Licensed to the Apache Software Foundation (ASF) under one
# or more contributor license agreements.  See the NOTICE file
# distributed with this work for additional information
# regarding copyright ownership.  The ASF licenses this file
# to you under the Apache License, Version 2.0 (the
# "License"); you may not use this file except in compliance
# with the License.  You may obtain a copy of the License at
#
#   http://www.apache.org/licenses/LICENSE-2.0
"""REST API for admin-managed Custom Legend Sets.

CRUD + duplicate + lightweight registry endpoint. The registry is what
the frontend scheme loader (``useLoadCustomLegendSets`` — Week 2) polls
on bootstrap to register each set into the categorical colour scheme
registry under id ``custom_legendset_<uuid>``.
"""

from __future__ import annotations

import copy
import logging
import uuid
from typing import Any

from flask import Response, g, jsonify, request
from flask_appbuilder import expose
from flask_appbuilder.api import BaseApi, safe
from flask_appbuilder.security.decorators import protect

from superset import db
from superset.dhis2.custom_legend_set_models import (
    CustomLegendSet,
    CustomLegendSetBand,
)

logger = logging.getLogger(__name__)


_RESOURCE = "custom_legend_set"


def _band_payload(band: dict[str, Any], sort_order: int) -> dict[str, Any]:
    """Normalise a band dict from the request body."""

    return {
        "sort_order": sort_order,
        "label": str(band.get("label") or "").strip(),
        "color": str(band.get("color") or "").strip(),
        "start_value": _maybe_float(band.get("start_value")),
        "end_value": _maybe_float(band.get("end_value")),
    }


def _maybe_float(value: Any) -> float | None:
    if value is None or value == "":
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


class CustomLegendSetApi(BaseApi):
    """CRUD + registry endpoints for custom legend sets."""

    resource_name = _RESOURCE
    csrf_exempt = False
    allow_browser_login = True
    openapi_spec_tag = "Custom Legend Sets"

    # FAB permission scope. Separate class permission so legend sets
    # don't inherit from a bigger view's roles.
    class_permission_name = "CustomLegendSet"
    method_permission_name = {
        "list_sets": "can_list",
        "read_set": "can_read",
        "create_set": "can_write",
        "update_set": "can_write",
        "delete_set": "can_write",
        "duplicate_set": "can_write",
        "registry": "can_read",
    }

    # --------------------------------------------------------------
    # Routes
    # --------------------------------------------------------------

    @expose("/", methods=["GET"])
    @protect()
    @safe
    def list_sets(self) -> Response:
        """List legend sets (optionally filter by scheme_type / is_active)."""

        include_inactive = (
            request.args.get("include_inactive", "false").lower() == "true"
        )
        scheme_type = request.args.get("scheme_type")
        query = db.session.query(CustomLegendSet)
        if not include_inactive:
            query = query.filter(CustomLegendSet.is_active.is_(True))
        if scheme_type:
            query = query.filter(CustomLegendSet.scheme_type == scheme_type)
        return jsonify(
            {
                "result": [
                    legend_set.to_json(include_bands=False)
                    for legend_set in query.order_by(CustomLegendSet.name).all()
                ],
            }
        )

    @expose("/_registry", methods=["GET"])
    @protect()
    @safe
    def registry(self) -> Response:
        """Bootstrap payload consumed by the frontend scheme loader.

        Only ships ``is_active=True`` sets and the minimum fields needed
        to register a CategoricalScheme (uuid, name, scheme_type, bands
        ordered with colour + label). Keeps the initial-page payload
        small for installs with many sets.
        """

        sets = (
            db.session.query(CustomLegendSet)
            .filter(CustomLegendSet.is_active.is_(True))
            .order_by(CustomLegendSet.name)
            .all()
        )
        return jsonify(
            {
                "result": [
                    {
                        "uuid": legend_set.uuid,
                        "scheme_id": legend_set.scheme_id,
                        "name": legend_set.name,
                        "scheme_type": legend_set.scheme_type,
                        "bands": [
                            {
                                "sort_order": band.sort_order,
                                "label": band.label,
                                "color": band.color,
                                "start_value": band.start_value,
                                "end_value": band.end_value,
                            }
                            for band in legend_set.bands
                        ],
                    }
                    for legend_set in sets
                ],
            }
        )

    @expose("/<int:pk>", methods=["GET"])
    @protect()
    @safe
    def read_set(self, pk: int) -> Response | tuple[Response, int]:
        legend_set = db.session.query(CustomLegendSet).get(pk)
        if legend_set is None:
            return jsonify({"message": "Not found"}), 404
        return jsonify({"result": legend_set.to_json()})

    @expose("/", methods=["POST"])
    @protect()
    @safe
    def create_set(self) -> Response | tuple[Response, int]:
        payload = request.get_json(silent=True) or {}
        name = str(payload.get("name") or "").strip()
        if not name:
            return jsonify({"message": "name is required"}), 400
        scheme_type = str(payload.get("scheme_type") or "categorical").strip()
        if scheme_type not in {"categorical", "linear"}:
            return jsonify({"message": "scheme_type must be categorical or linear"}), 400

        legend_set = CustomLegendSet(
            uuid=str(uuid.uuid4()),
            name=name,
            description=payload.get("description"),
            scheme_type=scheme_type,
            created_by_fk=getattr(g.user, "id", None),
            changed_by_fk=getattr(g.user, "id", None),
        )
        for index, raw_band in enumerate(payload.get("bands") or []):
            band_fields = _band_payload(raw_band, index)
            if not band_fields["label"] or not band_fields["color"]:
                return (
                    jsonify({"message": "each band needs a label and a color"}),
                    400,
                )
            legend_set.bands.append(CustomLegendSetBand(**band_fields))
        db.session.add(legend_set)
        db.session.commit()
        return jsonify({"result": legend_set.to_json()}), 201

    @expose("/<int:pk>", methods=["PUT"])
    @protect()
    @safe
    def update_set(self, pk: int) -> Response | tuple[Response, int]:
        legend_set = db.session.query(CustomLegendSet).get(pk)
        if legend_set is None:
            return jsonify({"message": "Not found"}), 404
        payload = request.get_json(silent=True) or {}
        if "name" in payload:
            name = str(payload["name"] or "").strip()
            if not name:
                return jsonify({"message": "name is required"}), 400
            legend_set.name = name
        if "description" in payload:
            legend_set.description = payload["description"]
        if "scheme_type" in payload:
            scheme_type = str(payload["scheme_type"] or "").strip()
            if scheme_type not in {"categorical", "linear"}:
                return (
                    jsonify({"message": "scheme_type must be categorical or linear"}),
                    400,
                )
            legend_set.scheme_type = scheme_type
        if "is_active" in payload:
            legend_set.is_active = bool(payload["is_active"])

        if "bands" in payload:
            # Clear-and-replace keeps the sort_order invariants simple;
            # history isn't preserved (bands are tiny rows).
            legend_set.bands.clear()
            for index, raw_band in enumerate(payload.get("bands") or []):
                band_fields = _band_payload(raw_band, index)
                if not band_fields["label"] or not band_fields["color"]:
                    return (
                        jsonify({"message": "each band needs a label and a color"}),
                        400,
                    )
                legend_set.bands.append(CustomLegendSetBand(**band_fields))

        legend_set.changed_by_fk = getattr(g.user, "id", None)
        db.session.commit()
        return jsonify({"result": legend_set.to_json()})

    @expose("/<int:pk>", methods=["DELETE"])
    @protect()
    @safe
    def delete_set(self, pk: int) -> Response | tuple[Response, int]:
        """Soft-delete — keeps the row so existing charts' saved
        ``color_scheme`` ids still resolve at load time."""

        legend_set = db.session.query(CustomLegendSet).get(pk)
        if legend_set is None:
            return jsonify({"message": "Not found"}), 404
        legend_set.is_active = False
        legend_set.changed_by_fk = getattr(g.user, "id", None)
        db.session.commit()
        return jsonify({"result": "ok"})

    @expose("/<int:pk>/duplicate", methods=["POST"])
    @protect()
    @safe
    def duplicate_set(self, pk: int) -> Response | tuple[Response, int]:
        source = db.session.query(CustomLegendSet).get(pk)
        if source is None:
            return jsonify({"message": "Not found"}), 404
        clone = CustomLegendSet(
            uuid=str(uuid.uuid4()),
            name=f"{source.name} (copy)",
            description=source.description,
            scheme_type=source.scheme_type,
            created_by_fk=getattr(g.user, "id", None),
            changed_by_fk=getattr(g.user, "id", None),
        )
        for band in source.bands:
            clone.bands.append(
                CustomLegendSetBand(
                    sort_order=band.sort_order,
                    label=band.label,
                    color=band.color,
                    start_value=band.start_value,
                    end_value=band.end_value,
                )
            )
        db.session.add(clone)
        db.session.commit()
        return jsonify({"result": clone.to_json()}), 201
