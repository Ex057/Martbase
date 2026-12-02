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

from superset.dhis2.chart_capability_api import _CAPABILITY_REGISTRY


def test_registry_contains_core_charts():
    expected = {
        "dhis2_bar",
        "dhis2_pie",
        "big_number_total",
        "comparison_kpi",
        "marquee_kpi",
        "dhis2_map",
        "ug_maps",
    }
    assert expected.issubset(_CAPABILITY_REGISTRY.keys())


def test_bar_declares_swappable_roles():
    bar = _CAPABILITY_REGISTRY["dhis2_bar"]
    roles = {role["role"]: role for role in bar["roles"]}
    assert "category_x" in roles
    assert roles["category_x"]["swappable_with"] == ["series"]
    assert roles["category_x"]["allows_selected_variables"] is True


def test_big_number_total_is_single_metric():
    bn = _CAPABILITY_REGISTRY["big_number_total"]
    assert bn["roles"][0]["cardinality"] == {"kind": "single"}
    assert bn["roles"][0]["field_kinds"] == ["metric"]


def test_pie_has_intentional_denominator_limit():
    pie = _CAPABILITY_REGISTRY["dhis2_pie"]
    assert pie["intentional_limits"]
    assert "denominator" in pie["intentional_limits"][0].lower()
