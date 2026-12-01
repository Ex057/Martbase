# Licensed to the Apache Software Foundation (ASF) under one
# or more contributor license agreements.  See the NOTICE file
# distributed with this work for additional information
# regarding copyright ownership.  The ASF licenses this file
# to you under the Apache License, Version 2.0 (the
# "License"); you may not use this file except in compliance
# with the License.  You may obtain a copy of the License at
#
#   http://www.apache.org/licenses/LICENSE-2.0
"""Chart-capability HTTP API.

Exposes the authoritative chart-capability contract to clients so
save-time validation, dashboard replay and external integrations can
share the same role / cardinality model that the frontend's
``src/dhis2/chartCapability`` module publishes.

The contract is small, read-only and does not depend on any dataset.
"""

from typing import Any

from flask import Response, jsonify
from flask_appbuilder import expose
from flask_appbuilder.api import BaseApi, safe
from flask_appbuilder.security.decorators import permission_name, protect


_CAPABILITY_REGISTRY: dict[str, dict[str, Any]] = {
    "dhis2_bar": {
        "viz_type": "dhis2_bar",
        "display_name": "DHIS2 Bar",
        "roles": [
            {
                "role": "category_x",
                "label": "Categories",
                "field_kinds": ["dimension", "temporal"],
                "cardinality": {"kind": "range", "min": 0, "max": 4},
                "allows_selected_variables": True,
                "swappable_with": ["series"],
            },
            {
                "role": "series",
                "label": "Series",
                "field_kinds": ["dimension", "temporal"],
                "cardinality": {"kind": "range", "min": 0, "max": 3},
                "allows_selected_variables": True,
                "swappable_with": ["category_x"],
            },
            {
                "role": "panel",
                "label": "Panels",
                "field_kinds": ["dimension"],
                "cardinality": {"kind": "range", "min": 0, "max": 2},
            },
            {
                "role": "filter",
                "label": "Filters",
                "field_kinds": ["dimension", "temporal"],
                "cardinality": {"kind": "unbounded"},
            },
        ],
        "intentional_limits": [],
    },
    "dhis2_pie": {
        "viz_type": "dhis2_pie",
        "display_name": "DHIS2 Pie",
        "roles": [
            {
                "role": "slice",
                "label": "Slices",
                "field_kinds": ["dimension"],
                "cardinality": {"kind": "range", "min": 0, "max": 2},
                "allows_selected_variables": True,
            },
            {
                "role": "panel",
                "label": "Panels",
                "field_kinds": ["dimension"],
                "cardinality": {"kind": "range", "min": 0, "max": 2},
            },
            {
                "role": "filter",
                "label": "Filters",
                "field_kinds": ["dimension", "temporal"],
                "cardinality": {"kind": "unbounded"},
            },
        ],
        "intentional_limits": ["One denominator per pie."],
    },
    "big_number_total": {
        "viz_type": "big_number_total",
        "display_name": "Big Number",
        "roles": [
            {
                "role": "size",
                "label": "Metric",
                "field_kinds": ["metric"],
                "cardinality": {"kind": "single"},
            }
        ],
        "intentional_limits": [
            "One value per card. Use Summary for multiple KPIs.",
        ],
    },
    "comparison_kpi": {
        "viz_type": "comparison_kpi",
        "display_name": "Comparison KPI",
        "roles": [
            {
                "role": "size",
                "label": "Actual",
                "field_kinds": ["metric"],
                "cardinality": {"kind": "single"},
            },
            {
                "role": "color",
                "label": "Target",
                "field_kinds": ["metric"],
                "cardinality": {"kind": "single"},
            },
        ],
        "intentional_limits": [
            "Actual and Target must share the same unit and scope.",
        ],
    },
    "marquee_kpi": {
        "viz_type": "marquee_kpi",
        "display_name": "Marquee",
        "roles": [
            {
                "role": "size",
                "label": "Metrics",
                "field_kinds": ["metric"],
                "cardinality": {"kind": "range", "min": 1, "max": 12},
            }
        ],
        "intentional_limits": ["Values drawn from a single result row."],
    },
    "dhis2_map": {
        "viz_type": "dhis2_map",
        "display_name": "DHIS2 Map",
        "roles": [
            {
                "role": "layer",
                "label": "OU geometry",
                "field_kinds": ["geometry"],
                "cardinality": {"kind": "single"},
            },
            {
                "role": "size",
                "label": "Thematic metric",
                "field_kinds": ["metric"],
                "cardinality": {"kind": "range", "min": 0, "max": 1},
            },
        ],
        "intentional_limits": [
            "One active measure per layer.",
        ],
    },
    "ug_maps": {
        "viz_type": "ug_maps",
        "display_name": "UG Maps",
        "roles": [
            {
                "role": "layer",
                "label": "Boundary",
                "field_kinds": ["geometry"],
                "cardinality": {"kind": "single"},
            },
            {
                "role": "size",
                "label": "Thematic metric",
                "field_kinds": ["metric"],
                "cardinality": {"kind": "range", "min": 0, "max": 1},
            },
        ],
        "intentional_limits": ["One active measure per layer."],
    },
}


class DHIS2ChartCapabilityRestApi(BaseApi):
    """Read-only chart-capability registry."""

    resource_name = "dhis2/chart-capability"
    csrf_exempt = False
    allow_browser_login = True
    openapi_spec_tag = "DHIS2"

    @expose("/", methods=["GET"])
    @protect()
    @safe
    @permission_name("read")
    def list_capabilities(self) -> Response:
        """Return every registered chart capability.

        ---
        get:
          summary: List DHIS2 chart capabilities
          responses:
            200:
              description: Capability list
              content:
                application/json:
                  schema:
                    type: object
                    properties:
                      result:
                        type: array
                        items:
                          type: object
        """
        return jsonify({"result": list(_CAPABILITY_REGISTRY.values())})

    @expose("/<string:viz_type>", methods=["GET"])
    @protect()
    @safe
    @permission_name("read")
    def get_capability(self, viz_type: str) -> Response:
        """Return the capability for a single viz type.

        ---
        get:
          summary: Get a single DHIS2 chart capability
          parameters:
            - in: path
              name: viz_type
              required: true
              schema:
                type: string
          responses:
            200:
              description: Capability record
            404:
              description: Not registered
        """
        record = _CAPABILITY_REGISTRY.get(viz_type)
        if not record:
            return self.response_404()
        return jsonify({"result": record})
